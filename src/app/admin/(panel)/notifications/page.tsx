import Link from "next/link";
import { ActionForm, Checkbox, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { emailChannel } from "@/lib/notifications/email";
import { TEMPLATE_VARIABLES } from "@/lib/notifications/templates";
import { getSetting } from "@/lib/settings";
import { NOTIFICATION_EVENT_LABELS } from "@/lib/status";
import { formatDateTime } from "@/lib/time";
import { saveNotificationSettingsAction, saveTemplateAction, sendTestEmailAction } from "../system-actions";

export const metadata = { title: "Notifications" };

const WHEN: Record<string, string> = {
  BOOKING_CONFIRMATION: "Sent when a customer submits an online booking.",
  PICKUP_CONFIRMATION: "Sent when an order is marked Scheduled for Pickup.",
  LAUNDRY_READY: "Sent when an order is marked Ready for Collection.",
  OUT_FOR_DELIVERY: "Sent when an order is marked Out for Delivery.",
  ORDER_COMPLETED: "Sent when an order is marked Completed.",
};

export default async function NotificationsPage() {
  const user = await requirePageUser("notifications:manage");
  const [templates, settings, log] = await Promise.all([
    prisma.notificationTemplate.findMany({ orderBy: { event: "asc" } }),
    getSetting("notifications"),
    prisma.notificationLog.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { order: { select: { id: true, reference: true } } } }),
  ]);
  const smtp = emailChannel.isConfigured();

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Email templates for customer updates. The short message is used by the prefilled message generator (SMS, Messenger, Viber) on each order."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Placeholders: {TEMPLATE_VARIABLES.map((v) => <code key={v} className="mr-1.5 rounded bg-slate-100 px-1 py-0.5">{`{{${v}}}`}</code>)}
          </p>
          {templates.map((t) => (
            <Panel key={t.id} title={NOTIFICATION_EVENT_LABELS[t.event]} description={WHEN[t.event]}>
              <ActionForm action={saveTemplateAction} className="grid gap-3">
                <input type="hidden" name="id" value={t.id} />
                <Input label="Email subject" name="emailSubject" defaultValue={t.emailSubject} required />
                <Textarea label="Email body" name="emailBody" defaultValue={t.emailBody} rows={7} required />
                <Textarea label="Short message (SMS / chat)" name="shortMessage" defaultValue={t.shortMessage} rows={3} required />
                <Checkbox name="emailEnabled" defaultChecked={t.emailEnabled} label="Send this email automatically" />
                <div><SubmitButton>Save template</SubmitButton></div>
              </ActionForm>
            </Panel>
          ))}
        </div>
        <div className="space-y-6">
          <Panel title="Email delivery" description={smtp ? "SMTP is configured." : "SMTP is not configured: emails are logged as skipped. Set SMTP_* variables in .env."}>
            <ActionForm action={saveNotificationSettingsAction} className="space-y-3">
              <Checkbox name="sendCustomerEmails" defaultChecked={settings.sendCustomerEmails} label="Send automatic emails to customers" hint="Only to customers who gave an email address." />
              <Input label="Shop alert email" name="adminAlertEmail" type="email" defaultValue={settings.adminAlertEmail} hint="Receives new booking and inquiry alerts." />
              <SubmitButton>Save</SubmitButton>
            </ActionForm>
            <ActionForm action={sendTestEmailAction} className="mt-5 flex items-end gap-2 border-t border-slate-100 pt-4">
              <Input label="Send a test email to" name="to" type="email" defaultValue={user.email} className="flex-1" />
              <SubmitButton className="btn btn-outline" pendingText="Sending…">Send test</SubmitButton>
            </ActionForm>
          </Panel>
          <Panel title="Recent notifications" bodyClassName="p-0">
            {log.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {log.map((n) => (
                  <li key={n.id} className="px-5 py-2.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium text-navy-700">{NOTIFICATION_EVENT_LABELS[n.event]}</span>
                      <span className={n.status === "SENT" ? "text-emerald-600" : n.status === "FAILED" ? "text-rose-600" : "text-slate-400"}>{n.status.toLowerCase()}</span>
                    </div>
                    <div className="text-slate-500">
                      {n.order && <Link href={`/admin/orders/${n.order.id}`} className="font-mono hover:underline">{n.order.reference}</Link>} · {n.channel} · {n.recipient} · {formatDateTime(n.createdAt)}
                    </div>
                    {n.error && <div className="text-slate-400">{n.error}</div>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
