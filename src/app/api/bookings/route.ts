import { NextResponse, after } from "next/server";
import { guardJson, jsonError, serverError } from "@/lib/api";
import { logger } from "@/lib/logger";
import { formatPeso } from "@/lib/money";
import { sendAdminAlert, sendOrderNotification } from "@/lib/notifications";
import { BookingError, createBooking } from "@/lib/orders";
import { LIMITS } from "@/lib/rate-limit";
import { confirmationToken } from "@/lib/tokens";
import { bookingSchema } from "@/lib/validation/booking";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const guard = await guardJson(req, { bucket: "booking", ...LIMITS.booking, schema: bookingSchema });
  if (!guard.ok) return guard.response;
  const input = guard.data;
  if (input.website) return jsonError(400, "Invalid submission.");

  try {
    const { order } = await createBooking(input);
    logger.info("Booking created", { reference: order.reference, ip: guard.ip });

    after(async () => {
      await sendOrderNotification(order.id, "BOOKING_CONFIRMATION");
      await sendAdminAlert(
        `New booking ${order.reference}`,
        `New online booking ${order.reference}\n\nCustomer: ${order.customerName} (${order.mobile})\nBarangay: ${order.barangay ?? "—"}\nPreferred: ${input.preferredDate} ${order.preferredPickupSlot ?? ""}\nEstimate: ${formatPeso(order.total)}\n\nOpen: ${env.siteUrl}/admin/orders/${order.id}`,
      );
    });

    return NextResponse.json(
      { ok: true, reference: order.reference, token: confirmationToken(order.reference) },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof BookingError) return jsonError(422, err.message, err.fieldErrors);
    return serverError(err, "Booking creation failed");
  }
}
