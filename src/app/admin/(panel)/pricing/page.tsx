import Link from "next/link";
import { ActionForm, Checkbox, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { savePricingAction } from "../catalog-actions";

export const metadata = { title: "Fees & booking rules" };

export default async function PricingPage() {
  await requirePageUser("catalog:manage");
  const p = await getSetting("pricing");
  const v = (n: number | null) => (n === null ? "" : String(n));
  return (
    <>
      <PageHeader
        title="Fees & booking rules"
        description={<>Service prices are set per service in <Link href="/admin/services" className="text-brand-700 underline">Services</Link>. Fees per barangay are set in <Link href="/admin/areas" className="text-brand-700 underline">Service areas</Link>.</>}
      />
      <ActionForm action={savePricingAction} className="grid max-w-4xl gap-6">
        <Panel title="Pickup & delivery fees" description="Defaults used when a barangay has no fee of its own. Leave empty if not set yet (shown as “to be confirmed”).">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Default pickup fee (₱)" name="defaultPickupFee" type="number" step="0.01" min="0" defaultValue={v(p.defaultPickupFee)} />
            <Input label="Default delivery fee (₱)" name="defaultDeliveryFee" type="number" step="0.01" min="0" defaultValue={v(p.defaultDeliveryFee)} />
            <Input label="Free delivery from (₱)" name="freeDeliveryThreshold" type="number" step="0.01" min="0" defaultValue={v(p.freeDeliveryThreshold)} hint="Order subtotal. Empty = no free delivery." />
            <Checkbox name="freeThresholdAppliesToPickup" defaultChecked={p.freeThresholdAppliesToPickup} label="Threshold also waives the pickup fee" className="sm:col-span-3" />
          </div>
        </Panel>
        <Panel title="Online booking">
          <div className="grid gap-4 sm:grid-cols-2">
            <Checkbox name="acceptingOnlineBookings" defaultChecked={p.acceptingOnlineBookings} label="Accept online bookings" hint="Turn off temporarily (e.g. holidays). The site then asks customers to call." className="sm:col-span-2" />
            <Input label="Earliest booking (days from today)" name="minBookingLeadDays" type="number" min="0" max="14" defaultValue={String(p.minBookingLeadDays)} hint="0 = same-day bookings allowed" />
            <Input label="Latest booking (days ahead)" name="maxBookingAdvanceDays" type="number" min="1" max="90" defaultValue={String(p.maxBookingAdvanceDays)} />
            <Textarea label="Pricing note shown to customers" name="pricingNote" defaultValue={p.pricingNote} className="sm:col-span-2" />
          </div>
        </Panel>
        <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </>
  );
}
