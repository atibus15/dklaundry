import Image from "next/image";
import Link from "next/link";
import { MapPin, Users } from "lucide-react";
import { CtaBand, PageHero } from "@/components/site/sections";
import { LaundryIllustration } from "@/components/site/illustration";
import { Icon } from "@/components/ui/icon";
import { pageMetadata } from "@/lib/seo";
import { formatAddress } from "@/lib/settings";
import { getSiteData } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({
    title: "About Us",
    description: "DoubleK Laundry Shop is a local laundry business in Centro, Santa Ana, Cagayan committed to cleanliness, quality, affordability and convenience.",
    path: "/about",
  });
}

const CUSTOMERS = ["Households", "Working professionals", "Students", "Hotels", "Resorts", "Restaurants", "Local businesses"];

export default async function AboutPage() {
  const { settings } = await getSiteData();
  const h = settings.homepage;
  const b = settings.business;

  return (
    <>
      <PageHero eyebrow="About us" title={h.aboutTitle} lead={b.tagline} />
      <section className="pb-16">
        <div className="container-page grid items-start gap-12 lg:grid-cols-2">
          <div className="prose-plain text-base text-slate-700 sm:text-lg">
            {h.aboutText.split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
            <p className="flex items-start gap-2 text-base text-slate-600">
              <MapPin className="mt-1 size-5 shrink-0 text-brand-600" aria-hidden="true" /> {formatAddress(b)}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/book" className="btn btn-primary btn-lg">Book a Pickup</Link>
              <Link href="/contact" className="btn btn-outline btn-lg">Contact us</Link>
            </div>
          </div>
          <div>
            {h.aboutImageUrl ? (
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-lift">
                <Image src={h.aboutImageUrl} alt={`${b.name} shop`} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
              </div>
            ) : (
              <LaundryIllustration />
            )}
          </div>
        </div>
      </section>

      {h.aboutValues.length > 0 && (
        <section className="section bg-brand-50/50">
          <div className="container-page">
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow">What we stand for</span>
              <h2 className="section-title mt-4">Our commitment to you</h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {h.aboutValues.map((v) => (
                <div key={v.title} className="card p-6 text-center">
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                    <Icon name={v.icon} className="size-7" />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{v.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{v.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container-page">
          <div className="card flex flex-col gap-6 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-navy-700 text-white">
                <Users className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-2xl font-bold">Who we serve</h2>
                <p className="mt-1 text-slate-600">Laundry care for the whole community in Santa Ana.</p>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2">
              {CUSTOMERS.map((c) => (
                <li key={c} className="rounded-full bg-brand-50 px-4 py-2 text-sm font-medium text-navy-700 ring-1 ring-brand-200">{c}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      <CtaBand settings={settings} />
    </>
  );
}
