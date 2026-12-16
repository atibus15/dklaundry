import type { TimeSlot } from "@prisma/client";
import { ActionForm, Checkbox, Input, Select, SubmitButton } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { EmptyState, PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { slotLabel } from "@/lib/orders";
import { DAY_NAMES } from "@/lib/time";
import { deleteSlotAction, saveSlotAction } from "../catalog-actions";

export const metadata = { title: "Time slots" };

const TYPES = [
  { value: "BOTH", label: "Pickup & delivery" },
  { value: "PICKUP", label: "Pickup only" },
  { value: "DELIVERY", label: "Delivery only" },
];

function SlotForm({ slot }: { slot?: TimeSlot }) {
  const days = slot?.daysOfWeek ?? [1, 2, 3, 4, 5, 6];
  return (
    <ActionForm action={saveSlotAction} resetOnSuccess={!slot} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {slot && <input type="hidden" name="id" value={slot.id} />}
      <Input label="Start" name="startTime" type="time" defaultValue={slot?.startTime ?? ""} required />
      <Input label="End" name="endTime" type="time" defaultValue={slot?.endTime ?? ""} required />
      <Select label="Used for" name="type" defaultValue={slot?.type ?? "BOTH"} options={TYPES} />
      <Input label="Capacity per day" name="capacity" type="number" min="1" defaultValue={slot?.capacity?.toString() ?? ""} hint="Empty = unlimited" />
      <Input label="Label (optional)" name="label" defaultValue={slot?.label ?? ""} placeholder="e.g. Morning" />
      <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={String(slot?.sortOrder ?? 0)} />
      <fieldset className="sm:col-span-2">
        <legend className="label">Days</legend>
        <div className="flex flex-wrap gap-3">
          {DAY_NAMES.map((d, i) => (
            <label key={d} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" name="days[]" value={i} defaultChecked={days.includes(i)} className="accent-sky-600" /> {d.slice(0, 3)}
            </label>
          ))}
        </div>
      </fieldset>
      <Checkbox name="isActive" defaultChecked={slot?.isActive ?? true} label="Active" className="sm:col-span-2 lg:col-span-4" />
      <div><SubmitButton>{slot ? "Save" : "Add time slot"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function SlotsPage() {
  await requirePageUser("catalog:manage");
  const slots = await prisma.timeSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }] });
  return (
    <>
      <PageHeader title="Pickup & delivery time slots" description="Customers choose from active pickup slots when booking. With no slots, customers enter a preferred time instead." />
      <div className="space-y-4">
        {slots.length === 0 && <EmptyState title="No time slots yet">Add your first slot below.</EmptyState>}
        {slots.map((s) => (
          <Panel
            key={s.id}
            title={`${slotLabel(s)}${s.isActive ? "" : " (inactive)"}`}
            description={s.daysOfWeek.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")}
            actions={<DeleteButton action={deleteSlotAction} id={s.id} confirm="Delete this time slot?" />}
          >
            <SlotForm slot={s} />
          </Panel>
        ))}
        <Panel title="Add a time slot">
          <SlotForm />
        </Panel>
      </div>
    </>
  );
}
