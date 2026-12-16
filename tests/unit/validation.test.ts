import { describe, expect, it } from "vitest";
import { bookingSchema, inquirySchema, trackSchema } from "@/lib/validation/booking";

const valid = {
  customerName: "Juan Dela Cruz",
  mobile: "0995 772 8535",
  email: "",
  deliveryOption: "PICKUP_AND_DELIVERY",
  addressLine: "123 Rizal St., Purok 2",
  serviceAreaId: "area1",
  landmark: "",
  serviceIds: ["svc1"],
  estimatedWeightKg: "5",
  preferredDate: "2026-12-20",
  preferredTime: "slot1",
  specialInstructions: "",
  paymentMethod: "GCASH",
  promoCode: "",
  acceptTerms: true,
};

describe("bookingSchema", () => {
  it("accepts a valid booking and normalizes values", () => {
    const r = bookingSchema.parse(valid);
    expect(r.mobile).toBe("09957728535");
    expect(r.email).toBeUndefined();
    expect(r.estimatedWeightKg).toBe(5);
  });
  it("requires an address and barangay for pickup/delivery", () => {
    const r = bookingSchema.safeParse({ ...valid, addressLine: "", serviceAreaId: "" });
    expect(r.success).toBe(false);
    const paths = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["addressLine", "serviceAreaId"]));
  });
  it("does not require an address for drop-off", () => {
    expect(bookingSchema.safeParse({ ...valid, deliveryOption: "NONE", addressLine: "", serviceAreaId: "" }).success).toBe(true);
  });
  it("requires terms acceptance", () => {
    expect(bookingSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
  });
  it("rejects invalid mobile numbers and emails", () => {
    expect(bookingSchema.safeParse({ ...valid, mobile: "12345" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });
  it("rejects the honeypot when filled", () => {
    expect(bookingSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
  });
  it("requires at least one service", () => {
    expect(bookingSchema.safeParse({ ...valid, serviceIds: [] }).success).toBe(false);
  });
});

describe("trackSchema", () => {
  it("normalizes reference and mobile", () => {
    expect(trackSchema.parse({ reference: "dk-261216-7kq4", mobile: "+639957728535" })).toEqual({ reference: "DK-261216-7KQ4", mobile: "09957728535" });
  });
  it("rejects malformed references", () => {
    expect(trackSchema.safeParse({ reference: "ABC", mobile: "09957728535" }).success).toBe(false);
  });
});

describe("inquirySchema", () => {
  it("needs a way to reply", () => {
    expect(inquirySchema.safeParse({ name: "A", message: "Hi", acceptPrivacy: true }).success).toBe(false);
    expect(inquirySchema.safeParse({ name: "A", message: "Hi", email: "a@b.co", acceptPrivacy: true }).success).toBe(true);
  });
});
