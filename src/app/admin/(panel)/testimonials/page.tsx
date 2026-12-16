import type { Testimonial } from "@prisma/client";
import { ActionForm, Checkbox, Input, SubmitButton, Textarea } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { EmptyState, PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteTestimonialAction, saveTestimonialAction } from "../content-actions";

export const metadata = { title: "Testimonials" };

function TestimonialForm({ t }: { t?: Testimonial }) {
  return (
    <ActionForm action={saveTestimonialAction} resetOnSuccess={!t} className="grid gap-3 sm:grid-cols-2">
      {t && <input type="hidden" name="id" value={t.id} />}
      <Input label="Customer name" name="name" defaultValue={t?.name} required hint="First name or initials are fine." />
      <Input label="Location / type" name="location" defaultValue={t?.location ?? ""} placeholder="e.g. Centro, Santa Ana" />
      <Textarea label="Testimonial" name="content" defaultValue={t?.content} required rows={3} className="sm:col-span-2" />
      <Input label="Rating (1–5, optional)" name="rating" type="number" min="1" max="5" defaultValue={t?.rating?.toString() ?? ""} />
      <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={String(t?.sortOrder ?? 0)} />
      <Checkbox name="isPublished" defaultChecked={t?.isPublished ?? true} label="Published" className="sm:col-span-2" />
      {!t && <Checkbox name="confirmGenuine" label="This is a genuine review from a real customer, shared with their permission." className="sm:col-span-2" />}
      <div><SubmitButton>{t ? "Save" : "Add testimonial"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function TestimonialsPage() {
  await requirePageUser("content:manage");
  const items = await prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
  return (
    <>
      <PageHeader title="Testimonials" description="Only publish genuine customer reviews (for example, from your Facebook page) with the customer's permission." />
      <div className="max-w-3xl space-y-4">
        {items.length === 0 && <EmptyState title="No testimonials yet">Until you add some, the homepage invites customers to review you on Facebook.</EmptyState>}
        {items.map((t) => (
          <Panel key={t.id} title={`${t.name}${t.isPublished ? "" : " (hidden)"}`} actions={<DeleteButton action={deleteTestimonialAction} id={t.id} />}>
            <TestimonialForm t={t} />
          </Panel>
        ))}
        <Panel title="Add a testimonial"><TestimonialForm /></Panel>
      </div>
    </>
  );
}
