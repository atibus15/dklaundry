import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MapPin, Phone, Search } from "lucide-react";
import { PrintButton } from "@/components/ui/print-button";
import { prisma } from "@/lib/db";
import { telHref } from "@/lib/links";
import { formatKg, formatPeso, toNumber } from "@/lib/money";
import { formatPhMobile } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { getSiteData } from "@/lib/site";
import { PAYMENT_METHOD_LABELS, STATUS_LABELS } from "@/lib/status";
import { formatDate } from "@/lib/time";
import { verifyConfirmationToken } from "@/lib/tokens";
import { DELIVERY_OPTION_LABELS } from "@/lib/validation/booking";

export async function generateMetadata() {
  return pageMetadata({ title: "Booking Confirmed", path: "/book/confirmation", noIndex: true });
}

function deliveryLabel(pickup: boolean, delivery: boolean) {
  if (pickup && delivery) return DELIVERY_OPTION_LABELS.PICKUP_AND_DELIVERY.title;
  if (pickup) return DELIVERY_OPTION_LABELS.PICKUP_ONLY.title;
  if (delivery) return DELIVERY_OPTION_LABELS.DELIVERY_ONLY.title;
  return DELIVERY_OPTION_LABELS.NONE.title;
}

export default async function ConfirmationPage({ searchParams }: { searchParams: Promise<{ ref?: string; t?: string }> }) {
  const { ref, t } = await searchParams;
  if (!ref || !verifyConfirmationToken(ref, t)) notFound();
  const [order, { settings }] = await Promise.all([
    prisma.order.findUnique({ where: { reference: ref }, include: { items: true } }),
    getSiteData(),
  ]);
  if (!order) notFound();
  const method = order.preferredPaymentMethod;
  const qrCodes =
    method && method !== "CASH"
      ? await prisma.paymentQrCode.findMany({ where: { isActive: true, method }, orderBy: { sortOrder: "asc" } })
      : [];
  const b = settings.business;

  const rows: [string, React.ReactNode][] = [
    ["Name", order.customerName],
    ["Mobile", formatPhMobile(order.mobile)],
    ...(order.email ? ([["Email", order.email]] as [string, string][]) : []),
    ["Service type", deliveryLabel(order.pickupRequired, order.deliveryRequired)],
    ...(order.addressLine
      ? ([["Address", [order.addressLine, order.barangay, b.municipality].filter(Boolean).join(", ")]] as [string, string][])
      : []),
    ...(order.landmark ? ([["Landmark", order.landmark]] as [string, string][]) : []),
    [order.pickupRequired ? "Preferred pickup" : "Preferred drop-off", `${formatDate(order.preferredPickupDate)} · ${order.preferredPickupSlot ?? ""}`],
    ["Services", order.items.map((i) => i.serviceName).join(", ")],
    ...(order.estimatedWeightKg ? ([["Estimated weight", formatKg(order.estimatedWeightKg)]] as [string, string][]) : []),
    ["Payment method", method ? PAYMENT_METHOD_LABELS[method] : "—"],
    ...(order.specialInstructions ? ([["Instructions", order.specialInstructions]] as [string, string][]) : []),
    ["Status", STATUS_LABELS[order.status]],
  ];

  return (
    <section className="bg-gradient-to-b from-brand-50 to-white py-12 sm:py-20">
      <div className="container-page max-w-3xl">
        <div className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="size-9" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-3xl font-extrabold sm:text-4xl">Booking received!</h1>
          <p className="mt-3 text-slate-600">Thank you, {order.customerName.split(" ")[0]}. We will contact you shortly to confirm your booking.</p>
        </div>

        <div className="card mt-8 overflow-hidden">
          <div className="flex flex-col items-center gap-1 bg-navy-700 px-6 py-6 text-center text-white">
            <span className="text-xs font-semibold tracking-[0.2em] text-brand-200 uppercase">Booking reference</span>
            <span className="font-mono text-3xl font-bold tracking-wider text-white sm:text-4xl">{order.reference}</span>
            <span className="text-xs text-brand-100">Save this number to track your order.</span>
          </div>
          <dl className="divide-y divide-slate-100 px-6 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] gap-4 py-3 sm:grid-cols-[180px_1fr]">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-medium break-words text-navy-700">{v}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[130px_1fr] gap-4 py-4 sm:grid-cols-[180px_1fr]">
              <dt className="text-slate-500">Estimated total</dt>
              <dd>
                <span className="font-display text-xl font-bold text-navy-700">{toNumber(order.total) > 0 ? formatPeso(order.total) : "To be confirmed"}</span>
                <span className="block text-xs text-slate-500">{settings.pricing.pricingNote}</span>
              </dd>
            </div>
          </dl>
        </div>

        {qrCodes.length > 0 && (
          <div className="card mt-6 p-6">
            <h2 className="text-lg font-semibold">Paying with {method ? PAYMENT_METHOD_LABELS[method] : ""}</h2>
            <p className="mt-1 text-sm text-slate-600">
              Please wait for us to confirm your final amount before sending payment. Include your reference <strong>{order.reference}</strong> in the payment note.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {qrCodes.map((q) => (
                <div key={q.id} className="rounded-2xl border border-slate-200 p-4 text-center">
                  {q.imageUrl && (
                    <Image src={q.imageUrl} alt={`${q.label} QR code`} width={220} height={220} className="mx-auto h-auto w-48 rounded-lg" />
                  )}
                  <p className="mt-3 font-semibold text-navy-700">{q.label}</p>
                  {q.accountName && <p className="text-sm text-slate-600">{q.accountName}</p>}
                  {q.accountNumber && <p className="font-mono text-sm text-slate-600">{q.accountNumber}</p>}
                  {q.instructions && <p className="mt-2 text-xs text-slate-500">{q.instructions}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="no-print mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href={`/track?ref=${encodeURIComponent(order.reference)}`} className="btn btn-primary btn-lg">
            <Search className="size-4" aria-hidden="true" /> Track this order
          </Link>
          <PrintButton label="Print / save" className="btn btn-outline btn-lg" />
          <a href={telHref(b.mobile)} className="btn btn-ghost btn-lg">
            <Phone className="size-4" aria-hidden="true" /> {formatPhMobile(b.mobile)}
          </a>
        </div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <MapPin className="size-3.5" aria-hidden="true" /> {b.name}, {b.street}, {b.barangay}, {b.municipality}, {b.province}
        </p>
      </div>
    </section>
  );
}
