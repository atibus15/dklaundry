import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/admin/delete-button";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteServiceAction } from "../../catalog-actions";
import { ServiceForm } from "../service-form";

export const metadata = { title: "Edit service" };

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageUser("catalog:manage");
  const { id } = await params;
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service) notFound();
  return (
    <>
      <PageHeader
        back={{ href: "/admin/services", label: "Services" }}
        title={service.name}
        actions={<DeleteButton action={deleteServiceAction} id={service.id} confirm="Delete this service? Services used by orders cannot be deleted; deactivate them instead." />}
      />
      <Panel className="max-w-3xl">
        <ServiceForm service={service} />
      </Panel>
    </>
  );
}
