import { describe, expect, it } from "vitest";
import { calculatePricing, derivePaymentStatus, priceLine, promotionDiscountCents } from "@/lib/pricing";

describe("priceLine", () => {
  it("applies the minimum weight for per-kg services", () => {
    expect(priceLine({ pricingType: "PER_KG", unitPrice: 35, quantity: 3, minimumKg: 5 })).toEqual({ billableQuantity: 5, lineTotal: 175, priced: true });
  });
  it("uses actual weight above the minimum", () => {
    expect(priceLine({ pricingType: "PER_KG", unitPrice: 35, quantity: 6.5, minimumKg: 5 }).lineTotal).toBe(227.5);
  });
  it("does not apply minimum kg to per-item services", () => {
    expect(priceLine({ pricingType: "PER_ITEM", unitPrice: 15, quantity: 3, minimumKg: 5 }).lineTotal).toBe(45);
  });
  it("marks lines without a configured price as not priced", () => {
    expect(priceLine({ pricingType: "PER_KG", unitPrice: null, quantity: 5 })).toMatchObject({ lineTotal: 0, priced: false });
  });
  it("marks lines with zero quantity as not priced", () => {
    expect(priceLine({ pricingType: "PER_ITEM", unitPrice: 20, quantity: 0 }).priced).toBe(false);
  });
  it("avoids floating point drift", () => {
    expect(priceLine({ pricingType: "PER_KG", unitPrice: 0.1, quantity: 3 }).lineTotal).toBe(0.3);
  });
});

describe("per-load pricing (₱210 per load, 1 load = 7 kg)", () => {
  const line = (kg: number) => priceLine({ pricingType: "PER_LOAD", unitPrice: 210, quantity: kg, kgPerLoad: 7 });

  it.each([
    [0.5, 1, 210],
    [5, 1, 210],
    [7, 1, 210],
    [7.01, 2, 420],
    [7.5, 2, 420],
    [14, 2, 420],
    [14.2, 3, 630],
    [21, 3, 630],
  ])("%s kg → %s load(s) = ₱%s", (kg, loads, total) => {
    expect(line(kg)).toEqual({ billableQuantity: loads, lineTotal: total, priced: true });
  });

  it("is not priced without a weight", () => {
    expect(line(0)).toMatchObject({ billableQuantity: 0, lineTotal: 0, priced: false });
  });

  it("ignores minimum kg and handles float noise", () => {
    expect(priceLine({ pricingType: "PER_LOAD", unitPrice: 210, quantity: 14.000000001, kgPerLoad: 7, minimumKg: 20 }).lineTotal).toBe(420);
  });

  it("combines with fees in the order total", () => {
    const r = calculatePricing({
      lines: [{ pricingType: "PER_LOAD", unitPrice: 210, quantity: 10, kgPerLoad: 7 }],
      pickupRequired: true,
      deliveryRequired: false,
      pickupFee: 30,
      deliveryFee: null,
    });
    expect(r).toMatchObject({ subtotal: 420, total: 450, complete: true });
  });
});

describe("calculatePricing", () => {
  const base = {
    lines: [{ pricingType: "PER_KG" as const, unitPrice: 30, quantity: 7, minimumKg: 5 }],
    pickupRequired: true,
    deliveryRequired: true,
    pickupFee: 20,
    deliveryFee: 30,
  };

  it("adds pickup and delivery fees", () => {
    const r = calculatePricing(base);
    expect(r).toMatchObject({ subtotal: 210, pickupFee: 20, deliveryFee: 30, total: 260, complete: true });
  });

  it("waives the delivery fee at the free-delivery threshold", () => {
    const r = calculatePricing({ ...base, freeDeliveryThreshold: 200 });
    expect(r.deliveryFee).toBe(0);
    expect(r.pickupFee).toBe(20);
    expect(r.freeDeliveryApplied).toBe(true);
  });

  it("can also waive the pickup fee", () => {
    const r = calculatePricing({ ...base, freeDeliveryThreshold: 200, freeThresholdAppliesToPickup: true });
    expect(r.total).toBe(210);
  });

  it("does not apply fees that were not requested", () => {
    const r = calculatePricing({ ...base, pickupRequired: false, deliveryRequired: false });
    expect(r.total).toBe(210);
  });

  it("is incomplete when a requested fee is not configured", () => {
    expect(calculatePricing({ ...base, deliveryFee: null }).complete).toBe(false);
  });

  it("applies percentage promotions to the subtotal only", () => {
    const r = calculatePricing({ ...base, promotion: { discountType: "PERCENT", value: 10 } });
    expect(r.promoDiscount).toBe(21);
    expect(r.total).toBe(239);
  });

  it("respects the promotion minimum subtotal", () => {
    expect(calculatePricing({ ...base, promotion: { discountType: "FIXED", value: 50, minSubtotal: 500 } }).promoDiscount).toBe(0);
  });

  it("applies manual discount and adjustments and never goes negative", () => {
    expect(calculatePricing({ ...base, manualDiscount: 10, adjustment: 5 }).total).toBe(255);
    expect(calculatePricing({ ...base, manualDiscount: 10_000 }).total).toBe(0);
  });

  it("caps fixed promotions at the subtotal", () => {
    expect(promotionDiscountCents(1000, { discountType: "FIXED", value: 50 })).toBe(1000);
  });
});

describe("derivePaymentStatus", () => {
  it("derives statuses", () => {
    expect(derivePaymentStatus(100, 0, false)).toBe("UNPAID");
    expect(derivePaymentStatus(100, 40, false)).toBe("PARTIALLY_PAID");
    expect(derivePaymentStatus(100, 100, false)).toBe("PAID");
    expect(derivePaymentStatus(100, 120, false)).toBe("PAID");
    expect(derivePaymentStatus(100, 0, true)).toBe("REFUNDED");
  });
});
