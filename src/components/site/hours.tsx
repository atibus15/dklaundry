import clsx from "clsx";
import type { HoursSettings } from "@/lib/settings-schema";
import { DAY_NAMES, dayOfWeek, formatHHMM, manilaDateString } from "@/lib/time";

/** Operating hours list, or a "call us" notice until hours are configured. */
export function HoursList({ hours, phoneDisplay, className }: { hours: HoursSettings; phoneDisplay: string; className?: string }) {
  if (!hours.configured || hours.days.length === 0) {
    return (
      <p className={clsx("text-sm text-slate-600", className)}>
        Operating hours will be posted soon. Please call or message us at <strong className="text-navy-700">{phoneDisplay}</strong> before visiting.
      </p>
    );
  }
  const today = dayOfWeek(manilaDateString());
  // Show Monday first.
  const ordered = [1, 2, 3, 4, 5, 6, 0].map((d) => hours.days.find((x) => x.day === d) ?? { day: d, closed: true, open: "", close: "" });
  return (
    <div className={className}>
      <dl className="divide-y divide-slate-100 text-sm">
        {ordered.map((d) => (
          <div key={d.day} className={clsx("flex justify-between gap-4 py-2", d.day === today && "font-semibold text-navy-700")}>
            <dt>
              {DAY_NAMES[d.day]}
              {d.day === today && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] tracking-wide uppercase">Today</span>}
            </dt>
            <dd className={d.closed ? "text-slate-400" : ""}>{d.closed ? "Closed" : `${formatHHMM(d.open)} – ${formatHHMM(d.close)}`}</dd>
          </div>
        ))}
      </dl>
      {hours.note && <p className="mt-3 text-xs text-slate-500">{hours.note}</p>}
    </div>
  );
}
