import type { OrderSource, OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { normalizePhMobile } from "./phone";
import { ACTIVE_STATUSES, ORDER_STATUSES } from "./status";
import { addDays, isValidYmd, manilaStartOfDay } from "./time";

export interface OrderFilterParams {
  q?: string;
  status?: string;
  source?: string;
  payment?: string;
  view?: string;
  from?: string;
  to?: string;
  page?: string;
}

/** Translate list/export query parameters into a Prisma where clause. */
export function buildOrderWhere(p: OrderFilterParams): Prisma.OrderWhereInput {
  const and: Prisma.OrderWhereInput[] = [];
  const q = p.q?.trim().slice(0, 100);
  if (q) {
    const mobile = normalizePhMobile(q);
    and.push({
      OR: [
        { reference: { contains: q.toUpperCase() } },
        { customerName: { contains: q, mode: "insensitive" } },
        { mobile: { contains: mobile ?? (q.replace(/\D/g, "") || q) } },
        { barangay: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (p.status && ORDER_STATUSES.includes(p.status as OrderStatus)) and.push({ status: p.status as OrderStatus });
  if (p.source === "ONLINE" || p.source === "WALK_IN") and.push({ source: p.source as OrderSource });
  if (p.payment && ["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(p.payment)) and.push({ paymentStatus: p.payment as PaymentStatus });
  if (p.view === "pickups") {
    and.push({ pickupRequired: true, pickupCompletedAt: null, status: { in: ["PENDING_CONFIRMATION", "CONFIRMED", "SCHEDULED_FOR_PICKUP"] } });
  } else if (p.view === "active") {
    and.push({ status: { in: ACTIVE_STATUSES } });
  } else if (p.view === "deliveries") {
    and.push({ deliveryRequired: true, deliveryCompletedAt: null, status: { in: ["READY_FOR_COLLECTION", "OUT_FOR_DELIVERY"] } });
  } else if (p.view === "open") {
    and.push({ status: { notIn: ["COMPLETED", "CANCELLED"] } });
  }
  if (p.from && isValidYmd(p.from)) and.push({ createdAt: { gte: manilaStartOfDay(p.from) } });
  if (p.to && isValidYmd(p.to)) and.push({ createdAt: { lt: manilaStartOfDay(addDays(p.to, 1)) } });
  return and.length ? { AND: and } : {};
}

export function filterQueryString(p: OrderFilterParams, overrides: Partial<OrderFilterParams> = {}): string {
  const merged = { ...p, ...overrides };
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `?${s}` : "";
}
