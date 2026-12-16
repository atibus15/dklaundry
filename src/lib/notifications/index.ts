import "server-only";
import type { NotificationEvent, Order } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { logger } from "../logger";
import { formatPeso, toCents, fromCents } from "../money";
import { formatPhMobile } from "../phone";
import { formatAddress, getAllSettings, type SettingsMap } from "../settings";
import { STATUS_LABELS } from "../status";
import { formatDate, formatTime } from "../time";
import { emailChannel } from "./email";
import { DEFAULT_TEMPLATES, renderTemplate, textToHtmlEmail, type TemplateVars } from "./templates";
import type { NotificationChannel, SendResult } from "./types";

/** Registered delivery channels. Add SMS/Messenger providers here. */
export const CHANNELS: NotificationChannel[] = [emailChannel];

type OrderForVars = Pick<
  Order,
  | "reference"
  | "customerName"
  | "status"
  | "total"
  | "amountPaid"
  | "pricesFinal"
  | "preferredPickupDate"
  | "preferredPickupSlot"
  | "scheduledPickupAt"
  | "pickupSlot"
  | "scheduledDeliveryAt"
  | "deliverySlot"
  | "addressLine"
  | "barangay"
  | "landmark"
>;

export function buildOrderVars(order: OrderForVars, settings: SettingsMap): TemplateVars {
  const b = settings.business;
  const due = Math.max(0, toCents(order.total) - toCents(order.amountPaid));
  const address = order.addressLine
    ? [order.addressLine, order.barangay, b.municipality].filter(Boolean).join(", ")
    : `${b.name}, ${formatAddress(b)}`;
  return {
    customerName: order.customerName.split(" ")[0] || order.customerName,
    reference: order.reference,
    status: STATUS_LABELS[order.status],
    trackingUrl: `${env.siteUrl}/track?ref=${encodeURIComponent(order.reference)}`,
    businessName: b.name,
    businessPhone: formatPhMobile(b.mobile),
    total: order.pricesFinal ? formatPeso(order.total) : "to be confirmed",
    amountDue: order.pricesFinal ? formatPeso(fromCents(due)) : "to be confirmed",
    pickupDate: order.scheduledPickupAt
      ? formatDate(order.scheduledPickupAt)
      : order.preferredPickupDate
        ? formatDate(order.preferredPickupDate)
        : "",
    pickupTime: order.pickupSlot || (order.scheduledPickupAt ? formatTime(order.scheduledPickupAt) : order.preferredPickupSlot || ""),
    deliveryDate: order.scheduledDeliveryAt ? formatDate(order.scheduledDeliveryAt) : "",
    deliveryTime: order.deliverySlot || (order.scheduledDeliveryAt ? formatTime(order.scheduledDeliveryAt) : ""),
    address,
  };
}

async function getTemplate(event: NotificationEvent) {
  const t = await prisma.notificationTemplate.findUnique({ where: { event } });
  if (t) return t;
  const d = DEFAULT_TEMPLATES.find((x) => x.event === event)!;
  return { ...d, emailEnabled: true };
}

/** Render a template for an order (used by the prefilled message generator too). */
export async function renderOrderMessage(orderId: string, event: NotificationEvent) {
  const [order, settings, template] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId } }),
    getAllSettings(),
    getTemplate(event),
  ]);
  if (!order) throw new Error("Order not found");
  const vars = buildOrderVars(order, settings);
  return {
    order,
    settings,
    template,
    subject: renderTemplate(template.emailSubject, vars),
    text: renderTemplate(template.emailBody, vars),
    shortText: renderTemplate(template.shortMessage, vars),
  };
}

/**
 * Send a customer notification for an order through every configured
 * channel for which the customer has an address. Every attempt is logged.
 * Never throws.
 */
export async function sendOrderNotification(
  orderId: string,
  event: NotificationEvent,
  opts: { force?: boolean } = {},
): Promise<{ channel: string; result: SendResult }[]> {
  const results: { channel: string; result: SendResult }[] = [];
  try {
    const msg = await renderOrderMessage(orderId, event);
    const { order, settings, template } = msg;
    for (const channel of CHANNELS) {
      const to = channel.addressField === "email" ? order.email : order.mobile;
      if (!to) continue;
      let result: SendResult;
      if (channel.id === "email" && !opts.force && (!template.emailEnabled || !settings.notifications.sendCustomerEmails)) {
        result = { status: "SKIPPED", error: "Customer emails disabled for this event" };
      } else {
        result = await channel.send({
          to,
          subject: msg.subject,
          text: msg.text,
          html: textToHtmlEmail(msg.text, settings.business.name),
          shortText: msg.shortText,
        });
      }
      results.push({ channel: channel.id, result });
      await prisma.notificationLog.create({
        data: { orderId, event, channel: channel.id, recipient: to, status: result.status, error: result.error },
      });
    }
  } catch (err) {
    logger.error("sendOrderNotification failed", { err, orderId, event });
  }
  return results;
}

/** Internal alert to the shop (new booking / new inquiry). Never throws. */
export async function sendAdminAlert(subject: string, text: string) {
  try {
    const settings = await getAllSettings();
    const to = settings.notifications.adminAlertEmail || env.adminNotifyEmail;
    if (!to || !emailChannel.isConfigured()) return;
    await emailChannel.send({
      to,
      subject,
      text,
      html: textToHtmlEmail(text, settings.business.name),
      shortText: subject,
    });
  } catch (err) {
    logger.error("sendAdminAlert failed", { err });
  }
}
