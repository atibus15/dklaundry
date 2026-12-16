import type { NotificationEvent } from "@prisma/client";

/** Placeholders available in every template. */
export const TEMPLATE_VARIABLES = [
  "customerName",
  "reference",
  "status",
  "trackingUrl",
  "businessName",
  "businessPhone",
  "total",
  "amountDue",
  "pickupDate",
  "pickupTime",
  "deliveryDate",
  "deliveryTime",
  "address",
] as const;

export type TemplateVars = Partial<Record<(typeof TEMPLATE_VARIABLES)[number], string>>;

/** Replace {{name}} placeholders; unknown placeholders are left empty. */
export function renderTemplate(template: string, vars: TemplateVars): string {
  return template.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (_, key: string) => {
    const v = (vars as Record<string, string | undefined>)[key];
    return v ?? "";
  });
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Plain text → minimal, safe HTML email body. */
export function textToHtmlEmail(text: string, businessName: string): string {
  const body = escapeHtml(text)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  const linked = body.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0369a1">$1</a>');
  return `<!doctype html><html><body style="margin:0;background:#f0f9ff;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;padding:24px">
<div style="background:#0c4a6e;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">${escapeHtml(businessName)}</div>
<div style="background:#fff;padding:20px;border-radius:0 0 12px 12px;font-size:15px;line-height:1.5">${linked}</div>
</div></body></html>`;
}

export interface DefaultTemplate {
  event: NotificationEvent;
  name: string;
  emailSubject: string;
  emailBody: string;
  shortMessage: string;
}

export const DEFAULT_TEMPLATES: DefaultTemplate[] = [
  {
    event: "BOOKING_CONFIRMATION",
    name: "Booking confirmation",
    emailSubject: "We received your booking {{reference}}",
    emailBody:
      "Hi {{customerName}},\n\nThank you for booking with {{businessName}}. Your booking reference is {{reference}}.\n\nPreferred pickup/drop-off: {{pickupDate}} {{pickupTime}}\nAddress: {{address}}\n\nWe will contact you shortly to confirm your booking. You can track your order anytime at {{trackingUrl}} using your reference number and mobile number.\n\nQuestions? Call or text us at {{businessPhone}}.\n\n{{businessName}}",
    shortMessage:
      "Hi {{customerName}}! {{businessName}} received your booking {{reference}} for {{pickupDate}} {{pickupTime}}. We'll confirm shortly. Track: {{trackingUrl}}",
  },
  {
    event: "PICKUP_CONFIRMATION",
    name: "Pickup confirmation",
    emailSubject: "Pickup scheduled for {{reference}}",
    emailBody:
      "Hi {{customerName}},\n\nYour laundry pickup for booking {{reference}} is scheduled on {{pickupDate}} {{pickupTime}} at {{address}}.\n\nPlease have your laundry ready. Track your order at {{trackingUrl}}.\n\n{{businessName}} · {{businessPhone}}",
    shortMessage:
      "Hi {{customerName}}! Your {{businessName}} pickup ({{reference}}) is scheduled on {{pickupDate}} {{pickupTime}}. Please have your laundry ready. Thank you!",
  },
  {
    event: "LAUNDRY_READY",
    name: "Laundry ready",
    emailSubject: "Your laundry is ready ({{reference}})",
    emailBody:
      "Hi {{customerName}},\n\nGood news! Your laundry for order {{reference}} is clean and ready.\n\nTotal: {{total}}\nAmount due: {{amountDue}}\n\nTrack your order at {{trackingUrl}}.\n\n{{businessName}} · {{businessPhone}}",
    shortMessage:
      "Hi {{customerName}}! Your laundry ({{reference}}) is ready at {{businessName}}. Amount due: {{amountDue}}. Thank you!",
  },
  {
    event: "OUT_FOR_DELIVERY",
    name: "Out for delivery",
    emailSubject: "Your laundry is on the way ({{reference}})",
    emailBody:
      "Hi {{customerName}},\n\nYour laundry for order {{reference}} is out for delivery to {{address}}.\n\nAmount due: {{amountDue}}\n\nTrack your order at {{trackingUrl}}.\n\n{{businessName}} · {{businessPhone}}",
    shortMessage:
      "Hi {{customerName}}! Your laundry ({{reference}}) is out for delivery. Amount due: {{amountDue}}. - {{businessName}}",
  },
  {
    event: "ORDER_COMPLETED",
    name: "Order completed",
    emailSubject: "Thank you! Order {{reference}} completed",
    emailBody:
      "Hi {{customerName}},\n\nYour order {{reference}} is complete. Thank you for choosing {{businessName}}!\n\nWe hope to serve you again soon. Book your next pickup anytime on our website.\n\n{{businessName}} · {{businessPhone}}",
    shortMessage:
      "Hi {{customerName}}! Order {{reference}} is complete. Thank you for choosing {{businessName}}!",
  },
];
