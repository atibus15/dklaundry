import { z } from "zod";

/**
 * Settings are stored as JSON rows (Setting.key → value) and validated with
 * these schemas on read and write. Defaults contain only facts supplied by
 * the business; everything else (hours, fees, coverage) starts empty.
 */
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour)");
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\//i.test(v) || v.startsWith("/"), "Must be a full URL (https://…)")
  .default("");

export const businessSchema = z.object({
  name: z.string().trim().min(1).max(120).default("DoubleK Laundry Shop"),
  tagline: z.string().trim().max(200).default("Fresh Clothes. More Time for Life."),
  street: z.string().trim().max(200).default("EDSA Road"),
  barangay: z.string().trim().max(120).default("Centro"),
  municipality: z.string().trim().max(120).default("Santa Ana"),
  province: z.string().trim().max(120).default("Cagayan"),
  postalCode: z.string().trim().max(10).default("3514"),
  country: z.string().trim().max(80).default("Philippines"),
  latitude: z.coerce.number().min(-90).max(90).default(18.450295),
  longitude: z.coerce.number().min(-180).max(180).default(122.140717),
  mobile: z.string().trim().max(30).default("09957728535"),
  altPhone: z.string().trim().max(30).default(""),
  email: z.string().trim().max(200).default(""),
  facebookName: z.string().trim().max(120).default("Double K Laundry Services"),
  facebookUrl: optionalUrl,
  messengerUrl: optionalUrl,
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  logoUrl: z.string().trim().max(500).default(""),
});
export type BusinessSettings = z.infer<typeof businessSchema>;

export const dayHoursSchema = z.object({
  day: z.number().int().min(0).max(6),
  closed: z.boolean().default(false),
  open: hhmm.default("08:00"),
  close: hhmm.default("17:00"),
});

export const hoursSchema = z.object({
  /** false until the owner configures hours; the site then says "call us". */
  configured: z.boolean().default(false),
  days: z.array(dayHoursSchema).default([]),
  note: z.string().trim().max(300).default(""),
});
export type HoursSettings = z.infer<typeof hoursSchema>;

const featureItem = z.object({
  title: z.string().trim().min(1).max(80),
  text: z.string().trim().max(300),
  icon: z.string().trim().max(40).default("sparkles"),
});

export const homepageSchema = z.object({
  announcement: z.string().trim().max(200).default(""),
  heroEyebrow: z.string().trim().max(80).default("Laundry service in Santa Ana, Cagayan"),
  heroTitle: z.string().trim().min(1).max(120).default("Fresh Laundry, Delivered to Your Door."),
  heroSubtitle: z
    .string()
    .trim()
    .max(400)
    .default(
      "DoubleK Laundry Shop washes, dries, folds and irons your clothes so you can spend your time on what matters. Book a pickup online in a minute. No account needed.",
    ),
  heroImageUrl: z.string().trim().max(500).default(""),
  introTitle: z.string().trim().max(120).default("Your neighborhood laundry in Centro, Santa Ana"),
  introText: z
    .string()
    .trim()
    .max(1200)
    .default(
      "DoubleK Laundry Shop is a local laundry business on EDSA Road, Centro, Santa Ana, Cagayan. We offer wash, dry and fold, ironing, and pickup and delivery for households, working professionals, students and local businesses.",
    ),
  whyChoose: z.array(featureItem).max(8).default([
    {
      title: "Book online in minutes",
      text: "Schedule a pickup from your phone. No account or app needed.",
      icon: "smartphone",
    },
    {
      title: "Doorstep pickup & delivery",
      text: "We collect and return your laundry within our service areas in Santa Ana.",
      icon: "truck",
    },
    {
      title: "Track every order",
      text: "Follow your laundry from pickup to delivery with your reference number.",
      icon: "map-pin",
    },
    {
      title: "Proudly local",
      text: "A Santa Ana business, located on EDSA Road in Centro.",
      icon: "heart-handshake",
    },
  ]),
  commercialTitle: z.string().trim().max(120).default("Laundry for hotels, resorts, restaurants and businesses"),
  commercialText: z
    .string()
    .trim()
    .max(1200)
    .default(
      "Running a hotel, resort, restaurant or local business in Santa Ana? Talk to us about recurring pickups for linens, towels, uniforms and table cloths. Contact us for a quote tailored to your volume and schedule.",
    ),
  commercialSegments: z.array(z.string().trim().min(1).max(60)).max(10).default(["Hotels", "Resorts", "Restaurants", "Local businesses"]),
  commercialImageUrl: z.string().trim().max(500).default(""),
  aboutTitle: z.string().trim().max(120).default("About DoubleK Laundry Shop"),
  aboutText: z
    .string()
    .trim()
    .max(4000)
    .default(
      "DoubleK Laundry Shop is a local laundry business in Centro, Santa Ana, Cagayan. We are committed to cleanliness, quality, affordability and customer convenience.\n\nWhether you are a busy household, a working professional, a student, or a business that needs linens cleaned on a schedule, we take care of the washing, drying, folding and ironing, and we can pick up and deliver within our service areas.",
    ),
  aboutValues: z.array(featureItem).max(8).default([
    { title: "Cleanliness", text: "Clean clothes, handled in a clean shop.", icon: "sparkles" },
    { title: "Quality", text: "Careful washing, drying, folding and ironing.", icon: "badge-check" },
    { title: "Affordability", text: "Clear pricing you can check before you book.", icon: "wallet" },
    { title: "Convenience", text: "Online booking, pickup and delivery, and order tracking.", icon: "clock" },
  ]),
  aboutImageUrl: z.string().trim().max(500).default(""),
});
export type HomepageSettings = z.infer<typeof homepageSchema>;

const moneyOrNull = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.coerce.number().min(0).max(1_000_000).nullable(),
);

export const pricingSchema = z.object({
  defaultPickupFee: moneyOrNull.default(null),
  defaultDeliveryFee: moneyOrNull.default(null),
  freeDeliveryThreshold: moneyOrNull.default(null),
  freeThresholdAppliesToPickup: z.boolean().default(false),
  minBookingLeadDays: z.coerce.number().int().min(0).max(14).default(0),
  maxBookingAdvanceDays: z.coerce.number().int().min(1).max(90).default(30),
  pricingNote: z
    .string()
    .trim()
    .max(500)
    .default("Final charges are based on the actual weight and items counted at the shop."),
  acceptingOnlineBookings: z.boolean().default(true),
});
export type PricingSettings = z.infer<typeof pricingSchema>;

export const seoSchema = z.object({
  metaTitle: z.string().trim().max(120).default("DoubleK Laundry Shop | Laundry Service in Santa Ana, Cagayan"),
  metaDescription: z
    .string()
    .trim()
    .max(300)
    .default(
      "Laundry shop in Santa Ana, Cagayan offering wash, dry and fold, ironing, and laundry pickup and delivery. Book online and track your order.",
    ),
  keywords: z.array(z.string().trim().min(1).max(80)).max(30).default([
    "laundry shop in Santa Ana Cagayan",
    "laundry services in Santa Ana",
    "wash dry and fold Santa Ana",
    "laundry pickup and delivery Cagayan",
    "ironing services in Santa Ana",
  ]),
  gaMeasurementId: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === "" || /^G-[A-Z0-9]+$/.test(v), "Use a GA4 ID like G-XXXXXXX")
    .default(""),
  googleVerification: z.string().trim().max(200).default(""),
  facebookAppId: z.string().trim().max(40).default(""),
  ogImageUrl: z.string().trim().max(500).default(""),
});
export type SeoSettings = z.infer<typeof seoSchema>;

export const legalSchema = z.object({
  termsText: z
    .string()
    .trim()
    .max(20000)
    .default(
      [
        "1. Bookings. Submitting a booking is a request. DoubleK Laundry Shop will confirm your booking by phone, SMS or Messenger.",
        "2. Pricing. Prices shown on the website are estimates. Final charges are based on the actual weight and items counted at the shop, plus any applicable pickup or delivery fees.",
        "3. Pickup and delivery. Pickup and delivery are available only within the service areas listed on the booking form, and schedules are subject to confirmation.",
        "4. Garment care. Please check pockets and tell us about delicate items, items that may bleed color, or special instructions before pickup.",
        "5. Payment. Payment may be made in cash, GCash, Maya or bank transfer, as agreed with the shop.",
        "6. Changes and cancellations. Contact us as early as possible to change or cancel a booking.",
      ].join("\n\n"),
    ),
  privacyText: z
    .string()
    .trim()
    .max(20000)
    .default(
      [
        "DoubleK Laundry Shop respects your privacy and processes personal data in accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).",
        "What we collect. Your name, mobile number, optional email address, pickup/delivery address, barangay, landmark, order details and payment records.",
        "Why we collect it. Only to process, schedule, deliver and bill your laundry orders, to contact you about your orders, and to keep business records required by law.",
        "Sharing. We do not sell your personal data. It is accessed only by authorized shop staff and service providers that help us operate this website (such as hosting and email).",
        "Retention. We keep order records only as long as needed for the purposes above and for legal and tax requirements.",
        "Your rights. You may request access to, correction of, or deletion of your personal data, and you may object to its processing, by contacting us using the details on our Contact page.",
        "Security. We protect your data with access controls, encrypted connections (HTTPS) and secure password storage for staff accounts.",
      ].join("\n\n"),
    ),
});
export type LegalSettings = z.infer<typeof legalSchema>;

export const notificationSettingsSchema = z.object({
  sendCustomerEmails: z.boolean().default(true),
  adminAlertEmail: z.string().trim().max(200).default(""),
});
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

export const SETTINGS_SCHEMAS = {
  business: businessSchema,
  hours: hoursSchema,
  homepage: homepageSchema,
  pricing: pricingSchema,
  seo: seoSchema,
  legal: legalSchema,
  notifications: notificationSettingsSchema,
} as const;

export type SettingsKey = keyof typeof SETTINGS_SCHEMAS;
export type SettingsMap = { [K in SettingsKey]: z.infer<(typeof SETTINGS_SCHEMAS)[K]> };
