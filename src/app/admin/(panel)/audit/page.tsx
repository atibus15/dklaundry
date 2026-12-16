import Link from "next/link";
import { PageHeader, Pagination } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: "Audit log" };
const PAGE_SIZE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePageUser("audit:view");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { user: { select: { name: true } } } }),
    prisma.auditLog.count(),
  ]);
  return (
    <>
      <PageHeader title="Audit log" description="Record of sign-ins and changes made in the admin dashboard." />
      <div className="card overflow-x-auto">
        <table className="table-base min-w-[720px]">
          <thead><tr><th>When</th><th>User</th><th>Action</th><th>Item</th><th>IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="text-xs whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                <td>{r.user?.name ?? "—"}</td>
                <td className="font-medium">{r.action}</td>
                <td className="text-xs">
                  {r.entity === "Order" && r.entityId ? <Link href={`/admin/orders/${r.entityId}`} className="text-brand-700 hover:underline">Order</Link> : r.entity}
                  {r.details ? <span className="ml-1 text-slate-400">{JSON.stringify(r.details).slice(0, 120)}</span> : null}
                </td>
                <td className="text-xs text-slate-500">{r.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} makeHref={(p) => `/admin/audit?page=${p}`} />
    </>
  );
}
