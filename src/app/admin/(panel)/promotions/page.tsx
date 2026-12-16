import type { Promotion } from "@prisma/client";
import { ActionForm, Checkbox, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { EmptyState, PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso, toNumber, toNumberOrNull } from "@/lib/money";
import { formatDate, manilaDateString } from "@/lib/time";
import { deletePromotionAction, savePromotionAction } from "../catalog-actions";

export const metadata = { title: "Promotions" };

function PromoForm({ promo }: { promo?: Promotion }) {
  return (
    <ActionForm action={savePromotionAction} resetOnSuccess={!promo} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {promo && <input type="hidden" name="id" value={promo.id} />}
      <Input label="Title" name="title" defaultValue={promo?.title} required />
      <Input label="Promo code" name="code" defaultValue={promo?.code ?? ""} hint="Empty = applied automatically to qualifying bookings" />
      <Select label="Discount type" name="discountType" defaultValue={promo?.discountType ?? "PERCENT"} options={[{ value: "PERCENT", label: "Percent (%)" }, { value: "FIXED", label: "Fixed amount (₱)" }]} />
      <Input label="Value" name="value" type="number" step="0.01" min="0.01" defaultValue={promo ? String(toNumber(promo.value)) : ""} required />
      <Input label="Minimum subtotal (₱)" name="minSubtotal" type="number" step="0.01" min="0" defaultValue={toNumberOrNull(promo?.minSubtotal)?.toString() ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Input label="Starts" name="startsAt" type="date" defaultValue={promo?.startsAt ? manilaDateString(promo.startsAt) : ""} />
        <Input label="Ends" name="endsAt" type="date" defaultValue={promo?.endsAt ? manilaDateString(promo.endsAt) : ""} />
      </div>
      <Textarea label="Description" name="description" defaultValue={promo?.description ?? ""} rows={2} className="sm:col-span-2 lg:col-span-3" />
      <div className="flex flex-wrap gap-6 sm:col-span-2 lg:col-span-3">
        <Checkbox name="isActive" defaultChecked={promo?.isActive ?? true} label="Active" />
        <Checkbox name="showOnWebsite" defaultChecked={promo?.showOnWebsite ?? true} label="Show on website" />
      </div>
      <div><SubmitButton>{promo ? "Save" : "Add promotion"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function PromotionsPage() {
  await requirePageUser("catalog:manage");
  const promos = await prisma.promotion.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { orders: true } } } });
  return (
    <>
      <PageHeader title="Promotions" description="Discounts applied to the laundry subtotal. Staff can also apply any active promotion on an order." />
      <div className="space-y-4">
        {promos.length === 0 && <EmptyState title="No promotions yet" />}
        {promos.map((p) => (
          <Panel
            key={p.id}
            title={`${p.title} · ${p.discountType === "PERCENT" ? `${toNumber(p.value)}%` : formatPeso(p.value)}${p.isActive ? "" : " (inactive)"}`}
            description={`${p.code ? `Code ${p.code}` : "Automatic"} · ${p.startsAt ? formatDate(p.startsAt) : "no start"} – ${p.endsAt ? formatDate(p.endsAt) : "no end"} · used on ${p._count.orders} order(s)`}
            actions={<DeleteButton action={deletePromotionAction} id={p.id} confirm="Delete this promotion? Orders keep their discount amounts." />}
          >
            <PromoForm promo={p} />
          </Panel>
        ))}
        <Panel title="Add a promotion"><PromoForm /></Panel>
      </div>
    </>
  );
}
