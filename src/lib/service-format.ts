import { formatPeso, toNumberOrNull, type MoneyInput } from "./money";
import { pricingTypeUnit, type PricingTypeName } from "./pricing";

export interface PriceableService {
  pricingType: PricingTypeName;
  price: MoneyInput;
  unitLabel?: string | null;
  minimumKg?: MoneyInput;
  kgPerLoad?: MoneyInput;
}

/** "₱35.00 / kg", "₱210.00 / load" or null when no price is configured. */
export function servicePriceText(s: PriceableService): string | null {
  const price = toNumberOrNull(s.price);
  if (price === null) return null;
  const unit = pricingTypeUnit(s.pricingType, s.unitLabel);
  if (s.pricingType === "FIXED") return `${formatPeso(price)}${s.unitLabel ? ` / ${unit}` : ""}`;
  return `${formatPeso(price)} / ${unit}`;
}

/** Secondary pricing detail: minimum weight, or the size of one load. */
export function minimumText(s: PriceableService): string | null {
  if (s.pricingType === "PER_LOAD") {
    const kg = toNumberOrNull(s.kgPerLoad);
    return kg ? `1 load = up to ${kg.toLocaleString("en-PH")} kg` : null;
  }
  const min = toNumberOrNull(s.minimumKg);
  if (s.pricingType !== "PER_KG" || !min) return null;
  return `Minimum ${min.toLocaleString("en-PH")} kg`;
}

export const PRICING_TYPE_LABELS: Record<PricingTypeName, string> = {
  PER_LOAD: "Per load",
  PER_KG: "Per kilogram",
  PER_ITEM: "Per item",
  FIXED: "Fixed price",
};
