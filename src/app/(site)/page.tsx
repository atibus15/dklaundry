import {
  Commercial,
  CtaBand,
  FaqSection,
  Hero,
  HowItWorks,
  Intro,
  LocationSection,
  Pricing,
  ServiceCards,
  Testimonials,
  WhyChoose,
} from "@/components/site/sections";
import { JsonLd } from "@/components/site/json-ld";
import { pageMetadata } from "@/lib/seo";
import { formatAddress } from "@/lib/settings";
import { getPublicServices, getPublishedFaqs, getPublishedTestimonials, getSiteData, getWebsitePromotions } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({ path: "/" });
}

export default async function HomePage() {
  const [{ settings }, services, testimonials, faqs, promotions] = await Promise.all([
    getSiteData(),
    getPublicServices(),
    getPublishedTestimonials(),
    getPublishedFaqs(),
    getWebsitePromotions(),
  ]);
  const addressText = formatAddress(settings.business);

  const faqJsonLd =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
        }
      : null;

  return (
    <>
      <Hero settings={settings} />
      <Intro settings={settings} />
      <ServiceCards services={services} />
      <HowItWorks />
      <WhyChoose settings={settings} />
      <Pricing services={services} settings={settings} promotions={promotions} />
      <Commercial settings={settings} />
      <Testimonials testimonials={testimonials} settings={settings} />
      <FaqSection faqs={faqs} />
      <LocationSection settings={settings} addressText={addressText} />
      <CtaBand settings={settings} />
      {faqJsonLd && <JsonLd data={faqJsonLd} />}
    </>
  );
}
