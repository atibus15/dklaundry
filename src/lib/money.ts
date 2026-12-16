/**
 * Money helpers. All arithmetic is done in integer centavos to avoid
 * floating point drift; values are stored as Decimal(10,2) pesos.
 */
type DecimalLike = { toString(): string };
export type MoneyInput = number | string | DecimalLike | null | undefined;

export function toCents(value: MoneyInput): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/** Convert a Decimal/string/number to a JS number with 2-decimal precision, or null. */
export function toNumberOrNull(value: MoneyInput): number | null {
  if (value === null || value === undefined || value === "") return null;
  return fromCents(toCents(value));
}

export function toNumber(value: MoneyInput): number {
  return fromCents(toCents(value));
}

const pesoFmt = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPeso(value: MoneyInput): string {
  return pesoFmt.format(toNumber(value));
}

export function formatKg(value: MoneyInput): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = toNumber(value);
  return `${n.toLocaleString("en-PH", { maximumFractionDigits: 2 })} kg`;
}
