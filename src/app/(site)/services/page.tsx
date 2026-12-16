import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Clock, Scale, Truck } from "lucide-react";
import { CtaBand, HowItWorks, PageHero } from "@/components/site/sections";
import { Icon } from "@/components/ui/icon";
import { formatPeso, toNumberOrNull } from "@/lib/money";
import { pageMetadata } from "@/lib/seo";
import { minimumText, PRICING_TYPE_LABELS, servicePriceText } from "@/lib/service-format";
import { getActiveAreas, getPublicServices, getSiteData } from "@/lib/site";

export async function generateMetadata() {
  return pageMetadata({
    title: "Laundry Services: Wash, Dry & Fold, Ironing, Pickup & Delivery",
    description:
      "Wash, dry and fold, ironing services, and laundry pickup and delivery in Santa Ana, Cagayan. See rates and turnaround times, and book online.",
    path: "/services",
  });
}

export default async function ServicesPage() {
  const [{ settings }, services, areas] = await Promise.all([getSiteData(), getPublicServices(), getActiveAreas()]);
  const p = settings.pricing;
  const feesConfigured = areas.some((a) => a.deliveryFee !== null || a.pickupFee !== null) || p.defaultDeliveryFee !== null;

  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Laundry services in Santa Ana, Cagayan"
        lead="Choose the service you need. Prices and turnaround times below are kept up to date by our team."
      />
      <section className="pb-8">
        <div className="container-page space-y-8">
          {services.map((s, idx) => {
            const price = servicePriceText(s);
            const min = minimumText(s);
            const isLogistics = !s.isBookable;
            return (
              <article id={s.slug} key={s.id} className="card scroll-mt-28 overflow-hidden">
                <div className={`grid gap-0 lg:grid-cols-[1.3fr_1fr] ${idx % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""}`}>
                  <div className="p-6 sm:p-10">
                    <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-300 to-brand-500 text-white shadow-soft">
                      <Icon name={s.icon} className="size-7" />
                    </span>
                    <h2 className="mt-6 text-2xl font-bold sm:text-3xl">{s.name}</h2>
                    <p className="mt-4 leading-relaxed text-slate-600">{s.description}</p>
                    {s.features.length > 0 && (
                      <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                        {s.features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-sm text-slate-700">
                            <CheckCircle2 className="size-4 shrink-0 text-brand-500" aria-hidden="true" /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex flex-col justify-between gap-6 bg-gradient-to-br from-brand-50 to-white p-6 sm:p-10">
                    {s.imageUrl && (
                      <div className="relative aspect-video overflow-hidden rounded-2xl">
                        <Image src={s.imageUrl} alt={s.name} fill sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" loading="lazy" />
                      </div>
                    )}
                    <dl className="space-y-4">
                      {isLogistics ? (
                        <>
                          <div className="flex items-start gap-3">
                            <Truck className="mt-0.5 size-5 text-brand-600" aria-hidden="true" />
                            <div>
                              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Fees</dt>
                              <dd className="mt-0.5 font-semibold text-navy-700">
                                {feesConfigured ? "Depends on your barangay (shown when booking)" : "Ask us for the fee in your area"}
                              </dd>
                            </div>
                          </div>
                          {p.freeDeliveryThreshold && (
                            <p className="rounded-xl bg-brand-100/70 px-4 py-3 text-sm text-navy-700">
                              Free delivery for orders of {formatPeso(p.freeDeliveryThreshold)} or more.
                            </p>
                          )}
                          <div>
                            <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Service areas</dt>
                            <dd className="mt-1.5 text-sm text-slate-700">
                              {areas.length > 0 ? (
                                <ul className="flex flex-wrap gap-1.5">
                                  {areas.map((a) => (
                                    <li key={a.id} className="rounded-full bg-white px-3 py-1 ring-1 ring-brand-200">
                                      {a.name}
                                      {toNumberOrNull(a.deliveryFee) !== null && (
                                        <span className="ml-1 text-slate-500">· {formatPeso(a.deliveryFee)}</span>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                "Coverage areas are being set up. Please contact us to check if we serve your barangay."
                              )}
                            </dd>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-start gap-3">
                            <Scale className="mt-0.5 size-5 text-brand-600" aria-hidden="true" />
                            <div>
                              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{PRICING_TYPE_LABELS[s.pricingType]}</dt>
                              <dd className="mt-0.5 font-display text-2xl font-bold text-navy-700">{price ?? "Ask for current rates"}</dd>
                              {min && <dd className="text-sm text-slate-500">{min}</dd>}
                            </div>
                          </div>
                          <div className="flex items-start gap-3">
                            <Clock className="mt-0.5 size-5 text-brand-600" aria-hidden="true" />
                            <div>
                              <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Turnaround</dt>
                              <dd className="mt-0.5 font-semibold text-navy-700">{s.turnaround || "Confirmed when you book"}</dd>
                            </div>
                          </div>
                        </>
                      )}
                    </dl>
                    <Link href={isLogistics ? "/book" : `/book?service=${s.slug}`} className="btn btn-primary btn-lg w-full">
                      {isLogistics ? "Book a pickup" : `Book ${s.name}`}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
          <p className="text-center text-sm text-slate-500">{p.pricingNote}</p>
        </div>
      </section>
      <HowItWorks />
      <CtaBand settings={settings} />
    </>
  );
}
