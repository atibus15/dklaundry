import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/**
 * Client IP, honouring only as many proxy hops as configured
 * (TRUST_PROXY_HOPS) so clients cannot spoof X-Forwarded-For.
 */
export function clientIpFromHeaders(h: Headers): string {
  const hops = env.trustProxyHops;
  if (hops > 0) {
    const xff = h.get("x-forwarded-for");
    if (xff) {
      const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
      const ip = parts[parts.length - hops];
      if (ip) return ip;
    }
    const real = h.get("x-real-ip");
    if (real) return real;
  }
  return "local";
}

export async function getClientIp(): Promise<string> {
  return clientIpFromHeaders(await headers());
}

export async function getUserAgent(): Promise<string> {
  return ((await headers()).get("user-agent") || "").slice(0, 300);
}

/**
 * Reject cross-site POSTs to JSON route handlers (defence in depth on top of
 * SameSite cookies). Browsers always send Origin on cross-origin POSTs.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients / same-origin navigations
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
