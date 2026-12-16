"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Menu, Phone, X } from "lucide-react";
import { Logo } from "./logo";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/track", label: "Track Order" },
];

export function SiteHeader({
  logoUrl,
  businessName,
  phoneDisplay,
  phoneHref,
  announcement,
}: {
  logoUrl: string;
  businessName: string;
  phoneDisplay: string;
  phoneHref: string;
  announcement?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40">
      {announcement && (
        <div className="bg-navy-700 px-4 py-2 text-center text-xs font-medium text-white sm:text-sm">{announcement}</div>
      )}
      <div
        className={clsx(
          "border-b transition-colors duration-300",
          scrolled || open ? "border-slate-200/80 bg-white/95 backdrop-blur" : "border-transparent bg-white/70 backdrop-blur-sm",
        )}
      >
        <nav className="container-page flex h-16 items-center justify-between gap-4 sm:h-[72px]" aria-label="Main">
          <Link href="/" className="shrink-0 rounded-lg" aria-label={`${businessName} home`}>
            <Logo logoUrl={logoUrl} name={businessName} size={52} priority />
          </Link>

          <ul className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={clsx(
                    "rounded-full px-3.5 py-2 text-sm font-medium transition",
                    isActive(item.href) ? "bg-brand-50 text-navy-700" : "text-slate-600 hover:text-navy-700",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <a href={phoneHref} className="hidden items-center gap-2 text-sm font-semibold text-navy-700 xl:flex">
              <Phone className="size-4 text-brand-600" aria-hidden="true" />
              {phoneDisplay}
            </a>
            <Link href="/book" className="btn btn-primary hidden sm:inline-flex">
              Book Now
            </Link>
            <button
              type="button"
              className="btn btn-ghost px-2.5 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </nav>

        <div id="mobile-nav" hidden={!open} className="border-t border-slate-100 bg-white lg:hidden">
          <ul className="container-page flex flex-col gap-1 py-3">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={clsx(
                    "block rounded-xl px-4 py-3 text-base font-medium",
                    isActive(item.href) ? "bg-brand-50 text-navy-700" : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mt-2 grid grid-cols-2 gap-2">
              <a href={phoneHref} className="btn btn-outline">
                <Phone className="size-4" aria-hidden="true" /> Call
              </a>
              <Link href="/book" className="btn btn-primary">
                Book Now
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </header>
  );
}
