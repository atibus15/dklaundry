import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { env } from "@/lib/env";
import { getAllSettings } from "@/lib/settings";
import "./globals.css";

// Every page reads live settings from the database.
export const dynamic = "force-dynamic";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { seo, business } = await getAllSettings();
  const verification = seo.googleVerification || env.googleSiteVerification;
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: seo.metaTitle, template: `%s | ${business.name}` },
    description: seo.metaDescription,
    keywords: seo.keywords,
    applicationName: business.name,
    formatDetection: { telephone: true, address: true },
    verification: verification ? { google: verification } : undefined,
    other: seo.facebookAppId ? { "fb:app_id": seo.facebookAppId } : undefined,
  };
}

export const viewport: Viewport = {
  themeColor: "#0C4A6E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH" className={`${inter.variable} ${poppins.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
