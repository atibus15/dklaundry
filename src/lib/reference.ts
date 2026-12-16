import { randomInt } from "node:crypto";
import { manilaDateString } from "./time";

export { normalizeReference, REFERENCE_PATTERN } from "./reference-format";

/** Unambiguous characters (no 0/O, 1/I/L). */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Booking reference like DK-261216-7KQ4 (date in Manila time + random chars). */
export function generateReference(now: Date = new Date(), randomLength = 4): string {
  const ymd = manilaDateString(now).replace(/-/g, "").slice(2);
  let suffix = "";
  for (let i = 0; i < randomLength; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `DK-${ymd}-${suffix}`;
}
