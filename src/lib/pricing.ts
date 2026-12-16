import { fromCents, toCents } from "./money";

/**
 * Pure pricing engine. Inputs are pesos (numbers); arithmetic is in centavos.
 *
 * Rules
 * - PER_KG: billable kg = max(quantity, minimumKg) × unit price
 * - PER_LOAD: quantity is the weight in kg; loads = ceil(kg / kgPerLoad)
 *   (minimum 1 load) × unit price. Without kgPerLoad, quantity is the load count.
 * - PER_ITEM / FIXED: quantity × unit price
 * - A line with no configured price (null) contributes 0 and makes the
 *   estimate incomplete ("to be confirmed").
 * - Pickup / delivery fees apply only when requested. A null fee means "not
 *   configured" and also makes the estimate incomplete.
 * - Free-delivery threshold waives the delivery fee (and optionally the
 *   pickup fee) when the subtotal reaches it.
 * - Promotion discount is applied to the subtotal (percent or fixed, capped at
 *   subtotal, honouring the minimum subtotal).
 * - Manual discount and adjustment come from staff. Total is never negative.
 */
export type PricingTypeName = "PER_KG" | "PER_ITEM" | "FIXED" | "PER_LOAD";

export interface PricingLineInput {
  pricingType: PricingTypeName;
  unitPrice: number | null;
  quantity: number;
  minimumKg?: number | null;
  kgPerLoad?: number | null;
}

/** Number of machine loads for a weight: ceil(kg / kgPerLoad), at least 1 when kg > 0. */
export function loadsForWeight(kg: number, kgPerLoad: number | null | undefined): number {
  if (!(kg > 0)) return 0;
  if (!kgPerLoad || kgPerLoad <= 0) return Math.ceil(kg); // treat quantity as a load count
  // Compare in hundredths to avoid float issues (e.g. 14.000000001 kg).
  return Math.max(1, Math.ceil(Math.round(kg * 100) / Math.round(kgPerLoad * 100)));
}

/** Whether the line's quantity is a weight in kg. */
export function isWeightBased(type: PricingTypeName): boolean {
  return type === "PER_KG" || type === "PER_LOAD";
}

export interface PromotionInput {
  discountType: "PERCENT" | "FIXED";
  value: number;
  minSubtotal?: number | null;
}

export interface PricingInput {
  lines: PricingLineInput[];
  pickupRequired: boolean;
  deliveryRequired: boolean;
  pickupFee: number | null;
  deliveryFee: number | null;
  freeDeliveryThreshold?: number | null;
  freeThresholdAppliesToPickup?: boolean;
  promotion?: PromotionInput | null;
  manualDiscount?: number;
  adjustment?: number;
}

export interface PricingLineResult {
  billableQuantity: number;
  lineTotal: number;
  priced: boolean;
}

export interface PricingResult {
  lines: PricingLineResult[];
  subtotal: number;
  pickupFee: number;
  deliveryFee: number;
  promoDiscount: number;
  manualDiscount: number;
  adjustment: number;
  total: number;
  /** false when any price, fee or quantity needed for the total is unknown */
  complete: boolean;
  freeDeliveryApplied: boolean;
}

export function priceLine(line: PricingLineInput): PricingLineResult {
  const qty = Math.max(0, line.quantity || 0);
  const billable =
    line.pricingType === "PER_KG"
      ? Math.max(qty, line.minimumKg ?? 0)
      : line.pricingType === "PER_LOAD"
        ? loadsForWeight(qty, line.kgPerLoad)
        : qty;
  if (line.unitPrice === null || line.unitPrice === undefined) {
    return { billableQuantity: billable, lineTotal: 0, priced: false };
  }
  // Round billable quantity to 2 decimals before multiplying.
  const billableHundredths = Math.round(billable * 100);
  const cents = Math.round((billableHundredths * toCents(line.unitPrice)) / 100);
  return { billableQuantity: billableHundredths / 100, lineTotal: fromCents(cents), priced: qty > 0 };
}

export function promotionDiscountCents(subtotalCents: number, promo: PromotionInput | null | undefined): number {
  if (!promo) return 0;
  if (promo.minSubtotal && subtotalCents < toCents(promo.minSubtotal)) return 0;
  let cents = 0;
  if (promo.discountType === "PERCENT") {
    const pct = Math.min(Math.max(promo.value, 0), 100);
    cents = Math.round((subtotalCents * pct) / 100);
  } else {
    cents = toCents(promo.value);
  }
  return Math.min(Math.max(cents, 0), subtotalCents);
}

export function calculatePricing(input: PricingInput): PricingResult {
  const lines = input.lines.map(priceLine);
  const subtotalCents = lines.reduce((sum, l) => sum + toCents(l.lineTotal), 0);
  let complete = lines.length > 0 && lines.every((l) => l.priced);

  const threshold = input.freeDeliveryThreshold;
  const freeDeliveryApplied =
    threshold !== null && threshold !== undefined && threshold > 0 && subtotalCents >= toCents(threshold);

  let pickupCents = 0;
  if (input.pickupRequired) {
    if (input.pickupFee === null) complete = false;
    else pickupCents = toCents(input.pickupFee);
    if (freeDeliveryApplied && input.freeThresholdAppliesToPickup) pickupCents = 0;
  }

  let deliveryCents = 0;
  if (input.deliveryRequired) {
    if (input.deliveryFee === null) complete = false;
    else deliveryCents = toCents(input.deliveryFee);
    if (freeDeliveryApplied) deliveryCents = 0;
  }

  const promoCents = promotionDiscountCents(subtotalCents, input.promotion);
  const manualCents = Math.max(0, toCents(input.manualDiscount ?? 0));
  const adjustmentCents = toCents(input.adjustment ?? 0);

  const totalCents = Math.max(
    0,
    subtotalCents + pickupCents + deliveryCents - promoCents - manualCents + adjustmentCents,
  );

  return {
    lines,
    subtotal: fromCents(subtotalCents),
    pickupFee: fromCents(pickupCents),
    deliveryFee: fromCents(deliveryCents),
    promoDiscount: fromCents(promoCents),
    manualDiscount: fromCents(manualCents),
    adjustment: fromCents(adjustmentCents),
    total: fromCents(totalCents),
    complete,
    freeDeliveryApplied,
  };
}

/** Payment status from total and net amount paid (payments − refunds). */
export function derivePaymentStatus(
  totalPesos: number,
  paidPesos: number,
  hasRefund: boolean,
): "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED" {
  const total = toCents(totalPesos);
  const paid = toCents(paidPesos);
  if (paid <= 0) return hasRefund ? "REFUNDED" : "UNPAID";
  if (total > 0 && paid >= total) return "PAID";
  if (total === 0 && paid > 0) return "PAID";
  return "PARTIALLY_PAID";
}

export function pricingTypeUnit(type: PricingTypeName, unitLabel?: string | null): string {
  if (unitLabel) return unitLabel;
  if (type === "PER_KG") return "kg";
  if (type === "PER_LOAD") return "load";
  if (type === "PER_ITEM") return "item";
  return "service";
}
