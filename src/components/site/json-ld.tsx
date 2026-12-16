import type { SettingsMap } from "@/lib/settings-schema";
import { facebookHref } from "@/lib/links";
import { toE164 } from "@/lib/phone";
import { DAY_NAMES } from "@/lib/time";

/** Serialize JSON-LD safely inside a <script> tag. */
export function JsonLd({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function localBusinessJsonLd(settings: SettingsMap, siteUrl: string, serviceNames: string[]) {
  const b = settings.business;
  const h = settings.hours;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "DryCleaningOrLaundry",
    "@id": `${siteUrl}/#business`,
    name: b.name,
    slogan: b.tagline,
    url: siteUrl,
    telephone: toE164(b.mobile),
    priceRange: "₱",
    currenciesAccepted: "PHP",
    paymentAccepted: "Cash, GCash, Maya, Bank Transfer",
    address: {
      "@type": "PostalAddress",
      streetAddress: [b.street, b.barangay].filter(Boolean).join(", "),
      addressLocality: b.municipality,
      addressRegion: b.province,
      postalCode: b.postalCode,
      addressCountry: "PH",
    },
    geo: { "@type": "GeoCoordinates", latitude: b.latitude, longitude: b.longitude },
    hasMap: `https://www.google.com/maps/search/?api=1&query=${b.latitude},${b.longitude}`,
    areaServed: { "@type": "City", name: `${b.municipality}, ${b.province}` },
    sameAs: [facebookHref(b), b.instagramUrl, b.tiktokUrl].filter((u) => u && !u.includes("/search/")),
    makesOffer: serviceNames.map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
  };
  const logo = b.logoUrl || "/images/logo.png";
  data.logo = `${siteUrl}${logo}`;
  data.image = `${siteUrl}${settings.homepage.heroImageUrl || logo}`;
  if (b.email) data.email = b.email;
  if (h.configured) {
    data.openingHoursSpecification = h.days
      .filter((d) => !d.closed)
      .map((d) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: `https://schema.org/${DAY_NAMES[d.day]}`,
        opens: d.open,
        closes: d.close,
      }));
  }
  return data;
}
