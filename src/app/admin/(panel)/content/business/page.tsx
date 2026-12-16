import { ActionForm, ImageInput, Input, SubmitButton } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { DEFAULT_LOGO_URL } from "@/components/site/logo";
import { requirePageUser } from "@/lib/auth";
import { directionsUrl } from "@/lib/links";
import { getSetting } from "@/lib/settings";
import { saveBusinessAction } from "../../content-actions";

export const metadata = { title: "Business info" };

export default async function BusinessPage() {
  await requirePageUser("content:manage");
  const b = await getSetting("business");
  return (
    <>
      <PageHeader title="Business information" description="Shown in the header, footer, contact page, map, structured data and emails." />
      <ActionForm action={saveBusinessAction} className="grid max-w-4xl gap-6">
        <Panel title="Identity">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Business name" name="name" defaultValue={b.name} required />
            <Input label="Tagline" name="tagline" defaultValue={b.tagline} />
            <div className="sm:col-span-2">
              <ImageInput
                label="Logo"
                name="logo"
                currentUrl={b.logoUrl || DEFAULT_LOGO_URL}
                hint={b.logoUrl ? "Custom logo uploaded. Remove it to go back to the default DoubleK badge." : "Currently using the DoubleK Laundry badge. Upload a PNG/JPEG/WebP to replace it."}
              />
            </div>
          </div>
        </Panel>
        <Panel title="Location" description={<>Coordinates drive the Google Map and “Get Directions”. <a className="text-brand-700 underline" href={directionsUrl(b.latitude, b.longitude)} target="_blank" rel="noopener noreferrer">Check current pin</a></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Street" name="street" defaultValue={b.street} />
            <Input label="Barangay" name="barangay" defaultValue={b.barangay} />
            <Input label="Municipality" name="municipality" defaultValue={b.municipality} />
            <Input label="Province" name="province" defaultValue={b.province} />
            <Input label="Postal code" name="postalCode" defaultValue={b.postalCode} />
            <Input label="Country" name="country" defaultValue={b.country} />
            <Input label="Latitude" name="latitude" type="number" step="0.000001" defaultValue={String(b.latitude)} />
            <Input label="Longitude" name="longitude" type="number" step="0.000001" defaultValue={String(b.longitude)} />
          </div>
        </Panel>
        <Panel title="Contact & social media">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Mobile number" name="mobile" defaultValue={b.mobile} required />
            <Input label="Other phone (optional)" name="altPhone" defaultValue={b.altPhone} />
            <Input label="Email (optional)" name="email" type="email" defaultValue={b.email} />
            <Input label="Facebook page name" name="facebookName" defaultValue={b.facebookName} />
            <Input label="Facebook page URL" name="facebookUrl" defaultValue={b.facebookUrl} placeholder="https://www.facebook.com/yourpage" hint="Until set, links search Facebook for the page name." />
            <Input label="Messenger link" name="messengerUrl" defaultValue={b.messengerUrl} placeholder="https://m.me/yourpage" hint="Used by the floating Messenger button." />
            <Input label="Instagram URL" name="instagramUrl" defaultValue={b.instagramUrl} />
            <Input label="TikTok URL" name="tiktokUrl" defaultValue={b.tiktokUrl} />
          </div>
        </Panel>
        <div><SubmitButton pendingText="Saving…">Save business info</SubmitButton></div>
      </ActionForm>
    </>
  );
}
