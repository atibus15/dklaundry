"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { ActionError, adminAction, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { getSetting, saveSetting } from "@/lib/settings";
import { deleteUpload, imageFromForm } from "@/lib/uploads";
import {
  checkbox,
  hhmm,
  nullableMoney,
  optionalNumber,
  optionalText,
  optionalYmd,
  requiredNumber,
  requiredText,
} from "@/lib/validation/common";
import { manilaDateTime } from "@/lib/time";

function refreshSite() {
  revalidatePath("/", "layout");
}

const idOnly = z.object({ id: z.string().min(1) });

// ─── Services ─────────────────────────────────────────────────────────

const serviceSchema = z.object({
  id: optionalText(60),
  name: requiredText(120, "Name"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes")
    .max(60),
  shortDescription: requiredText(300, "Short description"),
  description: requiredText(3000, "Description"),
  features: optionalText(1000),
  icon: requiredText(40, "Icon"),
  pricingType: z.enum(["PER_LOAD", "PER_KG", "PER_ITEM", "FIXED"]),
  price: nullableMoney,
  unitLabel: optionalText(30),
  minimumKg: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0).max(1000).nullable()),
  kgPerLoad: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().min(0.1, "Must be more than 0").max(1000).nullable()),
  turnaround: optionalText(120),
  isActive: checkbox,
  isBookable: checkbox,
  sortOrder: requiredNumber(0, 1000, "Sort order"),
});

export async function saveServiceAction(_: ActionState, fd: FormData) {
  let createdId: string | null = null;
  const res = await adminAction("catalog:manage", serviceSchema, fd, async (d, user) => {
    if (d.pricingType === "PER_LOAD" && !d.kgPerLoad) {
      throw new ActionError("Enter how many kg fit in one load.", { kgPerLoad: "Required for per-load pricing" });
    }
    const existing = d.id ? await prisma.service.findUnique({ where: { id: d.id } }) : null;
    let imageUrl = existing?.imageUrl ?? null;
    const uploaded = await imageFromForm(fd, "image", "service");
    if (uploaded || fd.get("imageRemove") === "on") {
      await deleteUpload(imageUrl);
      imageUrl = uploaded ?? null;
    }
    const data = {
      name: d.name,
      slug: d.slug,
      shortDescription: d.shortDescription,
      description: d.description,
      features: (d.features ?? "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12),
      icon: d.icon,
      imageUrl,
      pricingType: d.pricingType,
      price: d.price,
      unitLabel: d.unitLabel ?? null,
      minimumKg: d.pricingType === "PER_KG" ? d.minimumKg : null,
      kgPerLoad: d.pricingType === "PER_LOAD" ? d.kgPerLoad : null,
      turnaround: d.turnaround ?? null,
      isActive: d.isActive,
      isBookable: d.isBookable,
      sortOrder: d.sortOrder,
    };
    try {
      if (existing) {
        await prisma.service.update({ where: { id: existing.id }, data });
        await audit(user.id, "update", "Service", existing.id, { price: d.price, isActive: d.isActive });
      } else {
        const s = await prisma.service.create({ data });
        createdId = s.id;
        await audit(user.id, "create", "Service", s.id);
      }
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ActionError("This URL slug is already used.", { slug: "Already used" });
      throw err;
    }
    revalidatePath("/admin/services");
    refreshSite();
    return "Service saved.";
  });
  if (createdId) redirect(`/admin/services/${createdId}`);
  return res;
}

export async function deleteServiceAction(_: ActionState, fd: FormData) {
  let done = false;
  const res = await adminAction("catalog:manage", idOnly, fd, async (d, user) => {
    const used = await prisma.orderItem.count({ where: { serviceId: d.id } });
    if (used > 0) throw new ActionError("This service is used by existing orders. Deactivate it instead.");
    const s = await prisma.service.delete({ where: { id: d.id } });
    await deleteUpload(s.imageUrl);
    await audit(user.id, "delete", "Service", d.id, { name: s.name });
    refreshSite();
    done = true;
  });
  if (done) redirect("/admin/services");
  return res;
}

// ─── Fees & booking rules ─────────────────────────────────────────────

const pricingFormSchema = z.object({
  defaultPickupFee: nullableMoney,
  defaultDeliveryFee: nullableMoney,
  freeDeliveryThreshold: nullableMoney,
  freeThresholdAppliesToPickup: checkbox,
  minBookingLeadDays: requiredNumber(0, 14, "Lead days"),
  maxBookingAdvanceDays: requiredNumber(1, 90, "Advance days"),
  pricingNote: optionalText(500),
  acceptingOnlineBookings: checkbox,
});

export async function savePricingAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", pricingFormSchema, fd, async (d, user) => {
    const current = await getSetting("pricing");
    await saveSetting("pricing", { ...current, ...d, pricingNote: d.pricingNote ?? "" });
    await audit(user.id, "update", "Setting", "pricing", d);
    refreshSite();
    return "Fees and booking rules saved.";
  });
}

// ─── Service areas ────────────────────────────────────────────────────

const areaSchema = z.object({
  id: optionalText(60),
  name: requiredText(120, "Barangay name"),
  isActive: checkbox,
  pickupFee: nullableMoney,
  deliveryFee: nullableMoney,
  notes: optionalText(300),
  sortOrder: requiredNumber(0, 1000, "Sort order"),
});

export async function saveAreaAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", areaSchema, fd, async (d, user) => {
    const data = { name: d.name, isActive: d.isActive, pickupFee: d.pickupFee, deliveryFee: d.deliveryFee, notes: d.notes ?? null, sortOrder: d.sortOrder };
    try {
      const a = d.id ? await prisma.serviceArea.update({ where: { id: d.id }, data }) : await prisma.serviceArea.create({ data });
      await audit(user.id, d.id ? "update" : "create", "ServiceArea", a.id, data);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ActionError("A barangay with this name already exists.", { name: "Already exists" });
      throw err;
    }
    revalidatePath("/admin/areas");
    refreshSite();
    return `${d.name} saved.`;
  });
}

export async function deleteAreaAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", idOnly, fd, async (d, user) => {
    const a = await prisma.serviceArea.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "ServiceArea", d.id, { name: a.name });
    revalidatePath("/admin/areas");
    refreshSite();
    return "Barangay removed.";
  });
}

// ─── Time slots ───────────────────────────────────────────────────────

const slotSchema = z
  .object({
    id: optionalText(60),
    label: optionalText(60),
    startTime: hhmm,
    endTime: hhmm,
    type: z.enum(["PICKUP", "DELIVERY", "BOTH"]),
    days: z.array(z.coerce.number().int().min(0).max(6)).default([]),
    capacity: optionalNumber(1, 500),
    isActive: checkbox,
    sortOrder: requiredNumber(0, 1000, "Sort order"),
  })
  .refine((d) => d.endTime > d.startTime, { path: ["endTime"], message: "End time must be after start time" })
  .refine((d) => d.days.length > 0, { path: ["days"], message: "Choose at least one day" });

export async function saveSlotAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", slotSchema, fd, async (d, user) => {
    const data = {
      label: d.label ?? "",
      startTime: d.startTime,
      endTime: d.endTime,
      type: d.type,
      daysOfWeek: [...new Set(d.days)].sort(),
      capacity: d.capacity ?? null,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    };
    const s = d.id ? await prisma.timeSlot.update({ where: { id: d.id }, data }) : await prisma.timeSlot.create({ data });
    await audit(user.id, d.id ? "update" : "create", "TimeSlot", s.id, data);
    revalidatePath("/admin/slots");
    refreshSite();
    return "Time slot saved.";
  });
}

export async function deleteSlotAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", idOnly, fd, async (d, user) => {
    await prisma.timeSlot.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "TimeSlot", d.id);
    revalidatePath("/admin/slots");
    refreshSite();
    return "Time slot removed.";
  });
}

// ─── Promotions ───────────────────────────────────────────────────────

const promoSchema = z
  .object({
    id: optionalText(60),
    title: requiredText(120, "Title"),
    description: optionalText(500),
    code: z.preprocess(
      (v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase() : undefined),
      z.string().regex(/^[A-Z0-9_-]{3,30}$/, "3–30 letters, numbers, - or _").optional(),
    ),
    discountType: z.enum(["PERCENT", "FIXED"]),
    value: requiredNumber(0.01, 1000000, "Value"),
    minSubtotal: nullableMoney,
    startsAt: optionalYmd,
    endsAt: optionalYmd,
    isActive: checkbox,
    showOnWebsite: checkbox,
  })
  .refine((d) => d.discountType !== "PERCENT" || d.value <= 100, { path: ["value"], message: "Percent cannot exceed 100" })
  .refine((d) => !d.startsAt || !d.endsAt || d.endsAt >= d.startsAt, { path: ["endsAt"], message: "End date must be after start date" });

export async function savePromotionAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", promoSchema, fd, async (d, user) => {
    const data = {
      title: d.title,
      description: d.description ?? null,
      code: d.code ?? null,
      discountType: d.discountType,
      value: d.value,
      minSubtotal: d.minSubtotal,
      startsAt: d.startsAt ? manilaDateTime(d.startsAt, "00:00") : null,
      endsAt: d.endsAt ? new Date(manilaDateTime(d.endsAt, "23:59").getTime() + 59_999) : null,
      isActive: d.isActive,
      showOnWebsite: d.showOnWebsite,
    };
    try {
      const p = d.id ? await prisma.promotion.update({ where: { id: d.id }, data }) : await prisma.promotion.create({ data });
      await audit(user.id, d.id ? "update" : "create", "Promotion", p.id, { title: d.title });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ActionError("This promo code is already used.", { code: "Already used" });
      throw err;
    }
    revalidatePath("/admin/promotions");
    refreshSite();
    return "Promotion saved.";
  });
}

export async function deletePromotionAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", idOnly, fd, async (d, user) => {
    await prisma.promotion.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "Promotion", d.id);
    revalidatePath("/admin/promotions");
    refreshSite();
    return "Promotion removed.";
  });
}

// ─── Payment QR codes ─────────────────────────────────────────────────

const qrSchema = z.object({
  id: optionalText(60),
  method: z.enum(["GCASH", "MAYA", "BANK_TRANSFER", "CASH"]),
  label: requiredText(80, "Label"),
  accountName: optionalText(120),
  accountNumber: optionalText(60),
  instructions: optionalText(300),
  isActive: checkbox,
  sortOrder: requiredNumber(0, 1000, "Sort order"),
});

export async function saveQrAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", qrSchema, fd, async (d, user) => {
    const existing = d.id ? await prisma.paymentQrCode.findUnique({ where: { id: d.id } }) : null;
    let imageUrl = existing?.imageUrl ?? null;
    const uploaded = await imageFromForm(fd, "image", "qr");
    if (uploaded || fd.get("imageRemove") === "on") {
      await deleteUpload(imageUrl);
      imageUrl = uploaded ?? null;
    }
    if (!imageUrl && !d.accountNumber) throw new ActionError("Upload a QR code image or enter an account number.", { image: "Required" });
    const data = {
      method: d.method,
      label: d.label,
      accountName: d.accountName ?? null,
      accountNumber: d.accountNumber ?? null,
      instructions: d.instructions ?? null,
      imageUrl,
      isActive: d.isActive,
      sortOrder: d.sortOrder,
    };
    const q = existing ? await prisma.paymentQrCode.update({ where: { id: existing.id }, data }) : await prisma.paymentQrCode.create({ data });
    await audit(user.id, existing ? "update" : "create", "PaymentQrCode", q.id, { label: d.label });
    revalidatePath("/admin/payments");
    return "Payment option saved.";
  });
}

export async function deleteQrAction(_: ActionState, fd: FormData) {
  return adminAction("catalog:manage", idOnly, fd, async (d, user) => {
    const q = await prisma.paymentQrCode.delete({ where: { id: d.id } });
    await deleteUpload(q.imageUrl);
    await audit(user.id, "delete", "PaymentQrCode", d.id);
    revalidatePath("/admin/payments");
    return "Payment option removed.";
  });
}
