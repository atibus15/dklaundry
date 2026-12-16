"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { ActionError, adminAction, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { hashPassword, passwordProblems, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { emailChannel } from "@/lib/notifications/email";
import { getSetting, saveSetting } from "@/lib/settings";
import { checkbox, optionalEmail, requiredText } from "@/lib/validation/common";

// ─── Notifications ────────────────────────────────────────────────────

const templateSchema = z.object({
  id: z.string().min(1),
  emailSubject: requiredText(200, "Subject"),
  emailBody: requiredText(5000, "Email body"),
  shortMessage: requiredText(640, "Short message"),
  emailEnabled: checkbox,
});

export async function saveTemplateAction(_: ActionState, fd: FormData) {
  return adminAction("notifications:manage", templateSchema, fd, async (d, user) => {
    await prisma.notificationTemplate.update({
      where: { id: d.id },
      data: { emailSubject: d.emailSubject, emailBody: d.emailBody, shortMessage: d.shortMessage, emailEnabled: d.emailEnabled },
    });
    await audit(user.id, "update", "NotificationTemplate", d.id);
    revalidatePath("/admin/notifications");
    return "Template saved.";
  });
}

const notifSettingsSchema = z.object({ sendCustomerEmails: checkbox, adminAlertEmail: optionalEmail });

export async function saveNotificationSettingsAction(_: ActionState, fd: FormData) {
  return adminAction("notifications:manage", notifSettingsSchema, fd, async (d, user) => {
    await saveSetting("notifications", { sendCustomerEmails: d.sendCustomerEmails, adminAlertEmail: d.adminAlertEmail ?? "" });
    await audit(user.id, "update", "Setting", "notifications");
    revalidatePath("/admin/notifications");
    return "Notification settings saved.";
  });
}

export async function sendTestEmailAction(_: ActionState, fd: FormData) {
  return adminAction("notifications:manage", z.object({ to: z.string().trim().email("Enter an email") }), fd, async (d) => {
    if (!emailChannel.isConfigured()) throw new ActionError("SMTP is not configured. Set SMTP_HOST and related variables in .env.");
    const business = await getSetting("business");
    const r = await emailChannel.send({
      to: d.to,
      subject: `Test email from ${business.name}`,
      text: "This is a test email from your DoubleK Laundry website. Email notifications are working.",
      shortText: "Test",
    });
    if (r.status !== "SENT") throw new ActionError(`Sending failed: ${r.error ?? r.status}`);
    return `Test email sent to ${d.to}.`;
  });
}

// ─── Users ────────────────────────────────────────────────────────────

const userSchema = z.object({
  id: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  name: requiredText(120, "Name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  role: z.enum(["OWNER", "ADMIN", "STAFF"]),
  isActive: checkbox,
  password: z.string().max(128).optional(),
});

export async function saveUserAction(_: ActionState, fd: FormData) {
  return adminAction("users:manage", userSchema, fd, async (d, user) => {
    const pw = d.password?.trim() ? d.password : undefined;
    if (!d.id && !pw) throw new ActionError("Set a password for the new user.", { password: "Required" });
    if (pw) {
      const problem = passwordProblems(pw);
      if (problem) throw new ActionError(problem, { password: problem });
    }
    if (d.id === user.id && (d.role !== "OWNER" || !d.isActive)) {
      throw new ActionError("You cannot demote or deactivate your own account.");
    }
    if (d.id && (d.role !== "OWNER" || !d.isActive)) {
      const owners = await prisma.user.count({ where: { role: "OWNER", isActive: true, id: { not: d.id } } });
      if (owners === 0) throw new ActionError("There must be at least one active owner.");
    }
    try {
      if (d.id) {
        await prisma.user.update({
          where: { id: d.id },
          data: {
            name: d.name,
            email: d.email,
            role: d.role,
            isActive: d.isActive,
            ...(pw ? { passwordHash: await hashPassword(pw), failedLoginAttempts: 0, lockedUntil: null } : {}),
          },
        });
        if (pw || !d.isActive) await prisma.session.deleteMany({ where: { userId: d.id } });
        await audit(user.id, "update", "User", d.id, { role: d.role, isActive: d.isActive, passwordReset: Boolean(pw) });
      } else {
        const u = await prisma.user.create({ data: { name: d.name, email: d.email, role: d.role, isActive: d.isActive, passwordHash: await hashPassword(pw!) } });
        await audit(user.id, "create", "User", u.id, { role: d.role });
      }
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new ActionError("This email is already used.", { email: "Already used" });
      throw err;
    }
    revalidatePath("/admin/users");
    return "User saved.";
  });
}

// ─── My account ───────────────────────────────────────────────────────

const passwordSchema = z
  .object({ current: z.string().min(1, "Enter your current password"), next: z.string().min(1, "Enter a new password"), confirm: z.string() })
  .refine((d) => d.next === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function changePasswordAction(_: ActionState, fd: FormData) {
  return adminAction("orders:manage", passwordSchema, fd, async (d, user) => {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(d.current, u.passwordHash))) throw new ActionError("Current password is incorrect.", { current: "Incorrect" });
    const problem = passwordProblems(d.next);
    if (problem) throw new ActionError(problem, { next: problem });
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(d.next) } });
    await audit(user.id, "change-password", "User", user.id);
    return "Password changed.";
  });
}
