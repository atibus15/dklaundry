import clsx from "clsx";
import type { OrderStatus, PaymentStatus } from "@prisma/client";
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/status";

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return <span className={clsx("badge", STATUS_TONES[status], className)}>{STATUS_LABELS[status]}</span>;
}

export function PaymentBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return <span className={clsx("badge", PAYMENT_STATUS_TONES[status], className)}>{PAYMENT_STATUS_LABELS[status]}</span>;
}
