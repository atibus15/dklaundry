import { ActionForm, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { saveLegalAction } from "../../content-actions";

export const metadata = { title: "Terms & privacy" };

export default async function LegalPage() {
  await requirePageUser("content:manage");
  const l = await getSetting("legal");
  return (
    <>
      <PageHeader title="Terms & privacy notice" description="Customers accept these when booking. Have them reviewed to match how your shop operates (Data Privacy Act of 2012, RA 10173)." />
      <ActionForm action={saveLegalAction} className="grid max-w-4xl gap-6">
        <Panel title="Terms & Conditions"><Textarea name="termsText" defaultValue={l.termsText} rows={14} aria-label="Terms and conditions" /></Panel>
        <Panel title="Privacy Notice"><Textarea name="privacyText" defaultValue={l.privacyText} rows={14} aria-label="Privacy notice" /></Panel>
        <div><SubmitButton>Save</SubmitButton></div>
      </ActionForm>
    </>
  );
}
