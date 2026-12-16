import "server-only";

/** Server-side environment access with sane defaults and validation. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  get siteUrl(): string {
    return (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  },
  get authSecret(): string {
    const secret = required("AUTH_SECRET");
    if (secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters long");
    return secret;
  },
  get cookieSecure(): boolean {
    if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE !== "false";
    return process.env.NODE_ENV === "production";
  },
  get uploadDir(): string {
    return process.env.UPLOAD_DIR || "./uploads";
  },
  get trustProxyHops(): number {
    const n = Number(process.env.TRUST_PROXY_HOPS ?? "1");
    return Number.isFinite(n) && n >= 0 ? n : 1;
  },
  get smtp() {
    return {
      host: process.env.SMTP_HOST || "",
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      user: process.env.SMTP_USER || "",
      password: process.env.SMTP_PASSWORD || "",
      from: process.env.SMTP_FROM || "DoubleK Laundry Shop <no-reply@localhost>",
    };
  },
  get adminNotifyEmail(): string {
    return process.env.ADMIN_NOTIFY_EMAIL || "";
  },
  get gaMeasurementId(): string {
    return process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
  },
  get googleSiteVerification(): string {
    return process.env.GOOGLE_SITE_VERIFICATION || "";
  },
};
