import { PageHero } from "@/components/site/sections";
import { pageMetadata } from "@/lib/seo";
import { getSiteData } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({ title: "Privacy Notice", path: "/privacy", description: "How DoubleK Laundry Shop collects, uses and protects your personal data." });
}

export default async function PrivacyPage() {
  const { settings } = await getSiteData();
  return (
    <>
      <PageHero eyebrow="Data Privacy Act (RA 10173)" title="Privacy Notice" />
      <section className="pb-20">
        <div className="container-page">
          <div className="card prose-plain max-w-3xl p-6 text-slate-700 sm:p-10">
            {settings.legal.privacyText.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="whitespace-pre-line">{p}</p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
