import type { Faq } from "@prisma/client";
import { ActionForm, Checkbox, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteFaqAction, saveFaqAction } from "../content-actions";

export const metadata = { title: "FAQs" };

function FaqForm({ f }: { f?: Faq }) {
  return (
    <ActionForm action={saveFaqAction} resetOnSuccess={!f} className="grid gap-3">
      {f && <input type="hidden" name="id" value={f.id} />}
      <Input label="Question" name="question" defaultValue={f?.question} required />
      <Textarea label="Answer" name="answer" defaultValue={f?.answer} required rows={3} />
      <div className="flex flex-wrap items-end gap-4">
        <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={String(f?.sortOrder ?? 0)} className="w-32" />
        <Checkbox name="isPublished" defaultChecked={f?.isPublished ?? true} label="Published" className="pb-3" />
      </div>
      <div><SubmitButton>{f ? "Save" : "Add FAQ"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function FaqsPage() {
  await requirePageUser("content:manage");
  const faqs = await prisma.faq.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageHeader title="Frequently asked questions" description="Shown on the homepage and in Google FAQ structured data." />
      <div className="max-w-3xl space-y-4">
        {faqs.map((f) => (
          <Panel key={f.id} title={`${f.question}${f.isPublished ? "" : " (hidden)"}`} actions={<DeleteButton action={deleteFaqAction} id={f.id} />}>
            <FaqForm f={f} />
          </Panel>
        ))}
        <Panel title="Add a question"><FaqForm /></Panel>
      </div>
    </>
  );
}
