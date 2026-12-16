import { ActionForm, ImageInput, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { getSetting } from "@/lib/settings";
import { saveSeoAction } from "../../content-actions";

export const metadata = { title: "SEO & analytics" };

export default async function SeoPage() {
  await requirePageUser("content:manage");
  const s = await getSetting("seo");
  return (
    <>
      <PageHeader title="SEO & analytics" description={<>Sitemap: <a href="/sitemap.xml" className="text-brand-700 underline" target="_blank">{env.siteUrl}/sitemap.xml</a> · Robots: <a href="/robots.txt" className="text-brand-700 underline" target="_blank">/robots.txt</a></>} />
      <ActionForm action={saveSeoAction} className="grid max-w-3xl gap-6">
        <Panel title="Search results">
          <div className="grid gap-4">
            <Input label="Homepage title" name="metaTitle" defaultValue={s.metaTitle} maxLength={120} hint="About 50–60 characters is ideal." />
            <Textarea label="Meta description" name="metaDescription" defaultValue={s.metaDescription} rows={3} maxLength={300} hint="About 150–160 characters." />
            <Textarea label="Target keywords (one per line)" name="keywords" defaultValue={s.keywords.join("\n")} rows={6} />
          </div>
        </Panel>
        <Panel title="Google">
          <div className="grid gap-4">
            <Input label="Google Analytics 4 measurement ID" name="gaMeasurementId" defaultValue={s.gaMeasurementId} placeholder="G-XXXXXXXXXX" />
            <Input label="Search Console verification code" name="googleVerification" defaultValue={s.googleVerification} hint='Paste only the content value of the “google-site-verification” meta tag.' />
          </div>
        </Panel>
        <Panel title="Facebook sharing">
          <div className="grid gap-4">
            <Input label="Facebook App ID (optional)" name="facebookAppId" defaultValue={s.facebookAppId} />
            <ImageInput label="Share image" name="ogImage" currentUrl={s.ogImageUrl} hint="1200×630 px. Empty = auto-generated image with your logo and headline." />
          </div>
        </Panel>
        <div><SubmitButton>Save</SubmitButton></div>
      </ActionForm>
    </>
  );
}
