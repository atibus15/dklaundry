import { ActionForm, ImageInput, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ICON_NAMES } from "@/components/ui/icon";
import { requirePageUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { saveHomepageAction } from "../../content-actions";

export const metadata = { title: "Homepage & About" };

const iconOptions = ICON_NAMES.map((n) => ({ value: n, label: n }));

function FeatureRows({ prefix, items, count }: { prefix: string; items: { title: string; text: string; icon: string }[]; count: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) => {
        const it = items[i];
        return (
          <div key={i} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_2fr_10rem]">
            <Input name={`${prefix}_title_${i}`} defaultValue={it?.title ?? ""} placeholder="Title (empty = hidden)" aria-label={`Item ${i + 1} title`} />
            <Input name={`${prefix}_text_${i}`} defaultValue={it?.text ?? ""} placeholder="Short text" aria-label={`Item ${i + 1} text`} />
            <Select name={`${prefix}_icon_${i}`} defaultValue={it?.icon ?? "sparkles"} options={iconOptions} aria-label={`Item ${i + 1} icon`} />
          </div>
        );
      })}
    </div>
  );
}

export default async function HomepageContentPage() {
  await requirePageUser("content:manage");
  const h = await getSetting("homepage");
  return (
    <>
      <PageHeader title="Homepage & About content" description="Text and photos on the homepage and About page. Upload real photos of your shop to replace the illustrations." />
      <ActionForm action={saveHomepageAction} className="grid max-w-4xl gap-6">
        <Panel title="Announcement bar">
          <Input name="announcement" defaultValue={h.announcement} placeholder="e.g. Open on holidays! (empty = hidden)" aria-label="Announcement" />
        </Panel>
        <Panel title="Hero">
          <div className="grid gap-4">
            <Input label="Small heading" name="heroEyebrow" defaultValue={h.heroEyebrow} />
            <Input label="Headline" name="heroTitle" defaultValue={h.heroTitle} required />
            <Textarea label="Subheadline" name="heroSubtitle" defaultValue={h.heroSubtitle} rows={3} />
            <ImageInput label="Hero photo" name="heroImage" currentUrl={h.heroImageUrl} hint="Landscape photo, about 1600×1300 px. Empty = illustration." />
          </div>
        </Panel>
        <Panel title="Introduction">
          <div className="grid gap-4">
            <Input label="Title" name="introTitle" defaultValue={h.introTitle} />
            <Textarea label="Text" name="introText" defaultValue={h.introText} rows={4} />
          </div>
        </Panel>
        <Panel title="Why choose DoubleK" description="Up to 8 items. Keep claims accurate.">
          <FeatureRows prefix="why" items={h.whyChoose} count={6} />
        </Panel>
        <Panel title="Commercial laundry section">
          <div className="grid gap-4">
            <Input label="Title" name="commercialTitle" defaultValue={h.commercialTitle} />
            <Textarea label="Text" name="commercialText" defaultValue={h.commercialText} rows={4} />
            <Input label="Customer types (comma-separated)" name="commercialSegments" defaultValue={h.commercialSegments.join(", ")} />
            <ImageInput label="Photo" name="commercialImage" currentUrl={h.commercialImageUrl} />
          </div>
        </Panel>
        <Panel title="About page">
          <div className="grid gap-4">
            <Input label="Title" name="aboutTitle" defaultValue={h.aboutTitle} />
            <Textarea label="Story (blank line = new paragraph)" name="aboutText" defaultValue={h.aboutText} rows={8} />
            <ImageInput label="Photo" name="aboutImage" currentUrl={h.aboutImageUrl} />
            <p className="label mb-0">Values</p>
            <FeatureRows prefix="value" items={h.aboutValues} count={4} />
          </div>
        </Panel>
        <div><SubmitButton pendingText="Saving…">Save content</SubmitButton></div>
      </ActionForm>
    </>
  );
}
