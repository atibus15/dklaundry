import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { Icon } from "@/components/ui/icon";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { minimumText, PRICING_TYPE_LABELS, servicePriceText } from "@/lib/service-format";

export const metadata = { title: "Services" };

export default async function ServicesAdminPage() {
  await requirePageUser("catalog:manage");
  const services = await prisma.service.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return (
    <>
      <PageHeader
        title="Services"
        description="Descriptions, prices, minimum weight and turnaround times shown on the website and used for estimates."
        actions={<Link href="/admin/services/new" className="btn btn-primary"><Plus className="size-4" aria-hidden="true" /> Add service</Link>}
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => (
          <Link key={s.id} href={`/admin/services/${s.id}`} className="card block p-5 transition hover:shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Icon name={s.icon} className="size-5" /></span>
              <span className={`badge ${s.isActive ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-500 ring-slate-200"}`}>{s.isActive ? "Active" : "Hidden"}</span>
            </div>
            <h2 className="mt-4 font-semibold">{s.name}</h2>
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{s.shortDescription}</p>
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">{PRICING_TYPE_LABELS[s.pricingType]}</dt><dd className={servicePriceText(s) ? "font-semibold text-navy-700" : "font-semibold text-amber-600"}>{servicePriceText(s) ?? "No price set"}</dd></div>
              {minimumText(s) && <div className="flex justify-between"><dt className="text-slate-500">Minimum</dt><dd>{minimumText(s)}</dd></div>}
              <div className="flex justify-between"><dt className="text-slate-500">Turnaround</dt><dd>{s.turnaround ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Bookable online</dt><dd>{s.isBookable ? "Yes" : "No"}</dd></div>
            </dl>
          </Link>
        ))}
      </div>
    </>
  );
}
