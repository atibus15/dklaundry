import { Prisma, type OrderStatus, type PaymentMethod, type PricingType } from "@prisma/client";
import { prisma } from "./db";
import { toNumber, toNumberOrNull } from "./money";
import { refreshPaymentStatus } from "./payments";
import { calculatePricing, isWeightBased, type PromotionInput } from "./pricing";
import { generateReference } from "./reference";
import { getSetting } from "./settings";
import { STATUS_NOTIFICATION } from "./status";
import { addDays, DAY_NAMES, dayOfWeek, formatHHMM, manilaDateString, ymdToDbDate } from "./time";
import { deliveryFlags, type BookingInput } from "./validation/booking";
import type { FieldErrors } from "./validation/common";

type Tx = Prisma.TransactionClient;

export class BookingError extends Error {
  constructor(
    message: string,
    public fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = "BookingError";
  }
}

// ─── Lookups ──────────────────────────────────────────────────────────

export function slotLabel(slot: { startTime: string; endTime: string; label?: string | null }): string {
  return slot.label?.trim() || `${formatHHMM(slot.startTime)} – ${formatHHMM(slot.endTime)}`;
}

/** Active promotions valid at `now`. */
export async function activePromotions(now = new Date(), tx: Tx = prisma) {
  return tx.promotion.findMany({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: { createdAt: "desc" },
  });
}

export function promoInput(p: { discountType: "PERCENT" | "FIXED"; value: Prisma.Decimal; minSubtotal: Prisma.Decimal | null } | null): PromotionInput | null {
  if (!p) return null;
  return { discountType: p.discountType, value: toNumber(p.value), minSubtotal: toNumberOrNull(p.minSubtotal) };
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/** Insert with a fresh reference, retrying on the (rare) collision. */
async function withUniqueReference<T>(fn: (reference: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const reference = generateReference(new Date(), attempt < 3 ? 4 : 6);
    try {
      return await fn(reference);
    } catch (err) {
      if (isUniqueViolation(err) && String((err as Prisma.PrismaClientKnownRequestError).meta?.target ?? "").includes("reference")) continue;
      throw err;
    }
  }
  throw new Error("Could not allocate a booking reference");
}

async function upsertCustomer(
  tx: Tx,
  data: { name: string; mobile: string; email?: string | null },
  address?: { addressLine: string; barangay: string; serviceAreaId: string | null; landmark?: string | null },
) {
  const existing = await tx.customer.findUnique({ where: { mobile: data.mobile } });
  const customer = existing
    ? await tx.customer.update({
        where: { id: existing.id },
        data: { email: existing.email || data.email || null },
      })
    : await tx.customer.create({ data: { name: data.name, mobile: data.mobile, email: data.email || null } });

  if (address) {
    const same = await tx.customerAddress.findFirst({
      where: { customerId: customer.id, addressLine: address.addressLine, barangay: address.barangay },
    });
    if (same) {
      if (address.landmark && address.landmark !== same.landmark) {
        await tx.customerAddress.update({ where: { id: same.id }, data: { landmark: address.landmark } });
      }
    } else {
      const count = await tx.customerAddress.count({ where: { customerId: customer.id } });
      await tx.customerAddress.create({
        data: { customerId: customer.id, ...address, landmark: address.landmark || null, isDefault: count === 0 },
      });
    }
  }
  return customer;
}

function initialQuantity(type: PricingType, estimatedKg: number | undefined): number {
  if (type === "PER_KG" || type === "PER_LOAD") return estimatedKg ?? 0;
  if (type === "FIXED") return 1;
  return 0; // per-item services are counted at the shop
}

// ─── Online booking ───────────────────────────────────────────────────

export async function createBooking(input: BookingInput, opts: { now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const [pricing, hours] = await Promise.all([getSetting("pricing"), getSetting("hours")]);
  if (!pricing.acceptingOnlineBookings) {
    throw new BookingError("Online booking is temporarily unavailable. Please call or message us.");
  }

  const { pickupRequired, deliveryRequired } = deliveryFlags(input.deliveryOption);
  const errors: FieldErrors = {};

  // Services
  const services = await prisma.service.findMany({
    where: { id: { in: input.serviceIds }, isActive: true, isBookable: true },
    orderBy: { sortOrder: "asc" },
  });
  if (services.length !== new Set(input.serviceIds).size) errors.serviceIds = "One of the selected services is no longer available.";
  if (services.some((s) => isWeightBased(s.pricingType)) && !input.estimatedWeightKg) {
    errors.estimatedWeightKg = "Enter an estimated weight (you can guess, we weigh it at the shop)";
  }

  // Area
  let area: Awaited<ReturnType<typeof prisma.serviceArea.findUnique>> = null;
  if (pickupRequired || deliveryRequired) {
    area = input.serviceAreaId ? await prisma.serviceArea.findUnique({ where: { id: input.serviceAreaId } }) : null;
    if (!area || !area.isActive) errors.serviceAreaId = "Sorry, we don't serve this barangay yet. Please choose drop-off or contact us.";
  } else if (input.serviceAreaId) {
    area = await prisma.serviceArea.findUnique({ where: { id: input.serviceAreaId } });
  }

  // Date
  const today = manilaDateString(now);
  const earliest = addDays(today, pricing.minBookingLeadDays);
  const latest = addDays(today, pricing.maxBookingAdvanceDays);
  if (input.preferredDate < earliest) errors.preferredDate = `Choose a date on or after ${earliest}`;
  else if (input.preferredDate > latest) errors.preferredDate = `Choose a date within the next ${pricing.maxBookingAdvanceDays} days`;
  const dow = dayOfWeek(input.preferredDate);
  if (hours.configured) {
    const day = hours.days.find((d) => d.day === dow);
    if (!day || day.closed) errors.preferredDate = `Sorry, we are closed on ${DAY_NAMES[dow]}s.`;
  }

  // Time slot
  let slotText = "";
  const slots = await prisma.timeSlot.findMany({ where: { isActive: true, type: { in: ["PICKUP", "BOTH"] } } });
  if (slots.length > 0) {
    const slot = slots.find((s) => s.id === input.preferredTime);
    if (!slot) errors.preferredTime = "Choose one of the available time slots";
    else if (!slot.daysOfWeek.includes(dow)) errors.preferredTime = "This time slot is not available on the selected day";
    else {
      slotText = slotLabel(slot);
      if (slot.capacity && !errors.preferredDate) {
        const taken = await prisma.order.count({
          where: {
            preferredPickupDate: ymdToDbDate(input.preferredDate),
            preferredPickupSlot: slotText,
            status: { not: "CANCELLED" },
          },
        });
        if (taken >= slot.capacity) errors.preferredTime = "This time slot is fully booked. Please choose another.";
      }
    }
  } else {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.preferredTime)) errors.preferredTime = "Enter a valid time";
    else slotText = formatHHMM(input.preferredTime);
  }

  // Promotion
  const promos = await activePromotions(now);
  let promotion: (typeof promos)[number] | null = null;
  if (input.promoCode) {
    promotion = promos.find((p) => p.code && p.code.toUpperCase() === input.promoCode!.toUpperCase()) ?? null;
    if (!promotion) errors.promoCode = "This promo code is not valid";
  }

  if (Object.keys(errors).length > 0) throw new BookingError("Please check the highlighted fields.", errors);

  // Pricing estimate
  const lines = services.map((s) => ({
    service: s,
    pricingType: s.pricingType,
    unitPrice: toNumberOrNull(s.price),
    quantity: initialQuantity(s.pricingType, input.estimatedWeightKg),
    minimumKg: toNumberOrNull(s.minimumKg),
    kgPerLoad: toNumberOrNull(s.kgPerLoad),
  }));
  const pickupFee = pickupRequired ? (toNumberOrNull(area?.pickupFee) ?? pricing.defaultPickupFee) : 0;
  const deliveryFee = deliveryRequired ? (toNumberOrNull(area?.deliveryFee) ?? pricing.defaultDeliveryFee) : 0;

  const basePricing = {
    lines,
    pickupRequired,
    deliveryRequired,
    pickupFee,
    deliveryFee,
    freeDeliveryThreshold: pricing.freeDeliveryThreshold,
    freeThresholdAppliesToPickup: pricing.freeThresholdAppliesToPickup,
  };
  if (!promotion) {
    // Automatic (code-less) promotions: pick the one giving the biggest discount.
    let best = 0;
    for (const p of promos.filter((p) => !p.code)) {
      const d = calculatePricing({ ...basePricing, promotion: promoInput(p) }).promoDiscount;
      if (d > best) {
        best = d;
        promotion = p;
      }
    }
  }
  const result = calculatePricing({ ...basePricing, promotion: promoInput(promotion) });

  return withUniqueReference((reference) =>
    prisma.$transaction(async (tx) => {
      const customer = await upsertCustomer(
        tx,
        { name: input.customerName, mobile: input.mobile, email: input.email },
        input.addressLine && area
          ? { addressLine: input.addressLine, barangay: area.name, serviceAreaId: area.id, landmark: input.landmark }
          : undefined,
      );
      return tx.order.create({
        data: {
          reference,
          source: "ONLINE",
          status: "PENDING_CONFIRMATION",
          customerId: customer.id,
          customerName: input.customerName,
          mobile: input.mobile,
          email: input.email ?? null,
          addressLine: input.addressLine ?? null,
          barangay: area?.name ?? null,
          serviceAreaId: area?.id ?? null,
          landmark: input.landmark ?? null,
          pickupRequired,
          deliveryRequired,
          preferredPickupDate: ymdToDbDate(input.preferredDate),
          preferredPickupSlot: slotText,
          estimatedWeightKg: input.estimatedWeightKg ?? null,
          specialInstructions: input.specialInstructions ?? null,
          preferredPaymentMethod: input.paymentMethod as PaymentMethod,
          subtotal: result.subtotal,
          pickupFee: result.pickupFee,
          deliveryFee: result.deliveryFee,
          promotionId: promotion?.id ?? null,
          promoDiscount: result.promoDiscount,
          total: result.total,
          pricesFinal: false,
          termsAcceptedAt: now,
          items: {
            create: lines.map((l, i) => ({
              serviceId: l.service.id,
              serviceName: l.service.name,
              pricingType: l.pricingType,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              minimumKg: l.minimumKg,
              kgPerLoad: l.kgPerLoad,
              lineTotal: result.lines[i].lineTotal,
            })),
          },
          statusHistory: { create: { status: "PENDING_CONFIRMATION", note: "Booking submitted online" } },
        },
        include: { items: true },
      });
    }),
  ).then((order) => ({ order, estimateComplete: result.complete }));
}

// ─── Walk-in orders (admin) ───────────────────────────────────────────

export interface WalkInInput {
  customerName: string;
  mobile: string;
  email?: string;
  pickupRequired: boolean;
  deliveryRequired: boolean;
  addressLine?: string;
  serviceAreaId?: string;
  landmark?: string;
  items: { serviceId: string; quantity: number }[];
  actualWeightKg?: number;
  specialInstructions?: string;
  internalNotes?: string;
  paymentMethod?: PaymentMethod;
  status: OrderStatus;
}

export async function createWalkInOrder(input: WalkInInput, userId: string) {
  const pricing = await getSetting("pricing");
  const services = await prisma.service.findMany({ where: { id: { in: input.items.map((i) => i.serviceId) } } });
  if (services.length === 0) throw new BookingError("Add at least one service.", { items: "Add at least one service" });
  const area = input.serviceAreaId ? await prisma.serviceArea.findUnique({ where: { id: input.serviceAreaId } }) : null;
  if ((input.pickupRequired || input.deliveryRequired) && (!input.addressLine || !area)) {
    throw new BookingError("Address and barangay are required for pickup or delivery.", {
      addressLine: !input.addressLine ? "Address is required" : "",
      serviceAreaId: !area ? "Choose a barangay" : "",
    });
  }

  const lines = input.items
    .map((it) => {
      const s = services.find((x) => x.id === it.serviceId);
      if (!s) return null;
      return {
        service: s,
        pricingType: s.pricingType,
        unitPrice: toNumberOrNull(s.price),
        quantity: it.quantity,
        minimumKg: toNumberOrNull(s.minimumKg),
        kgPerLoad: toNumberOrNull(s.kgPerLoad),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const result = calculatePricing({
    lines,
    pickupRequired: input.pickupRequired,
    deliveryRequired: input.deliveryRequired,
    pickupFee: input.pickupRequired ? (toNumberOrNull(area?.pickupFee) ?? pricing.defaultPickupFee) : 0,
    deliveryFee: input.deliveryRequired ? (toNumberOrNull(area?.deliveryFee) ?? pricing.defaultDeliveryFee) : 0,
    freeDeliveryThreshold: pricing.freeDeliveryThreshold,
    freeThresholdAppliesToPickup: pricing.freeThresholdAppliesToPickup,
  });
  const now = new Date();

  return withUniqueReference((reference) =>
    prisma.$transaction(async (tx) => {
      const customer = await upsertCustomer(
        tx,
        { name: input.customerName, mobile: input.mobile, email: input.email },
        input.addressLine && area
          ? { addressLine: input.addressLine, barangay: area.name, serviceAreaId: area.id, landmark: input.landmark }
          : undefined,
      );
      const order = await tx.order.create({
        data: {
          reference,
          source: "WALK_IN",
          status: input.status,
          customerId: customer.id,
          customerName: input.customerName,
          mobile: input.mobile,
          email: input.email || null,
          addressLine: input.addressLine || null,
          barangay: area?.name ?? null,
          serviceAreaId: area?.id ?? null,
          landmark: input.landmark || null,
          pickupRequired: input.pickupRequired,
          deliveryRequired: input.deliveryRequired,
          preferredPickupDate: ymdToDbDate(manilaDateString(now)),
          actualWeightKg: input.actualWeightKg ?? null,
          specialInstructions: input.specialInstructions || null,
          internalNotes: input.internalNotes || null,
          preferredPaymentMethod: input.paymentMethod ?? null,
          subtotal: result.subtotal,
          pickupFee: result.pickupFee,
          deliveryFee: result.deliveryFee,
          total: result.total,
          pricesFinal: result.complete,
          createdById: userId,
          confirmedAt: input.status !== "PENDING_CONFIRMATION" ? now : null,
          items: {
            create: lines.map((l, i) => ({
              serviceId: l.service.id,
              serviceName: l.service.name,
              pricingType: l.pricingType,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              minimumKg: l.minimumKg,
              kgPerLoad: l.kgPerLoad,
              lineTotal: result.lines[i].lineTotal,
            })),
          },
          statusHistory: { create: { status: input.status, note: "Walk-in order created", changedById: userId } },
        },
      });
      return order;
    }),
  );
}

// ─── Status changes ───────────────────────────────────────────────────

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  userId: string | null,
  note?: string,
) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (order.status === status) return { order, notification: null };
  const now = new Date();
  const data: Prisma.OrderUpdateInput = { status };
  if (status === "CONFIRMED" && !order.confirmedAt) data.confirmedAt = now;
  if (status === "PICKED_UP" && !order.pickupCompletedAt) data.pickupCompletedAt = now;
  if (status === "COMPLETED") {
    data.completedAt = now;
    if (order.deliveryRequired && !order.deliveryCompletedAt) data.deliveryCompletedAt = now;
    if (order.pickupRequired && !order.pickupCompletedAt) data.pickupCompletedAt = now;
  }
  if (status === "CANCELLED") {
    data.cancelledAt = now;
    data.cancelReason = note || order.cancelReason;
  } else if (order.status === "CANCELLED") {
    data.cancelledAt = null;
  }
  const updated = await prisma.$transaction(async (tx) => {
    const u = await tx.order.update({ where: { id: orderId }, data });
    await tx.orderStatusHistory.create({ data: { orderId, status, note: note || null, changedById: userId } });
    return u;
  });
  return { order: updated, notification: STATUS_NOTIFICATION[status] ?? null };
}

// ─── Charges ──────────────────────────────────────────────────────────

export interface ChargesInput {
  items: { id?: string; serviceId?: string | null; serviceName: string; pricingType: PricingType; unitPrice: number | null; quantity: number; minimumKg: number | null; kgPerLoad?: number | null }[];
  actualWeightKg: number | null;
  pickupFee: number;
  deliveryFee: number;
  promotionId: string | null;
  manualDiscount: number;
  discountNote?: string | null;
  adjustmentAmount: number;
  adjustmentNote?: string | null;
  pricesFinal: boolean;
}

/** Save staff-edited charges and recompute totals and payment status. */
export async function updateOrderCharges(orderId: string, input: ChargesInput) {
  const promotion = input.promotionId ? await prisma.promotion.findUnique({ where: { id: input.promotionId } }) : null;
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const result = calculatePricing({
    lines: input.items.map((i) => ({ pricingType: i.pricingType, unitPrice: i.unitPrice, quantity: i.quantity, minimumKg: i.minimumKg, kgPerLoad: i.kgPerLoad })),
    pickupRequired: order.pickupRequired,
    deliveryRequired: order.deliveryRequired,
    pickupFee: input.pickupFee,
    deliveryFee: input.deliveryFee,
    promotion: promoInput(promotion),
    manualDiscount: input.manualDiscount,
    adjustment: input.adjustmentAmount,
  });

  return prisma.$transaction(async (tx) => {
    await tx.orderItem.deleteMany({ where: { orderId } });
    await tx.order.update({
      where: { id: orderId },
      data: {
        actualWeightKg: input.actualWeightKg,
        subtotal: result.subtotal,
        pickupFee: result.pickupFee,
        deliveryFee: result.deliveryFee,
        promotionId: promotion?.id ?? null,
        promoDiscount: result.promoDiscount,
        manualDiscount: result.manualDiscount,
        discountNote: input.discountNote || null,
        adjustmentAmount: result.adjustment,
        adjustmentNote: input.adjustmentNote || null,
        total: result.total,
        pricesFinal: input.pricesFinal,
        items: {
          create: input.items.map((i, idx) => ({
            serviceId: i.serviceId || null,
            serviceName: i.serviceName,
            pricingType: i.pricingType,
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            minimumKg: i.minimumKg,
            kgPerLoad: i.kgPerLoad ?? null,
            lineTotal: result.lines[idx].lineTotal,
          })),
        },
      },
    });
    return refreshPaymentStatus(orderId, tx);
  });
}

// ─── Tracking ─────────────────────────────────────────────────────────

/** Look up an order by reference AND registered mobile (both must match). */
export async function findOrderForTracking(reference: string, mobile: string) {
  const order = await prisma.order.findUnique({
    where: { reference },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" }, select: { status: true, createdAt: true } },
    },
  });
  if (!order || order.mobile !== mobile) return null;
  return order;
}
