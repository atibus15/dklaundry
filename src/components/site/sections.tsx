import Image from "next/image";
import Link from "next/link";
import type { Faq, Promotion, Service, Testimonial } from "@prisma/client";
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Quote,
  Sparkles,
  Star,
  Tag,
  Truck,
  WashingMachine,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { directionsUrl, facebookHref, mapsEmbedUrl, messengerHref, telHref } from "@/lib/links";
import { formatPeso, toNumber, toNumberOrNull } from "@/lib/money";
import { formatPhMobile } from "@/lib/phone";
import { minimumText, servicePriceText } from "@/lib/service-format";
import type { SettingsMap } from "@/lib/settings-schema";
import { formatDate } from "@/lib/time";
import { MessengerIcon } from "./floating-contact";
import { HoursList } from "./hours";
import { LaundryIllustration } from "./illustration";

function SectionHeading({ eyebrow, title, lead, center = false }: { eyebrow: string; title: string; lead?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="section-title mt-4">{title}</h2>
      {lead && <p className={center ? "section-lead mx-auto" : "section-lead"}>{lead}</p>}
    </div>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────

export function Hero({ settings }: { settings: SettingsMap }) {
  const h = settings.homepage;
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
      <div className="pointer-events-none absolute -top-24 -left-24 size-[28rem] rounded-full bg-brand-200/40 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute top-40 -right-32 size-[24rem] rounded-full bg-sky-100 blur-3xl" aria-hidden="true" />
      <div className="container-page relative grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24">
        <div className="animate-fade-up">
          <span className="eyebrow">
            <MapPin className="size-3.5" aria-hidden="true" /> {h.heroEyebrow}
          </span>
          <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold sm:text-5xl lg:text-6xl">
            {h.heroTitle.split(",").length > 1 ? (
              <>
                {h.heroTitle.split(",")[0]},
                <span className="block bg-gradient-to-r from-brand-500 to-navy-700 bg-clip-text text-transparent">
                  {h.heroTitle.split(",").slice(1).join(",").trim()}
                </span>
              </>
            ) : (
              h.heroTitle
            )}
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">{h.heroSubtitle}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/book" className="btn btn-primary btn-lg">
              <CalendarCheck className="size-5" aria-hidden="true" /> Book a Pickup
            </Link>
            <Link href="/services" className="btn btn-outline btn-lg">
              View Services <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
            <li className="flex items-center gap-2"><Sparkles className="size-4 text-brand-500" aria-hidden="true" /> No account needed</li>
            <li className="flex items-center gap-2"><Truck className="size-4 text-brand-500" aria-hidden="true" /> Pickup &amp; delivery</li>
            <li className="flex items-center gap-2"><MapPin className="size-4 text-brand-500" aria-hidden="true" /> Track your order online</li>
          </ul>
        </div>
        <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
          {h.heroImageUrl ? (
            <div className="relative aspect-[4/3.4] overflow-hidden rounded-[2rem] shadow-lift ring-1 ring-black/5">
              <Image src={h.heroImageUrl} alt={`${settings.business.name} laundry service`} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          ) : (
            <LaundryIllustration className="animate-float drop-shadow-xl" />
          )}
          <div className="absolute -bottom-4 left-2 hidden items-center gap-3 rounded-2xl bg-white/95 p-3.5 pr-5 shadow-lift ring-1 ring-slate-100 backdrop-blur sm:flex">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <WashingMachine className="size-5" aria-hidden="true" />
            </span>
            <span className="text-sm">
              <span className="block font-semibold text-navy-700">{settings.business.tagline}</span>
              <span className="text-slate-500">{settings.business.municipality}, {settings.business.province}</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Intro ────────────────────────────────────────────────────────────

export function Intro({ settings }: { settings: SettingsMap }) {
  const h = settings.homepage;
  return (
    <section className="py-12 sm:py-16">
      <div className="container-page">
        <div className="card grid gap-6 bg-gradient-to-br from-white to-brand-50/60 p-6 sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">{h.introTitle}</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-slate-600">{h.introText}</p>
          </div>
          <Link href="/about" className="btn btn-navy self-start md:self-center">
            About us <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ─── Services ─────────────────────────────────────────────────────────

export function ServiceCards({ services }: { services: Service[] }) {
  return (
    <section className="section bg-brand-50/50" id="services">
      <div className="container-page">
        <SectionHeading
          center
          eyebrow="Our services"
          title="Everything your laundry needs"
          lead="From everyday clothes to crisp office wear, we handle the washing, drying, folding and ironing."
        />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {services.map((s, i) => {
            const price = servicePriceText(s);
            return (
              <article
                key={s.id}
                className="card group flex flex-col p-7 transition duration-300 hover:-translate-y-1 hover:shadow-lift"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-300 to-brand-500 text-white shadow-soft">
                  <Icon name={s.icon} className="size-7" />
                </span>
                <h3 className="mt-6 text-xl font-semibold">{s.name}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-600">{s.shortDescription}</p>
                <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <span className="text-sm font-semibold text-navy-700">{price ?? "Rates on request"}</span>
                  <Link href={`/services#${s.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-navy-700">
                    Details <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─── How it works ─────────────────────────────────────────────────────

const STEPS = [
  { title: "Schedule your pickup", text: "Book online in a minute. Choose your services, date and time.", icon: "calendar" },
  { title: "We collect your laundry", text: "We pick up your laundry at your doorstep, or you can drop it off at the shop.", icon: "truck" },
  { title: "We wash, dry, fold or iron", text: "Your clothes are cleaned and finished the way you asked.", icon: "washing-machine" },
  { title: "We deliver fresh laundry", text: "Clean, fresh laundry is delivered back to you, ready to wear.", icon: "sparkles" },
];

export function HowItWorks() {
  return (
    <section className="section" id="how-it-works">
      <div className="container-page">
        <SectionHeading center eyebrow="How it works" title="Fresh laundry in four simple steps" />
        <ol className="relative mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="absolute top-8 right-[12%] left-[12%] hidden h-0.5 bg-gradient-to-r from-brand-200 via-brand-400 to-brand-200 lg:block" aria-hidden="true" />
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative text-center">
              <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-lift ring-1 ring-brand-100">
                <Icon name={step.icon} className="size-7" />
                <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-navy-700 text-xs font-bold text-white">
                  {i + 1}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600">{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 text-center">
          <Link href="/book" className="btn btn-primary btn-lg">
            Schedule a pickup <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ─── Why choose ───────────────────────────────────────────────────────

export function WhyChoose({ settings }: { settings: SettingsMap }) {
  const items = settings.homepage.whyChoose;
  if (items.length === 0) return null;
  return (
    <section className="section relative overflow-hidden bg-navy-700 text-white">
      <div className="pointer-events-none absolute -right-20 -bottom-32 size-[30rem] rounded-full bg-brand-400/20 blur-3xl" aria-hidden="true" />
      <div className="container-page relative">
        <div className="max-w-2xl">
          <span className="eyebrow bg-white/10 text-brand-200">Why choose DoubleK</span>
          <h2 className="section-title mt-4 text-white">Laundry made simple, so you have more time for life</h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:bg-white/10">
              <span className="flex size-12 items-center justify-center rounded-xl bg-brand-400 text-navy-900">
                <Icon name={item.icon} className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Pricing ──────────────────────────────────────────────────────────

export function Pricing({
  services,
  settings,
  promotions,
}: {
  services: Service[];
  settings: SettingsMap;
  promotions: Promotion[];
}) {
  const p = settings.pricing;
  const anyPrice = services.some((s) => toNumberOrNull(s.price) !== null);
  return (
    <section className="section" id="pricing">
      <div className="container-page">
        <SectionHeading center eyebrow="Pricing" title="Simple, transparent rates" lead={p.pricingNote} />

        {promotions.length > 0 && (
          <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-3">
            {promotions.map((promo) => (
              <div key={promo.id} className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
                <Tag className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-navy-700">
                    {promo.title}{" "}
                    <span className="text-brand-700">
                      ({promo.discountType === "PERCENT" ? `${toNumber(promo.value)}% off` : `${formatPeso(promo.value)} off`})
                    </span>
                  </p>
                  {promo.description && <p className="mt-0.5 text-slate-600">{promo.description}</p>}
                  <p className="mt-1 text-xs text-slate-500">
                    {promo.code && <>Use code <strong className="font-mono text-navy-700">{promo.code}</strong>. </>}
                    {promo.minSubtotal && <>Minimum {formatPeso(promo.minSubtotal)}. </>}
                    {promo.endsAt && <>Valid until {formatDate(promo.endsAt)}.</>}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
          {services.map((s) => {
            const price = servicePriceText(s);
            const min = minimumText(s);
            const isLogistics = !s.isBookable;
            return (
              <div key={s.id} className="card flex flex-col p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                    <Icon name={s.icon} className="size-5" />
                  </span>
                  <h3 className="text-base font-semibold">{s.name}</h3>
                </div>
                {isLogistics ? (
                  <div className="mt-5 flex-1">
                    <p className="font-display text-2xl font-bold text-navy-700">
                      {p.defaultDeliveryFee !== null || p.defaultPickupFee !== null ? "Per barangay" : "By location"}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      Pickup and delivery fees depend on your barangay and are shown when you book.
                      {p.freeDeliveryThreshold ? ` Free delivery for orders of ${formatPeso(p.freeDeliveryThreshold)} or more.` : ""}
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 flex-1">
                    <p className="font-display text-2xl font-bold text-navy-700">{price ?? "Ask for rates"}</p>
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
                      {min && <li>{min}</li>}
                      {s.turnaround && (
                        <li className="flex items-center gap-1.5">
                          <Clock className="size-4 text-brand-500" aria-hidden="true" /> {s.turnaround}
                        </li>
                      )}
                      {!price && <li>Call or message us for our current rates.</li>}
                    </ul>
                  </div>
                )}
                <Link href={isLogistics ? "/book" : `/book?service=${s.slug}`} className="btn btn-outline mt-6 w-full">
                  Book now
                </Link>
              </div>
            );
          })}
        </div>
        {!anyPrice && (
          <p className="mt-6 text-center text-sm text-slate-500">
            Our current rates are available by phone or Messenger. You can still book online: we confirm the price after weighing your laundry.
          </p>
        )}
      </div>
    </section>
  );
}

// ─── Commercial ───────────────────────────────────────────────────────

export function Commercial({ settings }: { settings: SettingsMap }) {
  const h = settings.homepage;
  const b = settings.business;
  return (
    <section className="section bg-gradient-to-br from-brand-50 to-white" id="commercial">
      <div className="container-page grid items-center gap-10 lg:grid-cols-2">
        <div className="order-2 lg:order-1">
          {h.commercialImageUrl ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-lift">
              <Image src={h.commercialImageUrl} alt="Commercial laundry service" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" loading="lazy" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: "hotel", label: h.commercialSegments[0] ?? "Hotels" },
                { icon: "leaf", label: h.commercialSegments[1] ?? "Resorts" },
                { icon: "utensils", label: h.commercialSegments[2] ?? "Restaurants" },
                { icon: "building", label: h.commercialSegments[3] ?? "Local businesses" },
              ].map((seg, i) => (
                <div key={seg.label} className={`card flex flex-col items-start gap-4 p-6 ${i % 2 === 1 ? "translate-y-6" : ""}`}>
                  <span className="flex size-12 items-center justify-center rounded-xl bg-navy-700 text-white">
                    <Icon name={seg.icon} className="size-6" />
                  </span>
                  <span className="font-display font-semibold text-navy-700">{seg.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="order-1 lg:order-2">
          <span className="eyebrow">Commercial laundry</span>
          <h2 className="section-title mt-4">{h.commercialTitle}</h2>
          <p className="section-lead">{h.commercialText}</p>
          {h.commercialSegments.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {h.commercialSegments.map((s) => (
                <li key={s} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-navy-700 ring-1 ring-brand-200">{s}</li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/contact?subject=Commercial%20laundry%20inquiry" className="btn btn-navy btn-lg">Request a quote</Link>
            <a href={telHref(b.mobile)} className="btn btn-outline btn-lg">
              <Phone className="size-4" aria-hidden="true" /> {formatPhMobile(b.mobile)}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Testimonials ─────────────────────────────────────────────────────

export function Testimonials({ testimonials, settings }: { testimonials: Testimonial[]; settings: SettingsMap }) {
  return (
    <section className="section" id="testimonials">
      <div className="container-page">
        <SectionHeading center eyebrow="Testimonials" title="What our customers say" />
        {testimonials.length > 0 ? (
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="card relative flex flex-col p-7">
                <Quote className="absolute top-6 right-6 size-8 text-brand-100" aria-hidden="true" />
                {t.rating ? (
                  <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} className={`size-4 ${i < t.rating! ? "fill-amber-400 text-amber-400" : "text-slate-200"}`} aria-hidden="true" />
                    ))}
                  </div>
                ) : null}
                <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-slate-700">“{t.content}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-brand-100 font-semibold text-navy-700">
                    {t.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-sm">
                    <span className="block font-semibold text-navy-700">{t.name}</span>
                    {t.location && <span className="text-slate-500">{t.location}</span>}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="card mx-auto mt-10 max-w-xl p-8 text-center">
            <p className="text-slate-600">Customer reviews will appear here. Have you used our service? We would love to hear from you.</p>
            <a href={facebookHref(settings.business)} target="_blank" rel="noopener noreferrer" className="btn btn-outline mt-5">
              Leave a review on Facebook
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

// ─── FAQ ──────────────────────────────────────────────────────────────

export function FaqSection({ faqs }: { faqs: Faq[] }) {
  if (faqs.length === 0) return null;
  return (
    <section className="section bg-brand-50/50" id="faq">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <SectionHeading eyebrow="FAQ" title="Frequently asked questions" lead="Can't find your answer? Call or message us anytime." />
        <div className="space-y-3">
          {faqs.map((f) => (
            <details key={f.id} className="group card overflow-hidden p-0 open:shadow-lift">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-semibold text-navy-700 [&::-webkit-details-marker]:hidden">
                {f.question}
                <ChevronDown className="size-5 shrink-0 text-brand-600 transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="px-6 pb-5 text-sm leading-relaxed whitespace-pre-line text-slate-600">{f.answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Location, hours, contact ─────────────────────────────────────────

export function LocationSection({ settings, addressText }: { settings: SettingsMap; addressText: string }) {
  const b = settings.business;
  return (
    <section className="section" id="location">
      <div className="container-page">
        <SectionHeading eyebrow="Visit us" title="Location & operating hours" />
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="card overflow-hidden p-0">
            <iframe
              title={`Map showing ${b.name}`}
              src={mapsEmbedUrl(b.latitude, b.longitude)}
              className="h-80 w-full border-0 sm:h-full sm:min-h-[420px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          <div className="flex flex-col gap-6">
            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-lg font-semibold"><MapPin className="size-5 text-brand-600" aria-hidden="true" /> Address</h3>
              <address className="mt-3 text-sm leading-relaxed text-slate-600 not-italic">{addressText}</address>
              <a href={directionsUrl(b.latitude, b.longitude)} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-5 w-full">
                <Navigation className="size-4" aria-hidden="true" /> Get Directions
              </a>
            </div>
            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-lg font-semibold"><Clock className="size-5 text-brand-600" aria-hidden="true" /> Operating hours</h3>
              <HoursList hours={settings.hours} phoneDisplay={formatPhMobile(b.mobile)} className="mt-3" />
            </div>
            <div className="card p-6">
              <h3 className="text-lg font-semibold">Contact us</h3>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <a href={telHref(b.mobile)} className="btn btn-navy"><Phone className="size-4" aria-hidden="true" /> {formatPhMobile(b.mobile)}</a>
                <a href={messengerHref(b)} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                  <MessengerIcon className="size-4 text-[#0084FF]" /> Messenger
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── CTA band ─────────────────────────────────────────────────────────

export function CtaBand({ settings }: { settings: SettingsMap }) {
  return (
    <section className="pb-20">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-400 via-brand-500 to-navy-700 px-6 py-12 text-center shadow-lift sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -top-10 -left-10 size-48 rounded-full bg-white/20 blur-2xl" aria-hidden="true" />
          <h2 className="relative text-3xl font-bold text-white sm:text-4xl">{settings.business.tagline}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-brand-50">Book your laundry pickup today. It only takes a minute.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/book" className="btn btn-lg bg-white text-navy-700 shadow-soft hover:bg-brand-50">Book Now</Link>
            <Link href="/track" className="btn btn-lg border border-white/40 text-white hover:bg-white/10">Track an order</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PageHero({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white">
      <div className="pointer-events-none absolute -top-24 right-0 size-80 rounded-full bg-brand-200/40 blur-3xl" aria-hidden="true" />
      <div className="container-page relative py-14 sm:py-20">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold sm:text-5xl">{title}</h1>
        {lead && <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">{lead}</p>}
      </div>
    </section>
  );
}
