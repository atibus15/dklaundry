import { AuthError, requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { toNumber } from "@/lib/money";
import { buildOrderWhere } from "@/lib/order-filters";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/status";
import { dbDateToYmd, formatDateTime, manilaDateString } from "@/lib/time";

export const dynamic = "force-dynamic";

/** CSV export of orders using the same filters as the orders list. */
export async function GET(req: Request) {
  let user;
  try {
    user = await requireUser("orders:manage");
  } catch (err) {
    if (err instanceof AuthError) return new Response("Unauthorized", { status: 401 });
    throw err;
  }
  if (!rateLimit(`export:${user.id}`, LIMITS.export.limit, LIMITS.export.windowMs).allowed) {
    return new Response("Too many exports, slow down.", { status: 429 });
  }
  try {
    const url = new URL(req.url);
    const params = Object.fromEntries(url.searchParams.entries());
    const orders = await prisma.order.findMany({
      where: buildOrderWhere(params),
      orderBy: { createdAt: "desc" },
      take: 10_000,
      include: { items: true },
    });
    const headers = [
      "Reference", "Created", "Source", "Status", "Customer", "Mobile", "Email", "Address", "Barangay", "Landmark",
      "Pickup", "Delivery", "Preferred date", "Preferred time", "Services", "Est. weight (kg)", "Actual weight (kg)",
      "Subtotal", "Pickup fee", "Delivery fee", "Promo discount", "Manual discount", "Adjustment", "Total",
      "Prices final", "Paid", "Balance", "Payment status", "Preferred payment", "Completed",
    ];
    const rows = orders.map((o) => [
      o.reference,
      formatDateTime(o.createdAt),
      o.source === "WALK_IN" ? "Walk-in" : "Online",
      STATUS_LABELS[o.status],
      o.customerName,
      o.mobile,
      o.email,
      o.addressLine,
      o.barangay,
      o.landmark,
      o.pickupRequired ? "Yes" : "No",
      o.deliveryRequired ? "Yes" : "No",
      o.preferredPickupDate ? dbDateToYmd(o.preferredPickupDate) : "",
      o.preferredPickupSlot,
      o.items.map((i) => i.serviceName).join("; "),
      o.estimatedWeightKg ? toNumber(o.estimatedWeightKg) : "",
      o.actualWeightKg ? toNumber(o.actualWeightKg) : "",
      toNumber(o.subtotal).toFixed(2),
      toNumber(o.pickupFee).toFixed(2),
      toNumber(o.deliveryFee).toFixed(2),
      toNumber(o.promoDiscount).toFixed(2),
      toNumber(o.manualDiscount).toFixed(2),
      toNumber(o.adjustmentAmount).toFixed(2),
      toNumber(o.total).toFixed(2),
      o.pricesFinal ? "Yes" : "No",
      toNumber(o.amountPaid).toFixed(2),
      Math.max(0, toNumber(o.total) - toNumber(o.amountPaid)).toFixed(2),
      PAYMENT_STATUS_LABELS[o.paymentStatus],
      o.preferredPaymentMethod ? PAYMENT_METHOD_LABELS[o.preferredPaymentMethod] : "",
      o.completedAt ? formatDateTime(o.completedAt) : "",
    ]);
    await audit(user.id, "export", "Order", null, { count: orders.length, filters: params });
    return new Response(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="doublek-orders-${manilaDateString()}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logger.error("CSV export failed", { err });
    return new Response("Export failed", { status: 500 });
  }
}
