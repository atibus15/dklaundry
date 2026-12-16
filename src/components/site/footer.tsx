import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import type { SettingsMap } from "@/lib/settings-schema";
import { facebookHref, messengerHref, telHref } from "@/lib/links";
import { formatPhMobile } from "@/lib/phone";
import { Logo } from "./logo";
import { MessengerIcon } from "./floating-contact";

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.68 5.68 0 1 0 4.91 5.63V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z" />
    </svg>
  );
}

export function SiteFooter({ settings, addressText }: { settings: SettingsMap; addressText: string }) {
  const b = settings.business;
  const year = new Date().getFullYear();
  const socials = [
    { href: facebookHref(b), label: `Facebook: ${b.facebookName}`, Icon: FacebookIcon },
    { href: messengerHref(b), label: "Messenger", Icon: MessengerIcon },
    ...(b.instagramUrl ? [{ href: b.instagramUrl, label: "Instagram", Icon: InstagramIcon }] : []),
    ...(b.tiktokUrl ? [{ href: b.tiktokUrl, label: "TikTok", Icon: TikTokIcon }] : []),
  ];

  return (
    <footer className="relative overflow-hidden bg-navy-900 text-slate-300">
      <div className="pointer-events-none absolute -top-40 -right-40 size-96 rounded-full bg-brand-400/10 blur-3xl" aria-hidden="true" />
      <div className="container-page relative grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo logoUrl={b.logoUrl} name={b.name} inverted size={64} />
          <p className="mt-4 text-sm text-slate-400">{b.tagline}</p>
          <ul className="mt-5 flex gap-2.5" aria-label="Social media">
            {socials.map(({ href, label, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-brand-400 hover:text-navy-900"
                >
                  <Icon className="size-5" />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold tracking-wider text-white uppercase">Services</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/services#wash-dry-fold">Wash, Dry &amp; Fold</Link></li>
            <li><Link className="hover:text-white" href="/services#ironing">Ironing</Link></li>
            <li><Link className="hover:text-white" href="/services#pickup-and-delivery">Pickup &amp; Delivery</Link></li>
            <li><Link className="hover:text-white" href="/#commercial">Commercial Laundry</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold tracking-wider text-white uppercase">Quick links</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/book">Book a Pickup</Link></li>
            <li><Link className="hover:text-white" href="/track">Track Your Order</Link></li>
            <li><Link className="hover:text-white" href="/about">About Us</Link></li>
            <li><Link className="hover:text-white" href="/contact">Contact</Link></li>
            <li><Link className="hover:text-white" href="/privacy">Privacy Notice</Link></li>
            <li><Link className="hover:text-white" href="/terms">Terms &amp; Conditions</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold tracking-wider text-white uppercase">Visit or call</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-300" aria-hidden="true" />
              <address className="not-italic">{addressText}</address>
            </li>
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 size-4 shrink-0 text-brand-300" aria-hidden="true" />
              <a className="hover:text-white" href={telHref(b.mobile)}>{formatPhMobile(b.mobile)}</a>
            </li>
            {b.email && (
              <li className="flex gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-brand-300" aria-hidden="true" />
                <a className="break-all hover:text-white" href={`mailto:${b.email}`}>{b.email}</a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {b.name}. All rights reserved.</p>
          <p>{b.municipality}, {b.province}, {b.country}</p>
        </div>
      </div>
    </footer>
  );
}
