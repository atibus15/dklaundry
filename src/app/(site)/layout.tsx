import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { FloatingContact } from "@/components/site/floating-contact";
import { GoogleAnalytics } from "@/components/site/analytics";
import { JsonLd, localBusinessJsonLd } from "@/components/site/json-ld";
import { env } from "@/lib/env";
import { messengerHref, telHref } from "@/lib/links";
import { formatPhMobile } from "@/lib/phone";
import { formatAddress } from "@/lib/settings";
import { getPublicServices, getSiteData } from "@/lib/site";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ settings }, services] = await Promise.all([getSiteData(), getPublicServices()]);
  const b = settings.business;
  const gaId = settings.seo.gaMeasurementId || env.gaMeasurementId;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <SiteHeader
        logoUrl={b.logoUrl}
        businessName={b.name}
        phoneDisplay={formatPhMobile(b.mobile)}
        phoneHref={telHref(b.mobile)}
        announcement={settings.homepage.announcement}
      />
      <main id="main">{children}</main>
      <SiteFooter settings={settings} addressText={formatAddress(b)} />
      <FloatingContact phoneHref={telHref(b.mobile)} messengerHref={messengerHref(b)} />
      <JsonLd data={localBusinessJsonLd(settings, env.siteUrl, services.map((s) => s.name))} />
      <GoogleAnalytics measurementId={gaId} />
    </>
  );
}
