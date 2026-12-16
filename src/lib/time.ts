/**
 * Date helpers pinned to the Philippines (Asia/Manila, UTC+8, no DST).
 * Because Manila has a fixed offset, conversions are exact.
 */
export const TIMEZONE = "Asia/Manila";
const OFFSET_MS = 8 * 60 * 60 * 1000;

/** Calendar date (YYYY-MM-DD) in Manila for an instant. */
export function manilaDateString(date: Date = new Date()): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** UTC instant at 00:00 Manila time of the given YYYY-MM-DD. */
export function manilaStartOfDay(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - OFFSET_MS);
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Day of week (0 = Sunday) of a YYYY-MM-DD calendar date. */
export function dayOfWeek(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday (YYYY-MM-DD) of the week containing ymd. */
export function startOfWeek(ymd: string): string {
  const dow = dayOfWeek(ymd);
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

export function startOfMonth(ymd: string): string {
  return ymd.slice(0, 8) + "01";
}

export function isValidYmd(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** A Prisma @db.Date value (stored as UTC midnight) for a YYYY-MM-DD. */
export function ymdToDbDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** YYYY-MM-DD for a Prisma @db.Date value. */
export function dbDateToYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Combine a Manila calendar date and HH:MM into a UTC instant. */
export function manilaDateTime(ymd: string, hhmm: string): Date {
  const [h, min] = hhmm.split(":").map(Number);
  return new Date(manilaStartOfDay(ymd).getTime() + (h * 60 + min) * 60 * 1000);
}

/** HH:MM (Manila) of an instant. */
export function manilaTimeString(date: Date): string {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(11, 16);
}

const dateFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "short",
  day: "numeric",
});
const dateLongFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: TIMEZONE,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-PH", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-PH", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" });

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? (isValidYmd(date) ? ymdToDbDate(date) : new Date(date)) : date;
  // @db.Date values are UTC midnight; format them as calendar dates.
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0) {
    return new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }).format(d);
  }
  return dateFmt.format(d);
}

export function formatDateLong(ymd: string): string {
  return dateLongFmt.format(manilaDateTime(ymd, "12:00"));
}

export function formatDateTime(date: Date | null | undefined): string {
  return date ? dateTimeFmt.format(date) : "—";
}

export function formatTime(date: Date | null | undefined): string {
  return date ? timeFmt.format(date) : "—";
}

/** "08:00" → "8:00 AM" */
export function formatHHMM(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
