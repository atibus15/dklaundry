import { z } from "zod";
import { normalizePhMobile } from "../phone";
import { isValidYmd } from "../time";

/** Trimmed string; empty becomes undefined. */
export const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.trim()) : v ?? undefined),
    z.string().max(max, `Must be ${max} characters or fewer`).optional(),
  );

export const requiredText = (max: number, label = "This field") =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z
      .string({ required_error: `${label} is required` })
      .min(1, `${label} is required`)
      .max(max, `${label} must be ${max} characters or fewer`),
  );

export const phMobile = z.preprocess(
  (v) => (typeof v === "string" ? v.trim() : v),
  z
    .string({ required_error: "Mobile number is required" })
    .min(1, "Mobile number is required")
    .transform((v, ctx) => {
      const n = normalizePhMobile(v);
      if (!n) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid PH mobile number (e.g. 0917 123 4567)" });
        return z.NEVER;
      }
      return n;
    }),
);

export const optionalPhMobile = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  phMobile.optional(),
);

export const optionalEmail = z.preprocess(
  (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.trim().toLowerCase()) : v ?? undefined),
  z.string().email("Enter a valid email address").max(200).optional(),
);

export const ymd = z.string().refine(isValidYmd, "Enter a valid date");

export const optionalYmd = z.preprocess((v) => (v === "" || v === null ? undefined : v), ymd.optional());

export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time");

/** Number from a form input; empty → undefined. */
export const optionalNumber = (min = 0, max = 1_000_000) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? Number(v) : v),
    z.number({ invalid_type_error: "Enter a number" }).min(min).max(max).optional(),
  );

export const requiredNumber = (min = 0, max = 1_000_000, label = "Value") =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? Number(v) : v),
    z
      .number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} must be at most ${max}`),
  );

/** Nullable money: empty → null ("not configured"). */
export const nullableMoney = z.preprocess(
  (v) => (v === "" || v === undefined ? null : typeof v === "string" ? Number(v) : v),
  z.number({ invalid_type_error: "Enter an amount" }).min(0, "Amount cannot be negative").max(1_000_000).nullable(),
);

export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true || v === "1", z.boolean());

export type FieldErrors = Record<string, string>;

export function flattenErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
