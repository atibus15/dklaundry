import { NextResponse } from "next/server";
import { guardJson, jsonError, serverError } from "@/lib/api";
import { toNumber } from "@/lib/money";
import { findOrderForTracking } from "@/lib/orders";
import { LIMITS } from "@/lib/rate-limit";
import { trackSchema } from "@/lib/validation/booking";
import { dbDateToYmd } from "@/lib/time";

export async function POST(req: Request) {
  const guard = await guardJson(req, { bucket: "track", ...LIMITS.track, schema: trackSchema });
  if (!guard.ok) return guard.response;

  try {
    const order = await findOrderForTracking(guard.data.reference, guard.data.mobile);
    if (!order) {
      return jsonError(404, "We couldn't find an order with that reference number and mobile number. Please check and try again.");
    }
    // Only non-sensitive, order-level details are returned (no address).
    return NextResponse.json(
      {
        ok: true,
        order: {
          reference: order.reference,
          customerFirstName: order.customerName.split(" ")[0],
          status: order.status,
          pickupRequired: order.pickupRequired,
          deliveryRequired: order.deliveryRequired,
          preferredPickupDate: order.preferredPickupDate ? dbDateToYmd(order.preferredPickupDate) : null,
          preferredPickupSlot: order.preferredPickupSlot,
          scheduledPickupAt: order.scheduledPickupAt,
          pickupSlot: order.pickupSlot,
          scheduledDeliveryAt: order.scheduledDeliveryAt,
          deliverySlot: order.deliverySlot,
          items: order.items.map((i) => ({ name: i.serviceName })),
          weightKg: order.actualWeightKg ? toNumber(order.actualWeightKg) : null,
          pricesFinal: order.pricesFinal,
          total: toNumber(order.total),
          amountPaid: toNumber(order.amountPaid),
          paymentStatus: order.paymentStatus,
          history: order.statusHistory,
          createdAt: order.createdAt,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return serverError(err, "Tracking lookup failed");
  }
}
