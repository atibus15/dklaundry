/**
 * Philippine mobile number helpers.
 * Accepts 09XXXXXXXXX, 9XXXXXXXXX, 639XXXXXXXXX, +639XXXXXXXXX with
 * optional spaces, dashes, dots or parentheses. Normalizes to 09XXXXXXXXX.
 */
export function normalizePhMobile(input: string | null | undefined): string | null {
  if (!input) return null;
  const digits = input.replace(/[\s\-().]/g, "");
  let local: string | null = null;
  if (/^\+639\d{9}$/.test(digits)) local = "0" + digits.slice(3);
  else if (/^639\d{9}$/.test(digits)) local = "0" + digits.slice(2);
  else if (/^09\d{9}$/.test(digits)) local = digits;
  else if (/^9\d{9}$/.test(digits)) local = "0" + digits;
  return local;
}

export function isValidPhMobile(input: string | null | undefined): boolean {
  return normalizePhMobile(input) !== null;
}

/** 09957728535 → 0995 772 8535 */
export function formatPhMobile(input: string): string {
  const n = normalizePhMobile(input);
  if (!n) return input;
  return `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;
}

/** 09957728535 → +639957728535 (for tel: links and structured data) */
export function toE164(input: string): string {
  const n = normalizePhMobile(input);
  return n ? `+63${n.slice(1)}` : input;
}
