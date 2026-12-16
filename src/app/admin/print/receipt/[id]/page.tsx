import Image from "next/image";
import { notFound } from "next/navigation";
import { DEFAULT_LOGO_URL } from "@/components/site/logo";
import { PrintButton } from "@/components/ui/print-button";
import { prisma } from "@/lib/db";
import { formatKg, formatPeso, fromCents, toCents, toNumber } from "@/lib/money";
import { loadsForWeight } from "@/lib/pricing";
import { formatPhMobile } from "@/lib/phone";
import { formatAddress, getAllSettings } from "@/lib/settings";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/status";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { items: true, payments: { orderBy: { receivedAt: "asc" } }, promotion: true } }),
    getAllSettings(),
  ]);
  if (!order) notFound();
  const b = settings.business;
  const balance = fromCents(Math.max(0, toCents(order.total) - toCents(order.amountPaid)));

  return (
    <div className="mx-auto max-w-md">
      <div className="no-print mb-4 flex justify-end gap-2">
        <PrintButton label="Print receipt" className="btn btn-navy" />
      </div>
      <article className="bg-white p-6 font-mono text-[13px] text-slate-900 shadow print:shadow-none">
        <header className="text-center">
          <Image src={b.logoUrl || DEFAULT_LOGO_URL} alt={b.name} width={90} height={90} className="mx-auto" />
          <h1 className="mt-2 font-sans text-lg font-bold text-slate-900">{b.name}</h1>
          <p>{formatAddress(b)}</p>
          <p>{formatPhMobile(b.mobile)}</p>
        </header>
        <hr className="my-3 border-dashed border-slate-400" />
        <div className="space-y-0.5">
          <p className="flex justify-between"><span>Ref:</span><strong>{order.reference}</strong></p>
          <p className="flex justify-between"><span>Date:</span><span>{formatDateTime(order.createdAt)}</span></p>
          <p className="flex justify-between"><span>Customer:</span><span>{order.customerName}</span></p>
          <p className="flex justify-between"><span>Mobile:</span><span>{formatPhMobile(order.mobile)}</span></p>
          {order.actualWeightKg && <p className="flex justify-between"><span>Weight:</span><span>{formatKg(order.actualWeightKg)}</span></p>}
          <p className="flex justify-between"><span>Status:</span><span>{STATUS_LABELS[order.status]}</span></p>
        </div>
        <hr className="my-3 border-dashed border-slate-400" />
        <table className="w-full">
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id} className="align-top">
                <td className="py-0.5">
                  {i.serviceName}
                  <span className="block text-[11px] text-slate-500">
                    {i.pricingType === "PER_LOAD"
                      ? `${toNumber(i.quantity)} kg = ${loadsForWeight(toNumber(i.quantity), toNumber(i.kgPerLoad))} load(s)`
                      : `${toNumber(i.quantity)} ${i.pricingType === "PER_KG" ? "kg" : "x"}`}{" "}
                    {i.unitPrice !== null ? `@ ${formatPeso(i.unitPrice)}` : ""}
                  </span>
                </td>
                <td className="py-0.5 text-right">{formatPeso(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <hr className="my-3 border-dashed border-slate-400" />
        <div className="space-y-0.5">
          <p className="flex justify-between"><span>Subtotal</span><span>{formatPeso(order.subtotal)}</span></p>
          {toNumber(order.pickupFee) > 0 && <p className="flex justify-between"><span>Pickup fee</span><span>{formatPeso(order.pickupFee)}</span></p>}
          {toNumber(order.deliveryFee) > 0 && <p className="flex justify-between"><span>Delivery fee</span><span>{formatPeso(order.deliveryFee)}</span></p>}
          {toNumber(order.promoDiscount) > 0 && <p className="flex justify-between"><span>{order.promotion?.title ?? "Promo"}</span><span>-{formatPeso(order.promoDiscount)}</span></p>}
          {toNumber(order.manualDiscount) > 0 && <p className="flex justify-between"><span>Discount{order.discountNote ? ` (${order.discountNote})` : ""}</span><span>-{formatPeso(order.manualDiscount)}</span></p>}
          {toNumber(order.adjustmentAmount) !== 0 && <p className="flex justify-between"><span>Adjustment{order.adjustmentNote ? ` (${order.adjustmentNote})` : ""}</span><span>{formatPeso(order.adjustmentAmount)}</span></p>}
          <p className="flex justify-between pt-1 text-base font-bold"><span>TOTAL</span><span>{formatPeso(order.total)}</span></p>
          {!order.pricesFinal && <p className="text-center text-[11px] text-slate-500">(Estimate: subject to final weighing)</p>}
        </div>
        {order.payments.length > 0 && (
          <>
            <hr className="my-3 border-dashed border-slate-400" />
            {order.payments.map((p) => (
              <p key={p.id} className="flex justify-between">
                <span>{p.type === "REFUND" ? "Refund" : "Paid"} · {PAYMENT_METHOD_LABELS[p.method]}</span>
                <span>{p.type === "REFUND" ? "-" : ""}{formatPeso(p.amount)}</span>
              </p>
            ))}
          </>
        )}
        <p className="mt-1 flex justify-between font-bold"><span>Balance</span><span>{formatPeso(balance)}</span></p>
        <p className="flex justify-between"><span>Payment status</span><span>{PAYMENT_STATUS_LABELS[order.paymentStatus]}</span></p>
        <hr className="my-3 border-dashed border-slate-400" />
        <p className="text-center">Thank you! {b.tagline}</p>
        <p className="mt-1 text-center text-[11px]">Track your order online with your reference number.</p>
      </article>
    </div>
  );
}
