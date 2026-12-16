import { PageHero } from "@/components/site/sections";
import { pageMetadata } from "@/lib/seo";
import { getSiteData } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({ title: "Terms & Conditions", path: "/terms", description: "Booking terms and conditions of DoubleK Laundry Shop." });
}

export default async function TermsPage() {
  const { settings } = await getSiteData();
  return (
    <>
      <PageHero eyebrow="Booking terms" title="Terms & Conditions" />
      <section className="pb-20">
        <div className="container-page">
          <div className="card prose-plain max-w-3xl p-6 text-slate-700 sm:p-10">
            {settings.legal.termsText.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="whitespace-pre-line">{p}</p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
