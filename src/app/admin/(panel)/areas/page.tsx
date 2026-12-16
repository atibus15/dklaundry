import { ActionForm, Checkbox, Input, SubmitButton } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toNumberOrNull } from "@/lib/money";
import { deleteAreaAction, saveAreaAction } from "../catalog-actions";

export const metadata = { title: "Service areas" };

export default async function AreasPage() {
  await requirePageUser("catalog:manage");
  const areas = await prisma.serviceArea.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { orders: true } } } });
  const active = areas.filter((a) => a.isActive).length;
  const v = (n: unknown) => toNumberOrNull(n as never)?.toString() ?? "";

  return (
    <>
      <PageHeader
        title="Service areas (barangays)"
        description={`${active} of ${areas.length} barangays enabled for pickup & delivery. Only enabled barangays appear in the booking form. Empty fees fall back to the defaults in Fees & booking rules.`}
      />
      <div className="card overflow-x-auto">
        <table className="table-base min-w-[860px]">
          <thead>
            <tr><th>Barangay</th><th className="w-24">Enabled</th><th className="w-32">Pickup fee ₱</th><th className="w-32">Delivery fee ₱</th><th>Notes</th><th className="w-20">Order</th><th className="w-40" /></tr>
          </thead>
          <tbody>
            {areas.map((a) => (
              <tr key={a.id} className={a.isActive ? "" : "bg-slate-50/60"}>
                <td colSpan={7} className="p-0">
                  <ActionForm action={saveAreaAction} className="grid grid-cols-[1fr_6rem_8rem_8rem_1fr_5rem_10rem] items-start gap-2 px-3 py-2" showMessage>
                    <input type="hidden" name="id" value={a.id} />
                    <Input name="name" defaultValue={a.name} aria-label="Barangay name" />
                    <div className="pt-2.5"><Checkbox name="isActive" defaultChecked={a.isActive} label={<span className="sr-only">Enabled</span>} /></div>
                    <Input name="pickupFee" type="number" step="0.01" min="0" defaultValue={v(a.pickupFee)} aria-label="Pickup fee" placeholder="default" />
                    <Input name="deliveryFee" type="number" step="0.01" min="0" defaultValue={v(a.deliveryFee)} aria-label="Delivery fee" placeholder="default" />
                    <Input name="notes" defaultValue={a.notes ?? ""} aria-label="Notes" />
                    <Input name="sortOrder" type="number" min="0" defaultValue={String(a.sortOrder)} aria-label="Sort order" />
                    <div className="flex items-center gap-1 pt-1">
                      <SubmitButton className="btn btn-navy btn-sm">Save</SubmitButton>
                    </div>
                  </ActionForm>
                  {a._count.orders === 0 && (
                    <div className="-mt-2 flex justify-end px-3 pb-2">
                      <DeleteButton action={deleteAreaAction} id={a.id} label="Remove" confirm={`Remove ${a.name}?`} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Panel title="Add a service area" className="mt-6 max-w-3xl">
        <ActionForm action={saveAreaAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2">
          <Input label="Barangay / area name" name="name" required />
          <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue="100" />
          <Input label="Pickup fee (₱)" name="pickupFee" type="number" step="0.01" min="0" />
          <Input label="Delivery fee (₱)" name="deliveryFee" type="number" step="0.01" min="0" />
          <Input label="Notes" name="notes" className="sm:col-span-2" />
          <Checkbox name="isActive" defaultChecked label="Enabled for pickup & delivery" className="sm:col-span-2" />
          <div><SubmitButton>Add area</SubmitButton></div>
        </ActionForm>
      </Panel>
    </>
  );
}
