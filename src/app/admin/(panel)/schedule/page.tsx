import Link from "next/link";
import { CheckCircle2, ChevronLeft, ChevronRight, MapPin, Phone } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { PrintButton } from "@/components/ui/print-button";
import { StatusBadge } from "@/components/ui/badges";
import { requirePageUser } from "@/lib/auth";
import { getScheduleForDate } from "@/lib/dashboard";
import { telHref } from "@/lib/links";
import { formatPeso, fromCents, toCents } from "@/lib/money";
import { formatPhMobile } from "@/lib/phone";
import { addDays, formatDateLong, formatDateTime, formatTime, isValidYmd, manilaDateString } from "@/lib/time";
import { markLogisticsDoneAction } from "../orders/actions";

export const metadata = { title: "Pickup & delivery schedule" };

type Row = Awaited<ReturnType<typeof getScheduleForDate>>["pickups"][number];

function ScheduleList({ rows, kind }: { rows: Row[]; kind: "pickup" | "delivery" }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">No {kind === "pickup" ? "pickups" : "deliveries"} for this day.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((o) => {
        const done = kind === "pickup" ? o.pickupCompletedAt : o.deliveryCompletedAt;
        const when = kind === "pickup" ? o.pickupSlot || (o.scheduledPickupAt ? formatTime(o.scheduledPickupAt) : `${o.preferredPickupSlot ?? ""} (requested)`) : o.deliverySlot || formatTime(o.scheduledDeliveryAt);
        const due = o.pricesFinal ? fromCents(Math.max(0, toCents(o.total) - toCents(o.amountPaid))) : null;
        return (
          <li key={o.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{when}</span>
                <Link href={`/admin/orders/${o.id}`} className="font-mono text-sm font-semibold text-navy-700 hover:underline">{o.reference}</Link>
                <StatusBadge status={o.status} />
              </p>
              <p className="mt-1 font-medium text-slate-800">{o.customerName}</p>
              <p className="flex items-center gap-1.5 text-sm text-slate-600"><Phone className="size-3.5" aria-hidden="true" /><a href={telHref(o.mobile)} className="hover:underline">{formatPhMobile(o.mobile)}</a></p>
              <p className="flex items-start gap-1.5 text-sm text-slate-600"><MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{o.addressLine}, {o.barangay}{o.landmark ? ` (near ${o.landmark})` : ""}</p>
              {o.specialInstructions && <p className="mt-1 text-xs text-amber-700">Note: {o.specialInstructions}</p>}
              {kind === "delivery" && due !== null && due > 0 && <p className="mt-1 text-sm font-semibold text-rose-700">Collect: {formatPeso(due)}</p>}
            </div>
            <div className="no-print shrink-0">
              {done ? (
                <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600"><CheckCircle2 className="size-4" aria-hidden="true" /> Done {formatDateTime(done)}</span>
              ) : (
                <ActionForm action={markLogisticsDoneAction} showMessage={false}>
                  <input type="hidden" name="orderId" value={o.id} />
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="notify" value="on" />
                  <SubmitButton className="btn btn-primary btn-sm" confirm={kind === "delivery" ? "Mark as delivered and complete this order?" : undefined}>
                    {kind === "pickup" ? "Mark picked up" : "Mark delivered"}
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requirePageUser("schedule:manage");
  const { date: raw } = await searchParams;
  const date = raw && isValidYmd(raw) ? raw : manilaDateString();
  const { pickups, deliveries } = await getScheduleForDate(date);

  return (
    <>
      <PageHeader
        title="Pickup & delivery schedule"
        description={formatDateLong(date)}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Link href={`/admin/schedule?date=${addDays(date, -1)}`} className="btn btn-outline px-3" aria-label="Previous day"><ChevronLeft className="size-4" /></Link>
            <form method="get" className="flex gap-2">
              <input type="date" name="date" defaultValue={date} className="input" aria-label="Date" />
              <button type="submit" className="btn btn-outline">Go</button>
            </form>
            <Link href={`/admin/schedule?date=${addDays(date, 1)}`} className="btn btn-outline px-3" aria-label="Next day"><ChevronRight className="size-4" /></Link>
            <Link href="/admin/schedule" className="btn btn-ghost">Today</Link>
            <PrintButton label="Print" className="btn btn-navy" />
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`Pickups (${pickups.length})`} description="Scheduled pickups, plus unscheduled bookings that requested this day">
          <ScheduleList rows={pickups} kind="pickup" />
        </Panel>
        <Panel title={`Deliveries (${deliveries.length})`}>
          <ScheduleList rows={deliveries} kind="delivery" />
        </Panel>
      </div>
    </>
  );
}
