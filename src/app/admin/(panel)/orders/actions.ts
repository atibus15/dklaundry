"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, adminAction, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { renderOrderMessage, sendOrderNotification } from "@/lib/notifications";
import { BookingError, createWalkInOrder, updateOrderCharges, updateOrderStatus } from "@/lib/orders";
import { deletePayment, PaymentError, recordPayment } from "@/lib/payments";
import { ORDER_STATUSES } from "@/lib/status";
import { manilaDateString, manilaDateTime } from "@/lib/time";
import {
  checkbox,
  hhmm,
  optionalEmail,
  optionalNumber,
  optionalText,
  optionalYmd,
  phMobile,
  requiredNumber,
  requiredText,
} from "@/lib/validation/common";

const statusEnum = z.enum(ORDER_STATUSES as [string, ...string[]]);
const eventEnum = z.enum(["BOOKING_CONFIRMATION", "PICKUP_CONFIRMATION", "LAUNDRY_READY", "OUT_FOR_DELIVERY", "ORDER_COMPLETED"]);
const methodEnum = z.enum(["CASH", "GCASH", "MAYA", "BANK_TRANSFER"]);

function refresh(orderId?: string) {
  revalidatePath("/admin/orders");
  if (orderId) revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
}

// ─── Status ───────────────────────────────────────────────────────────

const statusSchema = z.object({
  orderId: z.string().min(1),
  status: statusEnum,
  note: optionalText(500),
  notify: checkbox,
});

export async function updateStatusAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", statusSchema, fd, async (d, user) => {
    if (d.status === "CANCELLED" && !d.note) throw new ActionError("Please give a reason for cancelling.", { note: "Reason is required" });
    const { order, notification } = await updateOrderStatus(d.orderId, d.status as (typeof ORDER_STATUSES)[number], user.id, d.note);
    await audit(user.id, "status", "Order", d.orderId, { status: d.status, note: d.note });
    if (notification && d.notify) after(() => sendOrderNotification(order.id, notification).then(() => undefined));
    refresh(d.orderId);
    return `Status updated${notification && d.notify ? " and customer notified (if an email is on file)" : ""}.`;
  });
}

// ─── Schedule ─────────────────────────────────────────────────────────

const optionalTime = z.preprocess((v) => (v === "" ? undefined : v), hhmm.optional());

const scheduleSchema = z.object({
  orderId: z.string().min(1),
  pickupDate: optionalYmd,
  pickupTime: optionalTime,
  pickupSlot: optionalText(80),
  deliveryDate: optionalYmd,
  deliveryTime: optionalTime,
  deliverySlot: optionalText(80),
  markScheduled: checkbox,
  notify: checkbox,
});

export async function scheduleAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", scheduleSchema, fd, async (d, user) => {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: d.orderId } });
    const slots = await prisma.timeSlot.findMany({ where: { isActive: true } });
    const slotStart = (label?: string) => slots.find((s) => (s.label || "") === label || `${s.startTime}-${s.endTime}` === label)?.startTime;

    const pickupAt = d.pickupDate ? manilaDateTime(d.pickupDate, d.pickupTime || slotStart(d.pickupSlot) || "08:00") : null;
    const deliveryAt = d.deliveryDate ? manilaDateTime(d.deliveryDate, d.deliveryTime || slotStart(d.deliverySlot) || "08:00") : null;

    await prisma.order.update({
      where: { id: d.orderId },
      data: {
        scheduledPickupAt: order.pickupRequired ? pickupAt : null,
        pickupSlot: order.pickupRequired ? d.pickupSlot ?? null : null,
        scheduledDeliveryAt: order.deliveryRequired ? deliveryAt : null,
        deliverySlot: order.deliveryRequired ? d.deliverySlot ?? null : null,
      },
    });
    let note = "Schedule saved.";
    if (d.markScheduled && order.pickupRequired && pickupAt && ["PENDING_CONFIRMATION", "CONFIRMED"].includes(order.status)) {
      const { notification } = await updateOrderStatus(d.orderId, "SCHEDULED_FOR_PICKUP", user.id, "Pickup scheduled");
      if (notification && d.notify) after(() => sendOrderNotification(d.orderId, notification).then(() => undefined));
      note = "Schedule saved and order marked as Scheduled for Pickup.";
    }
    await audit(user.id, "schedule", "Order", d.orderId, { pickupAt, deliveryAt });
    refresh(d.orderId);
    revalidatePath("/admin/schedule");
    return note;
  });
}

// ─── Charges ──────────────────────────────────────────────────────────

const chargesSchema = z
  .object({
    orderId: z.string().min(1),
    itemServiceId: z.array(z.string()).default([]),
    itemName: z.array(z.string().trim().min(1, "Item name required").max(120)).default([]),
    itemType: z.array(z.enum(["PER_KG", "PER_ITEM", "FIXED", "PER_LOAD"])).default([]),
    itemPrice: z.array(z.string()).default([]),
    itemQty: z.array(z.string()).default([]),
    itemMinKg: z.array(z.string()).default([]),
    itemKgPerLoad: z.array(z.string()).default([]),
    actualWeightKg: optionalNumber(0, 1000),
    pickupFee: requiredNumber(0, 100000, "Pickup fee"),
    deliveryFee: requiredNumber(0, 100000, "Delivery fee"),
    promotionId: optionalText(60),
    manualDiscount: requiredNumber(0, 1000000, "Discount"),
    discountNote: optionalText(200),
    adjustmentAmount: requiredNumber(-1000000, 1000000, "Adjustment"),
    adjustmentNote: optionalText(200),
    pricesFinal: checkbox,
  })
  .superRefine((d, ctx) => {
    const n = d.itemName.length;
    if (n === 0) ctx.addIssue({ code: "custom", path: ["items"], message: "Add at least one line item" });
    if ([d.itemType, d.itemPrice, d.itemQty, d.itemMinKg, d.itemKgPerLoad, d.itemServiceId].some((a) => a.length !== n)) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Line items are incomplete" });
    }
  });

function num(v: string | undefined): number | null {
  if (v === undefined || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function chargesAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", chargesSchema, fd, async (d, user) => {
    const items = d.itemName.map((name, i) => {
      const price = num(d.itemPrice[i]);
      const qty = num(d.itemQty[i]) ?? 0;
      if (price !== null && (price < 0 || price > 100000)) throw new ActionError(`Invalid price on line ${i + 1}`, { items: "Check prices" });
      if (qty < 0 || qty > 10000) throw new ActionError(`Invalid quantity on line ${i + 1}`, { items: "Check quantities" });
      const kgPerLoad = num(d.itemKgPerLoad[i]);
      if (d.itemType[i] === "PER_LOAD" && (kgPerLoad === null || kgPerLoad <= 0 || kgPerLoad > 1000)) {
        throw new ActionError(`Enter the kg per load on line ${i + 1}`, { items: "Kg per load is required" });
      }
      return {
        kgPerLoad: d.itemType[i] === "PER_LOAD" ? kgPerLoad : null,
        serviceId: d.itemServiceId[i] || null,
        serviceName: name,
        pricingType: d.itemType[i],
        unitPrice: price,
        quantity: qty,
        minimumKg: num(d.itemMinKg[i]),
      };
    });
    if (d.pricesFinal && items.some((i) => i.unitPrice === null)) {
      throw new ActionError("Every line needs a price before charges can be marked final.", { items: "Missing price" });
    }
    const updated = await updateOrderCharges(d.orderId, {
      items,
      actualWeightKg: d.actualWeightKg ?? null,
      pickupFee: d.pickupFee,
      deliveryFee: d.deliveryFee,
      promotionId: d.promotionId ?? null,
      manualDiscount: d.manualDiscount,
      discountNote: d.discountNote,
      adjustmentAmount: d.adjustmentAmount,
      adjustmentNote: d.adjustmentNote,
      pricesFinal: d.pricesFinal,
    });
    await audit(user.id, "charges", "Order", d.orderId, { total: updated.total.toString(), pricesFinal: d.pricesFinal });
    refresh(d.orderId);
    return "Charges updated.";
  });
}

// ─── Payments ─────────────────────────────────────────────────────────

const paymentSchema = z.object({
  orderId: z.string().min(1),
  type: z.enum(["PAYMENT", "REFUND"]),
  method: methodEnum,
  amount: requiredNumber(0.01, 1000000, "Amount"),
  referenceNo: optionalText(100),
  notes: optionalText(300),
  receivedDate: optionalYmd,
});

export async function paymentAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", paymentSchema, fd, async (d, user) => {
    try {
      const receivedAt =
        d.receivedDate && d.receivedDate !== manilaDateString() ? manilaDateTime(d.receivedDate, "12:00") : new Date();
      await recordPayment(d.orderId, { type: d.type, method: d.method, amount: d.amount, referenceNo: d.referenceNo, notes: d.notes, receivedAt }, user.id);
    } catch (err) {
      if (err instanceof PaymentError) throw new ActionError(err.message, { amount: err.message });
      throw err;
    }
    await audit(user.id, d.type === "REFUND" ? "refund" : "payment", "Order", d.orderId, { amount: d.amount, method: d.method });
    refresh(d.orderId);
    return d.type === "REFUND" ? "Refund recorded." : "Payment recorded.";
  });
}

const deletePaymentSchema = z.object({ orderId: z.string().min(1), paymentId: z.string().min(1) });

export async function deletePaymentAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", deletePaymentSchema, fd, async (d, user) => {
    const p = await prisma.payment.findUnique({ where: { id: d.paymentId } });
    if (!p || p.orderId !== d.orderId) throw new ActionError("Payment not found.");
    await deletePayment(d.paymentId);
    await audit(user.id, "delete-payment", "Order", d.orderId, { amount: p.amount.toString(), method: p.method, type: p.type });
    refresh(d.orderId);
    return "Payment entry removed.";
  });
}

// ─── Customer & notes ─────────────────────────────────────────────────

const detailsSchema = z.object({
  orderId: z.string().min(1),
  customerName: requiredText(120, "Name"),
  mobile: phMobile,
  email: optionalEmail,
  addressLine: optionalText(300),
  serviceAreaId: optionalText(60),
  landmark: optionalText(200),
  pickupRequired: checkbox,
  deliveryRequired: checkbox,
  estimatedWeightKg: optionalNumber(0, 1000),
  specialInstructions: optionalText(1000),
  internalNotes: optionalText(2000),
  preferredPaymentMethod: z.preprocess((v) => (v === "" ? undefined : v), methodEnum.optional()),
});

export async function detailsAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", detailsSchema, fd, async (d, user) => {
    const area = d.serviceAreaId ? await prisma.serviceArea.findUnique({ where: { id: d.serviceAreaId } }) : null;
    if ((d.pickupRequired || d.deliveryRequired) && (!d.addressLine || !area)) {
      throw new ActionError("Address and barangay are required for pickup or delivery.", {
        ...(d.addressLine ? {} : { addressLine: "Required" }),
        ...(area ? {} : { serviceAreaId: "Required" }),
      });
    }
    await prisma.order.update({
      where: { id: d.orderId },
      data: {
        customerName: d.customerName,
        mobile: d.mobile,
        email: d.email ?? null,
        addressLine: d.addressLine ?? null,
        serviceAreaId: area?.id ?? null,
        barangay: area?.name ?? null,
        landmark: d.landmark ?? null,
        pickupRequired: d.pickupRequired,
        deliveryRequired: d.deliveryRequired,
        estimatedWeightKg: d.estimatedWeightKg ?? null,
        specialInstructions: d.specialInstructions ?? null,
        internalNotes: d.internalNotes ?? null,
        preferredPaymentMethod: d.preferredPaymentMethod ?? null,
      },
    });
    await audit(user.id, "update", "Order", d.orderId);
    refresh(d.orderId);
    return "Order details saved.";
  });
}

// ─── Notifications & message generator ────────────────────────────────

const notifySchema = z.object({ orderId: z.string().min(1), event: eventEnum });

export async function sendNotificationAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", notifySchema, fd, async (d, user) => {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: d.orderId }, select: { email: true } });
    if (!order.email) throw new ActionError("This customer has no email address. Use the message generator to text them instead.");
    const results = await sendOrderNotification(d.orderId, d.event, { force: true });
    await audit(user.id, "notify", "Order", d.orderId, { event: d.event });
    refresh(d.orderId);
    const email = results.find((r) => r.channel === "email");
    if (!email) return "Nothing to send.";
    if (email.result.status === "SENT") return "Email sent.";
    throw new ActionError(`Email not sent: ${email.result.error ?? email.result.status}`);
  });
}

export async function renderMessageAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", notifySchema, fd, async (d) => {
    const msg = await renderOrderMessage(d.orderId, d.event);
    return { message: "Message ready.", data: { shortText: msg.shortText, subject: msg.subject, text: msg.text } };
  });
}

// ─── Pickup / delivery completion (schedule page) ─────────────────────

const completeSchema = z.object({ orderId: z.string().min(1), kind: z.enum(["pickup", "delivery"]), notify: checkbox });

export async function markLogisticsDoneAction(_: ActionState, fd: FormData) {
  return adminAction("schedule:manage", completeSchema, fd, async (d, user) => {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: d.orderId } });
    const now = new Date();
    if (d.kind === "pickup") {
      await prisma.order.update({ where: { id: d.orderId }, data: { pickupCompletedAt: now } });
      if (["PENDING_CONFIRMATION", "CONFIRMED", "SCHEDULED_FOR_PICKUP"].includes(order.status)) {
        await updateOrderStatus(d.orderId, "PICKED_UP", user.id, "Pickup completed");
      }
    } else {
      await prisma.order.update({ where: { id: d.orderId }, data: { deliveryCompletedAt: now } });
      if (order.status !== "COMPLETED" && order.status !== "CANCELLED") {
        const { notification } = await updateOrderStatus(d.orderId, "COMPLETED", user.id, "Delivered");
        if (notification && d.notify) after(() => sendOrderNotification(d.orderId, notification).then(() => undefined));
      }
    }
    await audit(user.id, `${d.kind}-done`, "Order", d.orderId);
    refresh(d.orderId);
    revalidatePath("/admin/schedule");
    return d.kind === "pickup" ? "Pickup marked as done." : "Delivery marked as done.";
  });
}

// ─── Walk-in order ────────────────────────────────────────────────────

const walkInSchema = z.object({
  customerName: requiredText(120, "Name"),
  mobile: phMobile,
  email: optionalEmail,
  pickupRequired: checkbox,
  deliveryRequired: checkbox,
  addressLine: optionalText(300),
  serviceAreaId: optionalText(60),
  landmark: optionalText(200),
  serviceId: z.array(z.string()).default([]),
  qty: z.array(z.string()).default([]),
  actualWeightKg: optionalNumber(0, 1000),
  specialInstructions: optionalText(1000),
  internalNotes: optionalText(2000),
  paymentMethod: z.preprocess((v) => (v === "" ? undefined : v), methodEnum.optional()),
  status: statusEnum,
});

export async function createWalkInAction(_: ActionState, fd: FormData) {
  let createdId: string | null = null;
  const result = await adminAction("orders:manage", walkInSchema, fd, async (d, user) => {
    const items = d.serviceId
      .map((id, i) => ({ serviceId: id, quantity: Number(d.qty[i] || 0) }))
      .filter((i) => i.serviceId && Number.isFinite(i.quantity) && i.quantity > 0);
    if (items.length === 0) throw new ActionError("Add at least one service with a quantity.", { items: "Add at least one service" });
    try {
      const order = await createWalkInOrder(
        {
          customerName: d.customerName,
          mobile: d.mobile,
          email: d.email,
          pickupRequired: d.pickupRequired,
          deliveryRequired: d.deliveryRequired,
          addressLine: d.addressLine,
          serviceAreaId: d.serviceAreaId,
          landmark: d.landmark,
          items,
          actualWeightKg: d.actualWeightKg,
          specialInstructions: d.specialInstructions,
          internalNotes: d.internalNotes,
          paymentMethod: d.paymentMethod,
          status: d.status as (typeof ORDER_STATUSES)[number],
        },
        user.id,
      );
      createdId = order.id;
      await audit(user.id, "create-walk-in", "Order", order.id, { reference: order.reference });
    } catch (err) {
      if (err instanceof BookingError) throw new ActionError(err.message, err.fieldErrors);
      throw err;
    }
    refresh();
    return "Order created.";
  });
  if (createdId) redirect(`/admin/orders/${createdId}?created=1`);
  return result;
}
