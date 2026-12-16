import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-700">
            <ChevronLeft className="size-4" aria-hidden="true" /> {back.label}
          </Link>
        )}
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={clsx("card", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={clsx("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, icon, tone = "brand", href }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "brand" | "navy" | "amber" | "emerald" | "rose"; href?: string }) {
  const tones = {
    brand: "bg-brand-100 text-brand-700",
    navy: "bg-navy-700 text-white",
    amber: "bg-amber-100 text-amber-700",
    emerald: "bg-emerald-100 text-emerald-700",
    rose: "bg-rose-100 text-rose-700",
  };
  const body = (
    <div className="card flex h-full items-start gap-4 p-5 transition hover:shadow-lift">
      {icon && <span className={clsx("flex size-11 shrink-0 items-center justify-center rounded-xl", tones[tone])}>{icon}</span>}
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold text-navy-700">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="font-semibold text-navy-700">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Pagination({ page, pageCount, makeHref }: { page: number; pageCount: number; makeHref: (p: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
      <span className="text-slate-500">Page {page} of {pageCount}</span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={makeHref(page - 1)} className="btn btn-outline btn-sm"><ChevronLeft className="size-4" aria-hidden="true" /> Previous</Link>
        ) : (
          <span className="btn btn-outline btn-sm opacity-40">Previous</span>
        )}
        {page < pageCount ? (
          <Link href={makeHref(page + 1)} className="btn btn-outline btn-sm">Next <ChevronRight className="size-4" aria-hidden="true" /></Link>
        ) : (
          <span className="btn btn-outline btn-sm opacity-40">Next</span>
        )}
      </div>
    </nav>
  );
}

/** Simple SVG bar chart (server-rendered, accessible table fallback). */
export function BarChart({ data, formatValue, formatLabel, height = 180 }: { data: { key: string; value: number }[]; formatValue: (v: number) => string; formatLabel: (k: string) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barW = 100 / data.length;
  return (
    <figure>
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <line key={f} x1="0" x2="100" y1={height - f * (height - 10)} y2={height - f * (height - 10)} stroke="#e2e8f0" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
          ))}
          {data.map((d, i) => {
            const h = (d.value / max) * (height - 10);
            return (
              <rect
                key={d.key}
                x={i * barW + barW * 0.18}
                y={height - h}
                width={barW * 0.64}
                height={Math.max(h, d.value > 0 ? 1 : 0)}
                rx="0.8"
                fill={i === data.length - 1 ? "#0C4A6E" : "#38BDF8"}
              >
                <title>{`${formatLabel(d.key)}: ${formatValue(d.value)}`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex text-[10px] text-slate-400">
        {data.map((d, i) => (
          <span key={d.key} className="flex-1 text-center" style={{ visibility: data.length > 8 && i % 2 === 1 ? "hidden" : "visible" }}>
            {formatLabel(d.key)}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Revenue</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}><th>{formatLabel(d.key)}</th><td>{formatValue(d.value)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
