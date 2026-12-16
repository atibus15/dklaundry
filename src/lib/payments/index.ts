import type { PaymentMethod, PaymentType, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { fromCents, toCents } from "../money";
import { derivePaymentStatus } from "../pricing";

type Tx = Prisma.TransactionClient;

/** Recompute amountPaid and paymentStatus from the payment ledger. */
export async function refreshPaymentStatus(orderId: string, tx: Tx = prisma) {
  const [order, payments] = await Promise.all([
    tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { total: true } }),
    tx.payment.findMany({ where: { orderId, status: "SUCCEEDED" }, select: { type: true, amount: true } }),
  ]);
  let paidCents = 0;
  let hasRefund = false;
  for (const p of payments) {
    if (p.type === "REFUND") {
      paidCents -= toCents(p.amount);
      hasRefund = true;
    } else paidCents += toCents(p.amount);
  }
  const paid = fromCents(paidCents);
  const status = derivePaymentStatus(fromCents(toCents(order.total)), paid, hasRefund);
  return tx.order.update({
    where: { id: orderId },
    data: { amountPaid: Math.max(0, paid), paymentStatus: status },
  });
}

export interface RecordPaymentInput {
  type: PaymentType;
  method: PaymentMethod;
  amount: number;
  referenceNo?: string;
  notes?: string;
  receivedAt?: Date;
}

export class PaymentError extends Error {}

/** Record a manual payment or refund received by staff. */
export async function recordPayment(orderId: string, input: RecordPaymentInput, userId: string | null) {
  if (!(input.amount > 0)) throw new PaymentError("Amount must be greater than zero.");
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { amountPaid: true } });
    if (input.type === "REFUND" && toCents(input.amount) > toCents(order.amountPaid)) {
      throw new PaymentError("Refund cannot exceed the amount paid.");
    }
    const payment = await tx.payment.create({
      data: {
        orderId,
        type: input.type,
        method: input.method,
        amount: input.amount,
        provider: "MANUAL",
        status: "SUCCEEDED",
        referenceNo: input.referenceNo,
        notes: input.notes,
        receivedAt: input.receivedAt ?? new Date(),
        recordedById: userId,
      },
    });
    await refreshPaymentStatus(orderId, tx);
    return payment;
  });
}

export async function deletePayment(paymentId: string) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.payment.delete({ where: { id: paymentId } });
    await refreshPaymentStatus(p.orderId, tx);
    return p;
  });
}
