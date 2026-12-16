import { z } from "zod";
import { REFERENCE_PATTERN, normalizeReference } from "../reference-format";
import { optionalEmail, optionalText, phMobile, requiredText, ymd } from "./common";

export const DELIVERY_OPTIONS = ["PICKUP_AND_DELIVERY", "PICKUP_ONLY", "DELIVERY_ONLY", "NONE"] as const;
export type DeliveryOption = (typeof DELIVERY_OPTIONS)[number];

export const DELIVERY_OPTION_LABELS: Record<DeliveryOption, { title: string; text: string }> = {
  PICKUP_AND_DELIVERY: { title: "Pickup & delivery", text: "We collect and return your laundry." },
  PICKUP_ONLY: { title: "Pickup only", text: "We collect; you claim it at the shop." },
  DELIVERY_ONLY: { title: "Delivery only", text: "You drop off; we deliver it back." },
  NONE: { title: "Drop-off & claim", text: "You drop off and claim at the shop." },
};

export function deliveryFlags(option: DeliveryOption) {
  return {
    pickupRequired: option === "PICKUP_AND_DELIVERY" || option === "PICKUP_ONLY",
    deliveryRequired: option === "PICKUP_AND_DELIVERY" || option === "DELIVERY_ONLY",
  };
}

export const bookingSchema = z
  .object({
    customerName: requiredText(120, "Name"),
    mobile: phMobile,
    email: optionalEmail,
    deliveryOption: z.enum(DELIVERY_OPTIONS, { errorMap: () => ({ message: "Choose a pickup/delivery option" }) }),
    addressLine: optionalText(300),
    serviceAreaId: optionalText(60),
    landmark: optionalText(200),
    serviceIds: z.array(z.string().min(1).max(60)).min(1, "Choose at least one service").max(10),
    estimatedWeightKg: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? Number(v) : v),
      z.number({ invalid_type_error: "Enter a weight in kg" }).min(0.5, "Minimum is 0.5 kg").max(500, "For more than 500 kg please contact us").optional(),
    ),
    preferredDate: ymd,
    preferredTime: requiredText(60, "Preferred time"),
    specialInstructions: optionalText(1000),
    paymentMethod: z.enum(["CASH", "GCASH", "MAYA", "BANK_TRANSFER"], {
      errorMap: () => ({ message: "Choose a payment method" }),
    }),
    promoCode: optionalText(40),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please accept the terms and privacy notice" }) }),
    // Honeypot: must stay empty (bots fill every field).
    website: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    const { pickupRequired, deliveryRequired } = deliveryFlags(data.deliveryOption);
    if (pickupRequired || deliveryRequired) {
      if (!data.addressLine || data.addressLine.length < 5) {
        ctx.addIssue({ code: "custom", path: ["addressLine"], message: "Enter your complete address" });
      }
      if (!data.serviceAreaId) {
        ctx.addIssue({ code: "custom", path: ["serviceAreaId"], message: "Choose your barangay" });
      }
    }
  });

export type BookingInput = z.infer<typeof bookingSchema>;

export const trackSchema = z.object({
  reference: z
    .string()
    .transform(normalizeReference)
    .refine((v) => REFERENCE_PATTERN.test(v), "Enter a valid reference number (e.g. DK-261216-7KQ4)"),
  mobile: phMobile,
});

export const inquirySchema = z.object({
  name: requiredText(120, "Name"),
  mobile: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), phMobile.optional()),
  email: optionalEmail,
  subject: optionalText(150),
  message: requiredText(3000, "Message"),
  acceptPrivacy: z.literal(true, { errorMap: () => ({ message: "Please agree to the privacy notice" }) }),
  website: z.string().max(0).optional(),
}).refine((d) => d.mobile || d.email, { path: ["mobile"], message: "Give a mobile number or email so we can reply" });
