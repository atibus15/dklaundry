import "server-only";
import type { Metadata } from "next";
import { env } from "./env";
import { getAllSettings } from "./settings";

/** Page metadata with canonical URL, Open Graph and Twitter cards. */
export async function pageMetadata(opts: { title?: string; description?: string; path: string; noIndex?: boolean }): Promise<Metadata> {
  const { seo, business } = await getAllSettings();
  const title = opts.title ? `${opts.title} | ${business.name}` : seo.metaTitle;
  const description = opts.description || seo.metaDescription;
  const url = `${env.siteUrl}${opts.path === "/" ? "" : opts.path}` || env.siteUrl;
  // A page-level `openGraph` object replaces the root one entirely, which drops the
  // file-based src/app/opengraph-image.tsx. Reference it explicitly (absolute URL,
  // as Facebook/Messenger require) unless the admin set a custom image.
  const images = seo.ogImageUrl
    ? [{ url: seo.ogImageUrl, alt: business.name }]
    : [{ url: `${env.siteUrl}/opengraph-image`, width: 1200, height: 630, alt: business.name, type: "image/png" }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_PH",
      url,
      siteName: business.name,
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    robots: opts.noIndex ? { index: false, follow: false } : undefined,
  };
}
