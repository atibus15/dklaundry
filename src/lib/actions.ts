import "server-only";
import { z, type ZodTypeAny } from "zod";
import { AuthError, requireUser, type SessionUser } from "./auth";
import { logger } from "./logger";
import type { Permission } from "./rbac";
import { UploadError } from "./uploads";
import { flattenErrors, type FieldErrors } from "./validation/common";

export interface ActionState {
  ok: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  /** changes on every response so the UI can react to repeated results */
  ts?: number;
  /** optional payload for the client (e.g. rendered message text) */
  data?: Record<string, unknown>;
}

export const initialActionState: ActionState = { ok: false };

/** Thrown inside handlers for expected, user-facing failures. */
export class ActionError extends Error {
  constructor(
    message: string,
    public fieldErrors?: FieldErrors,
  ) {
    super(message);
  }
}

/**
 * FormData → plain object. Repeated keys and keys ending in "[]" become
 * arrays; File entries are skipped (read them from FormData directly).
 */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [rawKey, value] of fd.entries()) {
    if (rawKey.startsWith("$ACTION")) continue;
    if (typeof value !== "string") continue;
    const isArray = rawKey.endsWith("[]");
    const key = isArray ? rawKey.slice(0, -2) : rawKey;
    if (isArray) {
      (out[key] = (out[key] as unknown[] | undefined) ?? []);
      (out[key] as unknown[]).push(value);
    } else if (key in out) {
      out[key] = Array.isArray(out[key]) ? [...(out[key] as unknown[]), value] : [out[key], value];
    } else {
      out[key] = value;
    }
  }
  return out;
}

type HandlerResult = string | void | { message?: string; data?: Record<string, unknown> };

/**
 * Standard admin server action: authenticate + authorize, validate the
 * form with Zod, run the handler, and convert errors into ActionState.
 */
export async function adminAction<S extends ZodTypeAny>(
  permission: Permission,
  schema: S,
  formData: FormData,
  handler: (data: z.output<S>, user: SessionUser) => Promise<HandlerResult>,
): Promise<ActionState> {
  const ts = Date.now();
  try {
    const user = await requireUser(permission);
    const parsed = schema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: flattenErrors(parsed.error), ts };
    }
    const result = await handler(parsed.data, user);
    if (typeof result === "string" || result === undefined) return { ok: true, message: result || "Saved.", ts };
    return { ok: true, message: result.message || "Saved.", data: result.data, ts };
  } catch (err) {
    if (err instanceof AuthError || err instanceof ActionError || err instanceof UploadError) {
      return { ok: false, message: err.message, fieldErrors: err instanceof ActionError ? err.fieldErrors : undefined, ts };
    }
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) {
      throw err; // let redirect() propagate
    }
    logger.error("Admin action failed", { err, permission });
    return { ok: false, message: "Something went wrong. Please try again.", ts };
  }
}

export const idSchema = z.object({ id: z.string().min(1).max(60) });
