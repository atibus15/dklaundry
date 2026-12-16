import type { NotificationEvent, OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

export const ORDER_STATUSES: OrderStatus[] = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "SCHEDULED_FOR_PICKUP",
  "PICKED_UP",
  "WASHING",
  "DRYING",
  "FOLDING_IRONING",
  "READY_FOR_COLLECTION",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "Pending Confirmation",
  CONFIRMED: "Confirmed",
  SCHEDULED_FOR_PICKUP: "Scheduled for Pickup",
  PICKED_UP: "Picked Up",
  WASHING: "Washing",
  DRYING: "Drying",
  FOLDING_IRONING: "Folding / Ironing",
  READY_FOR_COLLECTION: "Ready for Collection",
  OUT_FOR_DELIVERY: "Out for Delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "We received your booking and will confirm it shortly.",
  CONFIRMED: "Your booking is confirmed.",
  SCHEDULED_FOR_PICKUP: "Your pickup has been scheduled.",
  PICKED_UP: "We have collected your laundry.",
  WASHING: "Your laundry is being washed.",
  DRYING: "Your laundry is drying.",
  FOLDING_IRONING: "Your laundry is being folded or ironed.",
  READY_FOR_COLLECTION: "Your laundry is clean and ready.",
  OUT_FOR_DELIVERY: "Your laundry is on its way to you.",
  COMPLETED: "Order completed. Thank you!",
  CANCELLED: "This order was cancelled.",
};

/** Tailwind classes for status badges. */
export const STATUS_TONES: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "bg-amber-50 text-amber-800 ring-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-800 ring-sky-200",
  SCHEDULED_FOR_PICKUP: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  PICKED_UP: "bg-violet-50 text-violet-800 ring-violet-200",
  WASHING: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  DRYING: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  FOLDING_IRONING: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  READY_FOR_COLLECTION: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  OUT_FOR_DELIVERY: "bg-blue-50 text-blue-800 ring-blue-200",
  COMPLETED: "bg-green-50 text-green-800 ring-green-200",
  CANCELLED: "bg-rose-50 text-rose-800 ring-rose-200",
};

export const ACTIVE_STATUSES: OrderStatus[] = ["PICKED_UP", "WASHING", "DRYING", "FOLDING_IRONING", "READY_FOR_COLLECTION"];
export const OPEN_STATUSES: OrderStatus[] = ORDER_STATUSES.filter((s) => s !== "COMPLETED" && s !== "CANCELLED");

export function isClosed(status: OrderStatus): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}

/**
 * The steps shown in the customer timeline. Pickup steps are only shown when
 * pickup was requested, and "Out for Delivery" only when delivery was.
 */
export function timelineSteps(opts: { pickupRequired: boolean; deliveryRequired: boolean }): OrderStatus[] {
  return ORDER_STATUSES.filter((s) => {
    if (s === "CANCELLED") return false;
    if (!opts.pickupRequired && (s === "SCHEDULED_FOR_PICKUP" || s === "PICKED_UP")) return false;
    if (!opts.deliveryRequired && s === "OUT_FOR_DELIVERY") return false;
    return true;
  });
}

export type TimelineStepState = "done" | "current" | "upcoming";

export function timelineState(
  status: OrderStatus,
  opts: { pickupRequired: boolean; deliveryRequired: boolean },
): { status: OrderStatus; state: TimelineStepState }[] {
  const steps = timelineSteps(opts);
  // If the status is not part of this order's steps (e.g. staff skipped ahead),
  // position it by its global order.
  const globalIndex = ORDER_STATUSES.indexOf(status);
  let currentIndex = steps.indexOf(status);
  if (currentIndex === -1) {
    currentIndex = steps.findIndex((s) => ORDER_STATUSES.indexOf(s) > globalIndex) - 1;
    if (currentIndex < 0) currentIndex = 0;
  }
  return steps.map((s, i) => ({
    status: s,
    state: status === "COMPLETED" || i < currentIndex ? "done" : i === currentIndex ? "current" : "upcoming",
  }));
}

/** The suggested next status for the quick-advance button. */
export function nextStatus(
  status: OrderStatus,
  opts: { pickupRequired: boolean; deliveryRequired: boolean },
): OrderStatus | null {
  if (isClosed(status)) return null;
  const steps = timelineSteps(opts);
  const idx = steps.indexOf(status);
  if (idx === -1) {
    const globalIndex = ORDER_STATUSES.indexOf(status);
    return steps.find((s) => ORDER_STATUSES.indexOf(s) > globalIndex) ?? null;
  }
  return steps[idx + 1] ?? null;
}

/** Which notification (if any) is sent when an order enters a status. */
export const STATUS_NOTIFICATION: Partial<Record<OrderStatus, NotificationEvent>> = {
  SCHEDULED_FOR_PICKUP: "PICKUP_CONFIRMATION",
  READY_FOR_COLLECTION: "LAUNDRY_READY",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  COMPLETED: "ORDER_COMPLETED",
};

export const NOTIFICATION_EVENT_LABELS: Record<NotificationEvent, string> = {
  BOOKING_CONFIRMATION: "Booking confirmation",
  PICKUP_CONFIRMATION: "Pickup confirmation",
  LAUNDRY_READY: "Laundry ready",
  OUT_FOR_DELIVERY: "Out for delivery",
  ORDER_COMPLETED: "Order completed",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  GCASH: "GCash",
  MAYA: "Maya",
  BANK_TRANSFER: "Bank Transfer",
};

export const PAYMENT_METHODS: PaymentMethod[] = ["CASH", "GCASH", "MAYA", "BANK_TRANSFER"];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially Paid",
  PAID: "Paid",
  REFUNDED: "Refunded",
};

export const PAYMENT_STATUS_TONES: Record<PaymentStatus, string> = {
  UNPAID: "bg-rose-50 text-rose-800 ring-rose-200",
  PARTIALLY_PAID: "bg-amber-50 text-amber-800 ring-amber-200",
  PAID: "bg-green-50 text-green-800 ring-green-200",
  REFUNDED: "bg-slate-100 text-slate-700 ring-slate-200",
};
