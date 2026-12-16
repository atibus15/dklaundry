import { ActionForm, Checkbox, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso, toNumberOrNull } from "@/lib/money";
import { pricingTypeUnit } from "@/lib/pricing";
import { ORDER_STATUSES, PAYMENT_METHOD_LABELS, PAYMENT_METHODS, STATUS_LABELS } from "@/lib/status";
import { createWalkInAction } from "../actions";

export const metadata = { title: "New walk-in order" };

export default async function NewOrderPage() {
  await requirePageUser("orders:manage");
  const [services, areas] = await Promise.all([
    prisma.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.serviceArea.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] }),
  ]);

  return (
    <>
      <PageHeader back={{ href: "/admin/orders", label: "Orders" }} title="New walk-in order" description="For customers who drop off at the shop or order by phone/Messenger." />
      <ActionForm action={createWalkInAction} className="grid gap-6 xl:grid-cols-2">
        <Panel title="Customer">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" name="customerName" required className="sm:col-span-2" />
            <Input label="Mobile number" name="mobile" type="tel" required hint="Existing customers are matched by mobile number." />
            <Input label="Email (optional)" name="email" type="email" />
            <div className="space-y-2 sm:col-span-2">
              <Checkbox name="pickupRequired" label="We will pick up the laundry" />
              <Checkbox name="deliveryRequired" label="We will deliver the laundry" />
            </div>
            <Input label="Address (for pickup/delivery)" name="addressLine" className="sm:col-span-2" />
            <Select label="Barangay" name="serviceAreaId" placeholder="—" options={areas.map((a) => ({ value: a.id, label: a.name + (a.isActive ? "" : " (not served)") }))} />
            <Input label="Landmark" name="landmark" />
          </div>
        </Panel>

        <Panel title="Laundry">
          <div className="space-y-3">
            <p className="text-sm text-slate-500">Enter a quantity for each service: weight in kg for per-load and per-kg services (loads are counted automatically), pieces for per-item.</p>
            {services.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
                <input type="hidden" name="serviceId[]" value={s.id} />
                <div>
                  <p className="font-medium text-navy-700">{s.name}</p>
                  <p className="text-xs text-slate-500">
                    {toNumberOrNull(s.price) !== null ? `${formatPeso(s.price)} / ${pricingTypeUnit(s.pricingType, s.unitLabel)}` : "No price set (enter later in charges)"}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input name="qty[]" type="number" step="0.01" min="0" className="input w-24" aria-label={`${s.name} quantity`} />
                  <span className="w-10 text-xs text-slate-500">{s.pricingType === "PER_LOAD" ? "kg" : pricingTypeUnit(s.pricingType, s.unitLabel)}</span>
                </label>
              </div>
            ))}
            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <Input label="Actual weight (kg)" name="actualWeightKg" type="number" step="0.01" min="0" />
              <Select label="Starting status" name="status" defaultValue="CONFIRMED" options={ORDER_STATUSES.filter((s) => s !== "CANCELLED" && s !== "COMPLETED").map((s) => ({ value: s, label: STATUS_LABELS[s] }))} />
              <Select label="Payment method" name="paymentMethod" placeholder="—" options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))} />
            </div>
            <Textarea label="Special instructions" name="specialInstructions" />
            <Textarea label="Internal notes" name="internalNotes" />
            <SubmitButton className="btn btn-primary btn-lg w-full" pendingText="Creating…">Create order</SubmitButton>
          </div>
        </Panel>
      </ActionForm>
    </>
  );
}
