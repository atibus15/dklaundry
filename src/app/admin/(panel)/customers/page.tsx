import Link from "next/link";
import { Prisma } from "@prisma/client";
import { Search, UserPlus } from "lucide-react";
import { ActionForm, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { EmptyState, PageHeader, Pagination, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso, toNumber } from "@/lib/money";
import { normalizePhMobile, formatPhMobile } from "@/lib/phone";
import { formatDate } from "@/lib/time";
import { saveCustomerAction } from "./actions";

export const metadata = { title: "Customers" };
const PAGE_SIZE = 30;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePageUser("customers:manage");
  const { q: rawQ, page: rawPage } = await searchParams;
  const q = rawQ?.trim().slice(0, 100) ?? "";
  const page = Math.max(1, Number(rawPage) || 1);
  const where: Prisma.CustomerWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { mobile: { contains: normalizePhMobile(q) ?? (q.replace(/\D/g, "") || q) } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};
  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { orders: true } } },
    }),
    prisma.customer.count({ where }),
  ]);

  // Aggregates for this page of customers in one query.
  const ids = customers.map((c) => c.id);
  const sums = ids.length
    ? await prisma.order.groupBy({
        by: ["customerId"],
        where: { customerId: { in: ids }, status: { not: "CANCELLED" } },
        _sum: { amountPaid: true, total: true },
        _max: { createdAt: true },
      })
    : [];
  const outstanding = ids.length
    ? await prisma.order.groupBy({
        by: ["customerId"],
        where: { customerId: { in: ids }, status: { not: "CANCELLED" }, pricesFinal: true, paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID"] } },
        _sum: { total: true, amountPaid: true },
      })
    : [];
  const sumMap = new Map(sums.map((s) => [s.customerId, s]));
  const outMap = new Map(outstanding.map((s) => [s.customerId, toNumber(s._sum.total) - toNumber(s._sum.amountPaid)]));

  return (
    <>
      <PageHeader title="Customers" description={`${total} customer${total === 1 ? "" : "s"}`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div>
          <form method="get" className="card mb-4 flex gap-2 p-4">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input name="q" defaultValue={q} placeholder="Search name, mobile or email" className="input pl-9" aria-label="Search customers" />
            </div>
            <button type="submit" className="btn btn-navy">Search</button>
          </form>
          {customers.length === 0 ? (
            <EmptyState title="No customers yet">Customers are added automatically when they book.</EmptyState>
          ) : (
            <div className="card overflow-x-auto">
              <table className="table-base min-w-[720px]">
                <thead>
                  <tr><th>Name</th><th>Mobile</th><th className="text-right">Orders</th><th className="text-right">Total paid</th><th className="text-right">Outstanding</th><th>Last order</th></tr>
                </thead>
                <tbody>
                  {customers.map((c) => {
                    const s = sumMap.get(c.id);
                    const out = outMap.get(c.id) ?? 0;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/60">
                        <td><Link href={`/admin/customers/${c.id}`} className="font-semibold text-navy-700 hover:underline">{c.name}</Link>{c.email && <span className="block text-xs text-slate-500">{c.email}</span>}</td>
                        <td>{formatPhMobile(c.mobile)}</td>
                        <td className="text-right">{c._count.orders}</td>
                        <td className="text-right">{formatPeso(s?._sum.amountPaid)}</td>
                        <td className={`text-right ${out > 0 ? "font-semibold text-rose-600" : ""}`}>{formatPeso(out)}</td>
                        <td className="text-xs text-slate-500">{s?._max.createdAt ? formatDate(s._max.createdAt) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} makeHref={(p) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
        </div>
        <Panel title={<span className="flex items-center gap-2"><UserPlus className="size-4" aria-hidden="true" /> Add customer</span>}>
          <ActionForm action={saveCustomerAction} className="space-y-3">
            <Input label="Name" name="name" required />
            <Input label="Mobile" name="mobile" type="tel" required />
            <Input label="Email" name="email" type="email" />
            <Textarea label="Notes" name="notes" />
            <SubmitButton>Add customer</SubmitButton>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
