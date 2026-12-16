import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { ServiceForm } from "../service-form";

export const metadata = { title: "Add service" };

export default async function NewServicePage() {
  await requirePageUser("catalog:manage");
  return (
    <>
      <PageHeader back={{ href: "/admin/services", label: "Services" }} title="Add service" />
      <Panel className="max-w-3xl">
        <ServiceForm />
      </Panel>
    </>
  );
}
