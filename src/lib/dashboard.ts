import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { toNumber } from "./money";
import { ACTIVE_STATUSES } from "./status";
import { addDays, manilaDateString, manilaStartOfDay, startOfMonth, startOfWeek, ymdToDbDate } from "./time";

/** Net revenue (payments − refunds) received in [from, to). */
async function revenueBetween(from: Date, to: Date): Promise<number> {
  const rows = await prisma.payment.groupBy({
    by: ["type"],
    where: { status: "SUCCEEDED", receivedAt: { gte: from, lt: to } },
    _sum: { amount: true },
  });
  let total = 0;
  for (const r of rows) total += (r.type === "REFUND" ? -1 : 1) * toNumber(r._sum.amount);
  return Math.round(total * 100) / 100;
}

export async function getDashboardStats(now = new Date()) {
  const today = manilaDateString(now);
  const todayStart = manilaStartOfDay(today);
  const tomorrowStart = manilaStartOfDay(addDays(today, 1));
  const weekStart = manilaStartOfDay(startOfWeek(today));
  const monthStart = manilaStartOfDay(startOfMonth(today));

  const [
    todaysBookings,
    pendingConfirmation,
    pendingPickups,
    activeOrders,
    pendingDeliveries,
    completedToday,
    completedTotal,
    dailyRevenue,
    weeklyRevenue,
    monthlyRevenue,
    outstanding,
  ] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: todayStart, lt: tomorrowStart } } }),
    prisma.order.count({ where: { status: "PENDING_CONFIRMATION" } }),
    prisma.order.count({
      where: { pickupRequired: true, pickupCompletedAt: null, status: { in: ["PENDING_CONFIRMATION", "CONFIRMED", "SCHEDULED_FOR_PICKUP"] } },
    }),
    prisma.order.count({ where: { status: { in: ACTIVE_STATUSES } } }),
    prisma.order.count({
      where: { deliveryRequired: true, deliveryCompletedAt: null, status: { in: ["READY_FOR_COLLECTION", "OUT_FOR_DELIVERY"] } },
    }),
    prisma.order.count({ where: { status: "COMPLETED", completedAt: { gte: todayStart, lt: tomorrowStart } } }),
    prisma.order.count({ where: { status: "COMPLETED" } }),
    revenueBetween(todayStart, tomorrowStart),
    revenueBetween(weekStart, tomorrowStart),
    revenueBetween(monthStart, tomorrowStart),
    prisma.order.aggregate({
      where: { status: { not: "CANCELLED" }, pricesFinal: true, paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID"] } },
      _sum: { total: true, amountPaid: true },
    }),
  ]);

  return {
    todaysBookings,
    pendingConfirmation,
    pendingPickups,
    activeOrders,
    pendingDeliveries,
    completedToday,
    completedTotal,
    dailyRevenue,
    weeklyRevenue,
    monthlyRevenue,
    outstandingBalance: Math.max(0, toNumber(outstanding._sum.total) - toNumber(outstanding._sum.amountPaid)),
  };
}

/** Daily net revenue for the last `days` days (Manila calendar days). */
export async function getDailyRevenueSeries(days = 14, now = new Date()) {
  const today = manilaDateString(now);
  const first = addDays(today, -(days - 1));
  const rows = await prisma.$queryRaw<{ day: Date; total: Prisma.Decimal | null }[]>`
    SELECT (date_trunc('day', "receivedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila'))::date AS day,
           SUM(CASE WHEN "type" = 'REFUND' THEN -"amount" ELSE "amount" END) AS total
    FROM "Payment"
    WHERE "status" = 'SUCCEEDED' AND "receivedAt" >= ${manilaStartOfDay(first)}
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((r) => [r.day.toISOString().slice(0, 10), toNumber(r.total)]));
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(first, i);
    return { key: d, value: map.get(d) ?? 0 };
  });
}

/** Monthly net revenue for the last `months` months. */
export async function getMonthlyRevenueSeries(months = 6, now = new Date()) {
  const today = manilaDateString(now);
  const [y, m] = today.split("-").map(Number);
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  const rows = await prisma.$queryRaw<{ month: string; total: Prisma.Decimal | null }[]>`
    SELECT to_char(date_trunc('month', "receivedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila'), 'YYYY-MM') AS month,
           SUM(CASE WHEN "type" = 'REFUND' THEN -"amount" ELSE "amount" END) AS total
    FROM "Payment"
    WHERE "status" = 'SUCCEEDED' AND "receivedAt" >= ${manilaStartOfDay(keys[0] + "-01")}
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((r) => [r.month, toNumber(r.total)]));
  return keys.map((k) => ({ key: k, value: map.get(k) ?? 0 }));
}

/** Pickups and deliveries scheduled for a Manila calendar date. */
export async function getScheduleForDate(ymd: string) {
  const start = manilaStartOfDay(ymd);
  const end = manilaStartOfDay(addDays(ymd, 1));
  const select = {
    id: true,
    reference: true,
    customerName: true,
    mobile: true,
    addressLine: true,
    barangay: true,
    landmark: true,
    status: true,
    pickupSlot: true,
    preferredPickupSlot: true,
    scheduledPickupAt: true,
    pickupCompletedAt: true,
    deliverySlot: true,
    scheduledDeliveryAt: true,
    deliveryCompletedAt: true,
    specialInstructions: true,
    total: true,
    amountPaid: true,
    pricesFinal: true,
  } satisfies Prisma.OrderSelect;

  const [pickups, deliveries] = await Promise.all([
    prisma.order.findMany({
      where: {
        pickupRequired: true,
        status: { not: "CANCELLED" },
        OR: [
          { scheduledPickupAt: { gte: start, lt: end } },
          { scheduledPickupAt: null, preferredPickupDate: ymdToDbDate(ymd) },
        ],
      },
      select,
      orderBy: [{ scheduledPickupAt: "asc" }, { createdAt: "asc" }],
    }),
    prisma.order.findMany({
      where: { deliveryRequired: true, status: { not: "CANCELLED" }, scheduledDeliveryAt: { gte: start, lt: end } },
      select,
      orderBy: { scheduledDeliveryAt: "asc" },
    }),
  ]);
  return { pickups, deliveries };
}
