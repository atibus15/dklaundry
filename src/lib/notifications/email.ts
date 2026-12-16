import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../env";
import { logger } from "../logger";
import type { NotificationChannel, OutgoingMessage, SendResult } from "./types";

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const s = env.smtp;
    transporter = nodemailer.createTransport({
      host: s.host,
      port: s.port,
      secure: s.secure,
      auth: s.user ? { user: s.user, pass: s.password } : undefined,
    });
  }
  return transporter;
}

export const emailChannel: NotificationChannel = {
  id: "email",
  addressField: "email",
  isConfigured: () => Boolean(env.smtp.host),
  async send(message: OutgoingMessage): Promise<SendResult> {
    if (!this.isConfigured()) return { status: "SKIPPED", error: "SMTP is not configured" };
    try {
      await getTransporter().sendMail({
        from: env.smtp.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      return { status: "SENT" };
    } catch (err) {
      logger.error("Email send failed", { err, to: message.to });
      return { status: "FAILED", error: err instanceof Error ? err.message.slice(0, 500) : "Unknown error" };
    }
  },
};
