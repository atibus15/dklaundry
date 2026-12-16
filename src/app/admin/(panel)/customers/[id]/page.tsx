import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionForm, Checkbox, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel, StatCard } from "@/components/admin/ui";
import { PaymentBadge, StatusBadge } from "@/components/ui/badges";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso, toNumber } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { deleteAddressAction, saveAddressAction, saveCustomerAction } from "../actions";

export const metadata = { title: "Customer" };

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser("customers:manage");
  const { id } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }, orders: { orderBy: { createdAt: "desc" }, take: 100 } },
  });
  if (!customer) notFound();
  const areas = await prisma.serviceArea.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] });
  const areaOptions = areas.map((a) => ({ value: a.id, label: a.name + (a.isActive ? "" : " (not served)") }));

  const valid = customer.orders.filter((o) => o.status !== "CANCELLED");
  const totalSpent = valid.reduce((s, o) => s + toNumber(o.amountPaid), 0);
  const outstanding = valid
    .filter((o) => o.pricesFinal && (o.paymentStatus === "UNPAID" || o.paymentStatus === "PARTIALLY_PAID"))
    .reduce((s, o) => s + toNumber(o.total) - toNumber(o.amountPaid), 0);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/customers", label: "Customers" }}
        title={customer.name}
        description={`Customer since ${formatDateTime(customer.createdAt)}`}
        actions={<Link href="/admin/orders/new" className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> New order</Link>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Orders" value={customer.orders.length} />
        <StatCard label="Total spending" value={formatPeso(totalSpent)} tone="emerald" />
        <StatCard label="Outstanding" value={formatPeso(outstanding)} tone={outstanding > 0 ? "rose" : "brand"} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Order history" bodyClassName="p-0">
          {customer.orders.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No orders yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base min-w-[600px]">
                <thead><tr><th>Reference</th><th>Date</th><th>Status</th><th>Payment</th><th className="text-right">Total</th></tr></thead>
                <tbody>
                  {customer.orders.map((o) => (
                    <tr key={o.id}>
                      <td><Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-navy-700 hover:underline">{o.reference}</Link></td>
                      <td className="text-xs">{formatDateTime(o.createdAt)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td><PaymentBadge status={o.paymentStatus} /></td>
                      <td className="text-right">{formatPeso(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Contact & notes">
            <ActionForm action={saveCustomerAction} className="space-y-3">
              <input type="hidden" name="id" value={customer.id} />
              <Input label="Name" name="name" defaultValue={customer.name} required />
              <Input label="Mobile" name="mobile" defaultValue={customer.mobile} required />
              <Input label="Email" name="email" type="email" defaultValue={customer.email ?? ""} />
              <Textarea label="Customer notes" name="notes" defaultValue={customer.notes ?? ""} rows={4} hint="Preferences, allergies to detergents, gate instructions…" />
              <SubmitButton>Save</SubmitButton>
            </ActionForm>
          </Panel>

          <Panel title="Saved addresses">
            <div className="space-y-4">
              {customer.addresses.map((a) => (
                <details key={a.id} className="rounded-xl border border-slate-200 p-3">
                  <summary className="cursor-pointer text-sm">
                    <span className="font-medium text-navy-700">{a.label || "Address"}</span>
                    {a.isDefault && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-navy-700 uppercase">Default</span>}
                    <span className="block text-xs text-slate-500">{a.addressLine}, {a.barangay}{a.landmark ? ` · ${a.landmark}` : ""}</span>
                  </summary>
                  <ActionForm action={saveAddressAction} className="mt-3 space-y-3">
                    <input type="hidden" name="customerId" value={customer.id} />
                    <input type="hidden" name="id" value={a.id} />
                    <Input label="Label" name="label" defaultValue={a.label ?? ""} placeholder="Home, Office…" />
                    <Input label="Address" name="addressLine" defaultValue={a.addressLine} required />
                    <Select label="Barangay" name="serviceAreaId" defaultValue={a.serviceAreaId ?? ""} placeholder="—" options={areaOptions} />
                    <Input label="Landmark" name="landmark" defaultValue={a.landmark ?? ""} />
                    <Checkbox name="isDefault" defaultChecked={a.isDefault} label="Default address" />
                    <SubmitButton className="btn btn-navy btn-sm">Save address</SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteAddressAction} className="mt-2" showMessage={false}>
                    <input type="hidden" name="customerId" value={customer.id} />
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton className="btn btn-ghost btn-sm text-rose-600" confirm="Delete this address?">Delete</SubmitButton>
                  </ActionForm>
                </details>
              ))}
              <details className="rounded-xl border border-dashed border-slate-300 p-3">
                <summary className="cursor-pointer text-sm font-semibold text-brand-700">+ Add address</summary>
                <ActionForm action={saveAddressAction} resetOnSuccess className="mt-3 space-y-3">
                  <input type="hidden" name="customerId" value={customer.id} />
                  <Input label="Label" name="label" placeholder="Home, Office…" />
                  <Input label="Address" name="addressLine" required />
                  <Select label="Barangay" name="serviceAreaId" placeholder="—" options={areaOptions} />
                  <Input label="Landmark" name="landmark" />
                  <Checkbox name="isDefault" label="Default address" />
                  <SubmitButton className="btn btn-navy btn-sm">Add address</SubmitButton>
                </ActionForm>
              </details>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
