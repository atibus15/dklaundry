import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/ui/print-button";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { formatKg } from "@/lib/money";
import { formatPhMobile } from "@/lib/phone";
import { formatDate } from "@/lib/time";

export const metadata = { title: "Order tag" };

/** Laundry bag tag: large reference, QR code (tracking link), customer and handling info. */
export default async function TagPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ copies?: string }> }) {
  const { id } = await params;
  const { copies } = await searchParams;
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) notFound();
  const n = Math.min(Math.max(Number(copies) || 1, 1), 10);
  const qr = await QRCode.toString(`${env.siteUrl}/track?ref=${order.reference}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" });

  const tag = (i: number) => (
    <article key={i} className="mb-4 flex break-inside-avoid gap-4 border-2 border-dashed border-slate-400 bg-white p-4 text-slate-900 print:mb-2" style={{ width: "100mm" }}>
      <div className="flex-1">
        <p className="text-[10px] font-semibold tracking-widest uppercase">DoubleK Laundry</p>
        <p className="font-mono text-2xl leading-tight font-black">{order.reference}</p>
        <p className="mt-1 text-base font-bold">{order.customerName}</p>
        <p className="text-sm">{formatPhMobile(order.mobile)}</p>
        {order.barangay && <p className="text-sm">{order.barangay}</p>}
        <p className="mt-2 text-xs">{order.items.map((it) => it.serviceName).join(" + ")}</p>
        <p className="text-xs">Weight: {formatKg(order.actualWeightKg ?? order.estimatedWeightKg)}</p>
        <p className="text-xs">In: {formatDate(order.createdAt)} · {order.deliveryRequired ? "DELIVER" : "CLAIM AT SHOP"}</p>
        {order.specialInstructions && <p className="mt-1 text-xs font-semibold">⚠ {order.specialInstructions.slice(0, 120)}</p>}
        {n > 1 && <p className="mt-1 text-[10px]">Bag {i + 1} of {n}</p>}
      </div>
      <div className="size-24 shrink-0" dangerouslySetInnerHTML={{ __html: qr }} />
    </article>
  );

  return (
    <div className="mx-auto w-fit">
      <form className="no-print mb-4 flex items-center justify-end gap-2" method="get">
        <label className="text-sm">Bags <input name="copies" type="number" min={1} max={10} defaultValue={n} className="input inline-block w-20" /></label>
        <button type="submit" className="btn btn-outline">Update</button>
        <PrintButton label="Print tags" className="btn btn-navy" />
      </form>
      {Array.from({ length: n }, (_, i) => tag(i))}
    </div>
  );
}
