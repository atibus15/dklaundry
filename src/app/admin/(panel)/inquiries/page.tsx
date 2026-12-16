import Link from "next/link";
import { Mail, MessageSquare, Phone } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { smsHref, telHref } from "@/lib/links";
import { formatPhMobile } from "@/lib/phone";
import { can } from "@/lib/rbac";
import { formatDateTime } from "@/lib/time";
import { deleteInquiryAction, setInquiryStatusAction } from "../content-actions";

export const metadata = { title: "Inquiries" };

const TABS = [
  { value: "open", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "all", label: "All" },
];

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requirePageUser("inquiries:manage");
  const { tab = "open" } = await searchParams;
  const where = tab === "open" ? { status: { in: ["NEW", "READ"] as ("NEW" | "READ")[] } } : tab === "RESOLVED" ? { status: "RESOLVED" as const } : {};
  const items = await prisma.inquiry.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <>
      <PageHeader title="Inquiries" description="Messages sent from the Contact page." />
      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Link key={t.value} href={`/admin/inquiries?tab=${t.value}`} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ${tab === t.value ? "bg-navy-700 text-white ring-navy-700" : "bg-white text-slate-600 ring-slate-200"}`}>{t.label}</Link>
        ))}
      </div>
      {items.length === 0 ? (
        <EmptyState title="No inquiries here" />
      ) : (
        <div className="space-y-3">
          {items.map((i) => (
            <article key={i.id} className={`card p-5 ${i.status === "NEW" ? "ring-2 ring-brand-300" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-navy-700">
                    {i.name}
                    {i.status === "NEW" && <span className="ml-2 rounded-full bg-brand-400 px-2 py-0.5 text-[10px] font-bold text-navy-900 uppercase">New</span>}
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(i.createdAt)}{i.subject ? ` · ${i.subject}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {i.mobile && <a href={telHref(i.mobile)} className="btn btn-outline btn-sm"><Phone className="size-3.5" aria-hidden="true" /> {formatPhMobile(i.mobile)}</a>}
                  {i.mobile && <a href={smsHref(i.mobile)} className="btn btn-outline btn-sm"><MessageSquare className="size-3.5" aria-hidden="true" /> SMS</a>}
                  {i.email && <a href={`mailto:${i.email}?subject=${encodeURIComponent(`Re: ${i.subject ?? "Your inquiry"}`)}`} className="btn btn-outline btn-sm"><Mail className="size-3.5" aria-hidden="true" /> Email</a>}
                </div>
              </div>
              <p className="mt-3 text-sm whitespace-pre-line text-slate-700">{i.message}</p>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {(["READ", "RESOLVED", "NEW"] as const).filter((s) => s !== i.status).map((s) => (
                  <ActionForm key={s} action={setInquiryStatusAction} showMessage={false}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="status" value={s} />
                    <SubmitButton className="btn btn-ghost btn-sm">Mark {s === "NEW" ? "unread" : s.toLowerCase()}</SubmitButton>
                  </ActionForm>
                ))}
                {can(user.role, "content:manage") && <DeleteButton action={deleteInquiryAction} id={i.id} confirm="Delete this inquiry?" />}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
