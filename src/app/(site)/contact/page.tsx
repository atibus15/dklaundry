import { Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { ContactForm } from "@/components/site/contact-form";
import { MessengerIcon } from "@/components/site/floating-contact";
import { HoursList } from "@/components/site/hours";
import { PageHero } from "@/components/site/sections";
import { directionsUrl, mapsEmbedUrl, messengerHref, telHref } from "@/lib/links";
import { formatPhMobile } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { formatAddress } from "@/lib/settings";
import { getSiteData } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({
    title: "Contact Us",
    description: "Call, message or visit DoubleK Laundry Shop on EDSA Road, Centro, Santa Ana, Cagayan. Get directions and send us an inquiry.",
    path: "/contact",
  });
}

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const { subject } = await searchParams;
  const { settings } = await getSiteData();
  const b = settings.business;
  const phone = formatPhMobile(b.mobile);

  return (
    <>
      <PageHero eyebrow="Contact" title="We're here to help" lead="Call, message us on Facebook, visit the shop, or send us a message below." />
      <section className="pb-16">
        <div className="container-page grid gap-6 md:grid-cols-3">
          <a href={telHref(b.mobile)} className="card group flex items-center gap-4 p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <span className="flex size-12 items-center justify-center rounded-xl bg-navy-700 text-white"><Phone className="size-5" aria-hidden="true" /></span>
            <span>
              <span className="block text-sm text-slate-500">Call or text</span>
              <span className="block text-lg font-semibold text-navy-700">{phone}</span>
            </span>
          </a>
          <a href={messengerHref(b)} target="_blank" rel="noopener noreferrer" className="card group flex items-center gap-4 p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <span className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#00B2FF] to-[#006AFF] text-white"><MessengerIcon className="size-6" /></span>
            <span>
              <span className="block text-sm text-slate-500">Facebook Messenger</span>
              <span className="block text-lg font-semibold text-navy-700">{b.facebookName}</span>
            </span>
          </a>
          <a href={directionsUrl(b.latitude, b.longitude)} target="_blank" rel="noopener noreferrer" className="card group flex items-center gap-4 p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <span className="flex size-12 items-center justify-center rounded-xl bg-brand-400 text-navy-900"><Navigation className="size-5" aria-hidden="true" /></span>
            <span>
              <span className="block text-sm text-slate-500">Visit the shop</span>
              <span className="block text-lg font-semibold text-navy-700">Get Directions</span>
            </span>
          </a>
        </div>

        <div className="container-page mt-8 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="card p-6 sm:p-8">
            <h2 className="text-2xl font-bold">Send us a message</h2>
            <p className="mt-1 text-sm text-slate-600">For questions, commercial laundry quotes, or feedback. We reply by phone, SMS or email.</p>
            <ContactForm defaultSubject={subject?.slice(0, 150) ?? ""} />
          </div>
          <div className="flex flex-col gap-6">
            <div className="card overflow-hidden p-0">
              <iframe
                title={`Map showing ${b.name}`}
                src={mapsEmbedUrl(b.latitude, b.longitude)}
                className="h-72 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <div className="p-6">
                <div className="flex items-start gap-2 text-sm text-slate-700">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <address className="not-italic">{formatAddress(b)}</address>
                </div>
                {b.email && (
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                    <Mail className="size-4 text-brand-600" aria-hidden="true" /> <a href={`mailto:${b.email}`} className="hover:text-navy-700">{b.email}</a>
                  </p>
                )}
                <a href={directionsUrl(b.latitude, b.longitude)} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4 w-full">
                  <Navigation className="size-4" aria-hidden="true" /> Get Directions
                </a>
              </div>
            </div>
            <div className="card p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock className="size-5 text-brand-600" aria-hidden="true" /> Operating hours</h2>
              <HoursList hours={settings.hours} phoneDisplay={phone} className="mt-3" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
