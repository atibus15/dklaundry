import { normalizePhMobile, toE164 } from "./phone";

/** URL builders shared by server and client components. */
export function telHref(mobile: string): string {
  return `tel:${toE164(mobile)}`;
}

export function smsHref(mobile: string, body?: string): string {
  const n = normalizePhMobile(mobile) ?? mobile;
  return `sms:${n}${body ? `?body=${encodeURIComponent(body)}` : ""}`;
}

export function mapsEmbedUrl(lat: number, lng: number, zoom = 17): string {
  return `https://www.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}

export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function mapsPlaceUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Facebook page link: configured URL, or a search for the page name. */
export function facebookHref(b: { facebookUrl: string; facebookName: string }): string {
  if (b.facebookUrl) return b.facebookUrl;
  return `https://www.facebook.com/search/top?q=${encodeURIComponent(b.facebookName)}`;
}

/** Messenger link: configured m.me URL, otherwise the Facebook page. */
export function messengerHref(b: { messengerUrl: string; facebookUrl: string; facebookName: string }): string {
  return b.messengerUrl || facebookHref(b);
}
