"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { authenticate, createSession, destroySession, getCurrentUser } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { getClientIp, getUserAgent } from "@/lib/request";

const loginSchema = z.object({
  email: z.string().trim().email("Enter your email").max(200),
  password: z.string().min(1, "Enter your password").max(200),
});

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ts = Date.now();
  const ip = await getClientIp();
  const rl = rateLimit(`login:${ip}`, LIMITS.login.limit, LIMITS.login.windowMs);
  if (!rl.allowed) return { ok: false, message: `Too many attempts. Try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minutes.`, ts };

  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, message: "Enter your email and password.", ts };

  const result = await authenticate(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    logger.warn("Failed admin login", { email: parsed.data.email, ip });
    return { ok: false, message: result.error, ts };
  }
  await createSession(result.user.id, { ip, userAgent: await getUserAgent() });
  await audit(result.user.id, "login", "User", result.user.id);
  redirect("/admin");
}

export async function logoutAction() {
  const user = await getCurrentUser();
  if (user) await audit(user.id, "logout", "User", user.id);
  await destroySession();
  redirect("/admin/login");
}
