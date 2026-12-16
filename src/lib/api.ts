import "server-only";
import { NextResponse } from "next/server";
import type { z, ZodTypeAny } from "zod";
import { logger } from "./logger";
import { rateLimit } from "./rate-limit";
import { clientIpFromHeaders, isSameOrigin } from "./request";
import { flattenErrors, type FieldErrors } from "./validation/common";

export function jsonError(status: number, message: string, fieldErrors?: FieldErrors, headers?: HeadersInit) {
  return NextResponse.json({ ok: false, error: message, fieldErrors }, { status, headers });
}

type Guarded<T> = { ok: true; data: T; ip: string } | { ok: false; response: NextResponse };

/**
 * Shared guard for public JSON endpoints: same-origin check, rate limit,
 * JSON body size cap, and Zod validation.
 */
export async function guardJson<S extends ZodTypeAny>(
  req: Request,
  opts: { bucket: string; limit: number; windowMs: number; schema: S; maxBytes?: number },
): Promise<Guarded<z.output<S>>> {
  if (!isSameOrigin(req)) return { ok: false, response: jsonError(403, "Cross-origin request blocked.") };
  const ip = clientIpFromHeaders(req.headers);
  const rl = rateLimit(`${opts.bucket}:${ip}`, opts.limit, opts.windowMs);
  if (!rl.allowed) {
    return {
      ok: false,
      response: jsonError(429, "Too many requests. Please wait a few minutes and try again.", undefined, {
        "Retry-After": String(rl.retryAfterSeconds),
      }),
    };
  }
  const len = Number(req.headers.get("content-length") || 0);
  if (len > (opts.maxBytes ?? 32_000)) return { ok: false, response: jsonError(413, "Request too large.") };
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false, response: jsonError(400, "Invalid request body.") };
  }
  const parsed = opts.schema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: jsonError(422, "Please check the highlighted fields.", flattenErrors(parsed.error)) };
  }
  return { ok: true, data: parsed.data, ip };
}

export function serverError(err: unknown, context: string) {
  logger.error(context, { err });
  return jsonError(500, "Something went wrong on our side. Please try again or call us.");
}
