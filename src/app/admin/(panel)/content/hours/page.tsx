import { ActionForm, Checkbox, Input, SubmitButton } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { DAY_NAMES } from "@/lib/time";
import { saveHoursAction } from "../../content-actions";

export const metadata = { title: "Operating hours" };

export default async function HoursPage() {
  await requirePageUser("content:manage");
  const h = await getSetting("hours");
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <PageHeader title="Operating hours" description="Shown on the website and in Google structured data. Bookings on closed days are blocked." />
      <ActionForm action={saveHoursAction} className="max-w-3xl">
        <Panel>
          <Checkbox name="configured" defaultChecked={h.configured} label="Publish these hours on the website" hint="While off, the site asks customers to call before visiting." />
          <div className="mt-5 space-y-3">
            {order.map((day) => {
              const d = h.days.find((x) => x.day === day);
              return (
                <div key={day} className="grid grid-cols-[7rem_1fr_1fr_auto] items-center gap-3">
                  <span className="text-sm font-medium text-navy-700">{DAY_NAMES[day]}</span>
                  <Input name={`open_${day}`} type="time" defaultValue={d?.open ?? "08:00"} aria-label={`${DAY_NAMES[day]} opening`} />
                  <Input name={`close_${day}`} type="time" defaultValue={d?.close ?? "17:00"} aria-label={`${DAY_NAMES[day]} closing`} />
                  <label className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" name={`closed_${day}`} defaultChecked={d?.closed ?? false} className="accent-rose-600" /> Closed
                  </label>
                </div>
              );
            })}
          </div>
          <Input label="Note (optional)" name="note" defaultValue={h.note} className="mt-5" placeholder="e.g. Hours may change on holidays." />
          <div className="mt-5"><SubmitButton>Save hours</SubmitButton></div>
        </Panel>
      </ActionForm>
    </>
  );
}
