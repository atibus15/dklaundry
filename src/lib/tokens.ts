import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(value: string): string {
  return createHmac("sha256", env.authSecret).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Token that lets the browser that submitted a booking view its confirmation
 * page. Without it, a reference number alone reveals no personal data.
 */
export function confirmationToken(reference: string): string {
  return hmac(`booking-confirmation:${reference}`).slice(0, 32);
}

export function verifyConfirmationToken(reference: string, token: string | null | undefined): boolean {
  if (!token) return false;
  return safeEqual(confirmationToken(reference), token);
}
