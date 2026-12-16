import type { Service } from "@prisma/client";
import { ActionForm, Checkbox, ImageInput, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { ICON_NAMES } from "@/components/ui/icon";
import { toNumberOrNull } from "@/lib/money";
import { PRICING_TYPE_LABELS } from "@/lib/service-format";
import { saveServiceAction } from "../catalog-actions";

export function ServiceForm({ service }: { service?: Service }) {
  const s = service;
  return (
    <ActionForm action={saveServiceAction} className="grid gap-4 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Input label="Service name" name="name" defaultValue={s?.name} required />
      <Input label="URL slug" name="slug" defaultValue={s?.slug} required hint="Used in links, e.g. wash-dry-fold" />
      <Textarea label="Short description" name="shortDescription" defaultValue={s?.shortDescription} required rows={2} className="sm:col-span-2" hint="Shown on service cards." />
      <Textarea label="Full description" name="description" defaultValue={s?.description} required rows={4} className="sm:col-span-2" />
      <Textarea label="Highlights (one per line)" name="features" defaultValue={s?.features.join("\n")} rows={3} className="sm:col-span-2" />
      <Select label="Pricing type" name="pricingType" defaultValue={s?.pricingType ?? "PER_KG"} options={Object.entries(PRICING_TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
      <Input label="Price (₱)" name="price" type="number" step="0.01" min="0" defaultValue={toNumberOrNull(s?.price)?.toString() ?? ""} hint="Leave empty to show “rates on request”." />
      <Input label="Unit label" name="unitLabel" defaultValue={s?.unitLabel ?? ""} placeholder="load, kg, piece, trip" />
      <Input label="Kg per load" name="kgPerLoad" type="number" step="0.1" min="0" defaultValue={toNumberOrNull(s?.kgPerLoad)?.toString() ?? ""} hint="Per-load services only, e.g. 7. Loads are rounded up (7.5 kg = 2 loads)." />
      <Input label="Minimum weight (kg)" name="minimumKg" type="number" step="0.1" min="0" defaultValue={toNumberOrNull(s?.minimumKg)?.toString() ?? ""} hint="Per-kilogram services only." />
      <Input label="Estimated turnaround" name="turnaround" defaultValue={s?.turnaround ?? ""} placeholder="e.g. Same day / 24 hours" />
      <Select label="Icon" name="icon" defaultValue={s?.icon ?? "shirt"} options={ICON_NAMES.map((n) => ({ value: n, label: n }))} />
      <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={String(s?.sortOrder ?? 0)} />
      <div className="sm:col-span-2">
        <ImageInput label="Photo (optional)" name="image" currentUrl={s?.imageUrl} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Checkbox name="isActive" defaultChecked={s?.isActive ?? true} label="Active (shown on the website)" />
        <Checkbox name="isBookable" defaultChecked={s?.isBookable ?? true} label="Customers can select it in the booking form" hint="Turn off for Pick Up & Delivery: its charges come from barangay fees." />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton pendingText="Saving…">Save service</SubmitButton>
      </div>
    </ActionForm>
  );
}
