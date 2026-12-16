import Link from "next/link";
import { AlertTriangle, CalendarPlus, CheckCircle2, ClipboardList, PackageCheck, Plus, Truck, WashingMachine } from "lucide-react";
import { BarChart, PageHeader, Panel, StatCard } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/badges";
import { requirePageUser } from "@/lib/auth";
import { getDailyRevenueSeries, getDashboardStats, getMonthlyRevenueSeries, getScheduleForDate } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { formatPeso } from "@/lib/money";
import { can } from "@/lib/rbac";
import { getAllSettings } from "@/lib/settings";
import { formatDateLong, formatDateTime, manilaDateString } from "@/lib/time";

export const metadata = { title: "Dashboard" };

function shortDay(key: string) {
  const [, m, d] = key.split("-").map(Number);
  return `${m}/${d}`;
}
function shortMonth(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-PH", { month: "short", timeZone: "UTC" });
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const user = await requirePageUser();
  const showRevenue = can(user.role, "reports:view");
  const today = manilaDateString();
  const [stats, daily, monthly, schedule, recent, settings, activeAreas] = await Promise.all([
    getDashboardStats(),
    showRevenue ? getDailyRevenueSeries(14) : Promise.resolve([]),
    showRevenue ? getMonthlyRevenueSeries(6) : Promise.resolve([]),
    getScheduleForDate(today),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, reference: true, customerName: true, status: true, createdAt: true, source: true, barangay: true } }),
    getAllSettings(),
    prisma.serviceArea.count({ where: { isActive: true } }),
  ]);
  const servicesWithoutPrice = await prisma.service.count({ where: { isActive: true, isBookable: true, price: null } });

  const setupTasks = [
    { done: servicesWithoutPrice === 0, label: "Set prices for your services", href: "/admin/services" },
    { done: activeAreas > 0, label: "Enable pickup & delivery barangays and fees", href: "/admin/areas" },
    { done: settings.hours.configured, label: "Set your operating hours", href: "/admin/content/hours" },
    { done: Boolean(settings.business.facebookUrl || settings.business.messengerUrl), label: "Add your Facebook page / Messenger link", href: "/admin/content/business" },
  ];
  const pendingSetup = setupTasks.filter((t) => !t.done);

  return (
    <>
      <PageHeader
        title={`Good day, ${user.name.split(" ")[0]}!`}
        description={formatDateLong(today)}
        actions={
          can(user.role, "orders:manage") && (
            <>
              <Link href="/admin/orders/new" className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Walk-in order</Link>
              <Link href="/admin/schedule" className="btn btn-outline"><Truck className="size-4" aria-hidden="true" /> Today&apos;s schedule</Link>
            </>
          )
        }
      />

      {denied && (
        <p className="mb-6 flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="size-4" aria-hidden="true" /> You don&apos;t have access to that page.
        </p>
      )}

      {pendingSetup.length > 0 && can(user.role, "catalog:manage") && (
        <Panel title="Finish setting up your website" description="These items are shown to customers once configured." className="mb-6">
          <ul className="grid gap-2 sm:grid-cols-2">
            {setupTasks.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-slate-50">
                  {t.done ? <CheckCircle2 className="size-4 text-emerald-500" aria-hidden="true" /> : <span className="size-4 rounded-full border-2 border-slate-300" aria-hidden="true" />}
                  <span className={t.done ? "text-slate-400 line-through" : "font-medium text-navy-700"}>{t.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Today's bookings" value={stats.todaysBookings} hint={`${stats.pendingConfirmation} awaiting confirmation`} icon={<CalendarPlus className="size-5" />} href="/admin/orders?status=PENDING_CONFIRMATION" />
        <StatCard label="Pending pickups" value={stats.pendingPickups} icon={<Truck className="size-5" />} tone="amber" href="/admin/orders?view=pickups" />
        <StatCard label="Active orders" value={stats.activeOrders} hint="In the shop" icon={<WashingMachine className="size-5" />} tone="navy" href="/admin/orders?view=active" />
        <StatCard label="Pending deliveries" value={stats.pendingDeliveries} icon={<PackageCheck className="size-5" />} tone="brand" href="/admin/orders?view=deliveries" />
        <StatCard label="Completed" value={stats.completedToday} hint={`${stats.completedTotal} all time`} icon={<CheckCircle2 className="size-5" />} tone="emerald" href="/admin/orders?status=COMPLETED" />
      </div>

      {showRevenue && (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Revenue today" value={formatPeso(stats.dailyRevenue)} />
            <StatCard label="This week" value={formatPeso(stats.weeklyRevenue)} hint="Since Monday" />
            <StatCard label="This month" value={formatPeso(stats.monthlyRevenue)} />
            <StatCard label="Outstanding balances" value={formatPeso(stats.outstandingBalance)} hint="Unpaid, finalized orders" tone="rose" />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Panel title="Daily revenue" description="Last 14 days · payments received minus refunds">
              <BarChart data={daily} formatValue={formatPeso} formatLabel={shortDay} />
            </Panel>
            <Panel title="Monthly revenue" description="Last 6 months">
              <BarChart data={monthly} formatValue={formatPeso} formatLabel={shortMonth} />
            </Panel>
          </div>
        </>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Today's pickups & deliveries" actions={<Link href="/admin/schedule" className="text-sm font-semibold text-brand-700">Open schedule →</Link>}>
          {schedule.pickups.length + schedule.deliveries.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing scheduled for today.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {[...schedule.pickups.map((o) => ({ o, kind: "Pickup" as const })), ...schedule.deliveries.map((o) => ({ o, kind: "Delivery" as const }))].map(({ o, kind }) => {
                const done = kind === "Pickup" ? o.pickupCompletedAt : o.deliveryCompletedAt;
                return (
                  <li key={`${kind}-${o.id}`} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${kind === "Pickup" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"}`}>{kind}</span>
                      <Link href={`/admin/orders/${o.id}`} className="font-medium text-navy-700 hover:underline">{o.customerName}</Link>
                      <span className="block text-xs text-slate-500">{o.barangay ?? "—"} · {kind === "Pickup" ? o.pickupSlot || o.preferredPickupSlot : o.deliverySlot}</span>
                    </span>
                    {done ? <CheckCircle2 className="size-5 text-emerald-500" aria-label="Done" /> : <StatusBadge status={o.status} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Latest orders" actions={<Link href="/admin/orders" className="text-sm font-semibold text-brand-700">All orders →</Link>}>
          {recent.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-500"><ClipboardList className="size-4" aria-hidden="true" /> No orders yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-navy-700 hover:underline">{o.reference}</Link>
                    <span className="block truncate text-xs text-slate-500">{o.customerName} · {o.source === "WALK_IN" ? "Walk-in" : "Online"} · {formatDateTime(o.createdAt)}</span>
                  </span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
