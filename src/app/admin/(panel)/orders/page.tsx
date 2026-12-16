import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui";
import { PaymentBadge, StatusBadge } from "@/components/ui/badges";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso } from "@/lib/money";
import { buildOrderWhere, filterQueryString, type OrderFilterParams } from "@/lib/order-filters";
import { formatPhMobile } from "@/lib/phone";
import { ORDER_STATUSES, PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/status";
import { formatDate, formatDateTime } from "@/lib/time";

export const metadata = { title: "Orders" };
const PAGE_SIZE = 25;

const VIEWS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "pickups", label: "Pending pickups" },
  { value: "active", label: "In the shop" },
  { value: "deliveries", label: "Pending deliveries" },
];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<OrderFilterParams> }) {
  await requirePageUser("orders:manage");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const where = buildOrderWhere(params);
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        customerName: true,
        mobile: true,
        barangay: true,
        status: true,
        source: true,
        paymentStatus: true,
        total: true,
        pricesFinal: true,
        createdAt: true,
        preferredPickupDate: true,
        preferredPickupSlot: true,
        pickupRequired: true,
        deliveryRequired: true,
      },
    }),
    prisma.order.count({ where }),
  ]);
  const pageCount = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Orders & bookings"
        description={`${total} order${total === 1 ? "" : "s"}`}
        actions={
          <>
            <a href={`/api/admin/orders/export${filterQueryString({ ...params, page: undefined })}`} className="btn btn-outline">
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </a>
            <Link href="/admin/orders/new" className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Walk-in order</Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.value}
            href={`/admin/orders${filterQueryString({ ...params, view: v.value || undefined, page: undefined })}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ${(params.view ?? "") === v.value ? "bg-navy-700 text-white ring-navy-700" : "bg-white text-slate-600 ring-slate-200 hover:ring-brand-300"}`}
          >
            {v.label}
          </Link>
        ))}
      </div>

      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto]" method="get">
        {params.view && <input type="hidden" name="view" value={params.view} />}
        <div className="relative">
          <label htmlFor="q" className="sr-only">Search</label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input id="q" name="q" defaultValue={params.q} placeholder="Reference, name, mobile, barangay" className="input pl-9" />
        </div>
        <select name="status" defaultValue={params.status ?? ""} className="input" aria-label="Status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select name="payment" defaultValue={params.payment ?? ""} className="input" aria-label="Payment status">
          <option value="">All payments</option>
          {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="source" defaultValue={params.source ?? ""} className="input" aria-label="Source">
          <option value="">Online & walk-in</option>
          <option value="ONLINE">Online</option>
          <option value="WALK_IN">Walk-in</option>
        </select>
        <input type="date" name="from" defaultValue={params.from} className="input" aria-label="Created from" />
        <input type="date" name="to" defaultValue={params.to} className="input" aria-label="Created to" />
        <div className="flex gap-2">
          <button type="submit" className="btn btn-navy">Filter</button>
          <Link href="/admin/orders" className="btn btn-ghost">Reset</Link>
        </div>
      </form>

      {orders.length === 0 ? (
        <EmptyState title="No orders found">Try changing the filters, or create a walk-in order.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base min-w-[900px]">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Payment</th>
                <th className="text-right">Total</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/60">
                  <td>
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-navy-700 hover:underline">{o.reference}</Link>
                    <span className="block text-xs text-slate-500">{o.source === "WALK_IN" ? "Walk-in" : "Online"}</span>
                  </td>
                  <td>
                    <span className="font-medium text-slate-800">{o.customerName}</span>
                    <span className="block text-xs text-slate-500">{formatPhMobile(o.mobile)}{o.barangay ? ` · ${o.barangay}` : ""}</span>
                  </td>
                  <td className="text-xs text-slate-600">
                    {formatDate(o.preferredPickupDate)}
                    <span className="block">{o.preferredPickupSlot}</span>
                    <span className="block text-slate-400">{o.pickupRequired ? "Pickup" : "Drop-off"} · {o.deliveryRequired ? "Delivery" : "Claim"}</span>
                  </td>
                  <td><StatusBadge status={o.status} /></td>
                  <td><PaymentBadge status={o.paymentStatus} /></td>
                  <td className="text-right font-medium">
                    {formatPeso(o.total)}
                    {!o.pricesFinal && <span className="block text-[10px] text-amber-600 uppercase">Estimate</span>}
                  </td>
                  <td className="text-xs text-slate-500">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} makeHref={(p) => `/admin/orders${filterQueryString(params, { page: String(p) })}`} />
    </>
  );
}
