/** Client-safe reference helpers (no Node APIs). */
export function normalizeReference(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export const REFERENCE_PATTERN = /^DK-\d{6}-[2-9A-HJKMNP-Z]{4,6}$/;
