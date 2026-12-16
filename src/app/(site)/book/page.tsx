import { Phone, ShieldCheck } from "lucide-react";
import { BookingForm, type BookingFormData } from "@/components/site/booking-form";
import { PageHero } from "@/components/site/sections";
import { prisma } from "@/lib/db";
import { telHref } from "@/lib/links";
import { toNumberOrNull } from "@/lib/money";
import { slotLabel } from "@/lib/orders";
import { formatPhMobile } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { getSiteData } from "@/lib/site";
import { addDays, manilaDateString } from "@/lib/time";

export async function generateMetadata() {
  return pageMetadata({
    title: "Book a Laundry Pickup",
    description: "Book laundry pickup and delivery in Santa Ana, Cagayan online. No account needed. Get a booking reference instantly.",
    path: "/book",
  });
}

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service: preselect } = await searchParams;
  const { settings } = await getSiteData();
  const [services, areas, slots] = await Promise.all([
    prisma.service.findMany({ where: { isActive: true, isBookable: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.serviceArea.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.timeSlot.findMany({ where: { isActive: true, type: { in: ["PICKUP", "BOTH"] } }, orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }] }),
  ]);
  const p = settings.pricing;
  const today = manilaDateString();
  const b = settings.business;

  const data: BookingFormData = {
    services: services.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      shortDescription: s.shortDescription,
      icon: s.icon,
      pricingType: s.pricingType,
      price: toNumberOrNull(s.price),
      unitLabel: s.unitLabel,
      minimumKg: toNumberOrNull(s.minimumKg),
      kgPerLoad: toNumberOrNull(s.kgPerLoad),
      turnaround: s.turnaround,
    })),
    areas: areas.map((a) => ({ id: a.id, name: a.name, pickupFee: toNumberOrNull(a.pickupFee), deliveryFee: toNumberOrNull(a.deliveryFee) })),
    slots: slots.map((s) => ({ id: s.id, label: slotLabel(s), daysOfWeek: s.daysOfWeek })),
    pricing: {
      defaultPickupFee: p.defaultPickupFee,
      defaultDeliveryFee: p.defaultDeliveryFee,
      freeDeliveryThreshold: p.freeDeliveryThreshold,
      freeThresholdAppliesToPickup: p.freeThresholdAppliesToPickup,
      note: p.pricingNote,
    },
    closedDays: settings.hours.configured ? [0, 1, 2, 3, 4, 5, 6].filter((d) => !settings.hours.days.some((x) => x.day === d && !x.closed)) : [],
    minDate: addDays(today, p.minBookingLeadDays),
    maxDate: addDays(today, p.maxBookingAdvanceDays),
    preselectSlug: preselect ?? null,
  };

  return (
    <>
      <PageHero
        eyebrow="Online booking"
        title="Book a laundry pickup"
        lead="Fill in the form below. No account needed. You will get a booking reference number right away, and we will contact you to confirm."
      />
      <section className="pb-20">
        <div className="container-page">
          {!p.acceptingOnlineBookings || services.length === 0 ? (
            <div className="card mx-auto max-w-xl p-8 text-center">
              <h2 className="text-xl font-semibold">Online booking is temporarily unavailable</h2>
              <p className="mt-2 text-slate-600">Please call or message us to book your laundry.</p>
              <a href={telHref(b.mobile)} className="btn btn-primary mt-6">
                <Phone className="size-4" aria-hidden="true" /> {formatPhMobile(b.mobile)}
              </a>
            </div>
          ) : (
            <BookingForm data={data} />
          )}
          <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-slate-500">
            <ShieldCheck className="size-4 text-brand-600" aria-hidden="true" />
            Your details are used only to process your laundry order, in line with the Data Privacy Act of 2012.
          </p>
        </div>
      </section>
    </>
  );
}
