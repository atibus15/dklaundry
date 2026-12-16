"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import clsx from "clsx";
import { AlertCircle, Banknote, CalendarDays, Check, Loader2, MapPin, Smartphone, Truck, User } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { FieldShell } from "@/components/ui/field";
import { formatPeso } from "@/lib/money";
import { calculatePricing, isWeightBased, pricingTypeUnit, type PricingTypeName } from "@/lib/pricing";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@/lib/status";
import { DELIVERY_OPTION_LABELS, DELIVERY_OPTIONS, deliveryFlags, type DeliveryOption } from "@/lib/validation/booking";

export interface BookingFormData {
  services: {
    id: string;
    slug: string;
    name: string;
    shortDescription: string;
    icon: string;
    pricingType: PricingTypeName;
    price: number | null;
    unitLabel: string | null;
    minimumKg: number | null;
    kgPerLoad: number | null;
    turnaround: string | null;
  }[];
  areas: { id: string; name: string; pickupFee: number | null; deliveryFee: number | null }[];
  slots: { id: string; label: string; daysOfWeek: number[] }[];
  pricing: {
    defaultPickupFee: number | null;
    defaultDeliveryFee: number | null;
    freeDeliveryThreshold: number | null;
    freeThresholdAppliesToPickup: boolean;
    note: string;
  };
  closedDays: number[];
  minDate: string;
  maxDate: string;
  preselectSlug: string | null;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function dow(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function Section({ step, title, icon, children }: { step: number; title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <fieldset className="card p-5 sm:p-7">
      <legend className="sr-only">{title}</legend>
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-navy-700 text-sm font-bold text-white">{step}</span>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {icon}
          {title}
        </h2>
      </div>
      {children}
    </fieldset>
  );
}

export function BookingForm({ data }: { data: BookingFormData }) {
  const router = useRouter();
  const initialService = data.services.find((s) => s.slug === data.preselectSlug)?.id ?? data.services[0]?.id;
  const hasAreas = data.areas.length > 0;

  const [serviceIds, setServiceIds] = useState<string[]>(initialService ? [initialService] : []);
  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>(hasAreas ? "PICKUP_AND_DELIVERY" : "NONE");
  const [areaId, setAreaId] = useState("");
  const [weight, setWeight] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { pickupRequired, deliveryRequired } = deliveryFlags(deliveryOption);
  const needsAddress = pickupRequired || deliveryRequired;
  const selected = data.services.filter((s) => serviceIds.includes(s.id));
  const needsWeight = selected.some((s) => isWeightBased(s.pricingType));
  const area = data.areas.find((a) => a.id === areaId);
  const availableSlots = date ? data.slots.filter((s) => s.daysOfWeek.includes(dow(date))) : data.slots;
  const dateClosed = date && data.closedDays.includes(dow(date));

  const estimate = useMemo(() => {
    const kg = Number(weight) || 0;
    return calculatePricing({
      lines: selected.map((s) => ({
        pricingType: s.pricingType,
        unitPrice: s.price,
        quantity: isWeightBased(s.pricingType) ? kg : s.pricingType === "FIXED" ? 1 : 0,
        minimumKg: s.minimumKg,
        kgPerLoad: s.kgPerLoad,
      })),
      pickupRequired,
      deliveryRequired,
      pickupFee: pickupRequired ? (area?.pickupFee ?? data.pricing.defaultPickupFee) : 0,
      deliveryFee: deliveryRequired ? (area?.deliveryFee ?? data.pricing.defaultDeliveryFee) : 0,
      freeDeliveryThreshold: data.pricing.freeDeliveryThreshold,
      freeThresholdAppliesToPickup: data.pricing.freeThresholdAppliesToPickup,
    });
  }, [selected, weight, pickupRequired, deliveryRequired, area, data.pricing]);

  function toggleService(id: string) {
    setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    const fd = new FormData(e.currentTarget);
    const payload = {
      customerName: fd.get("customerName"),
      mobile: fd.get("mobile"),
      email: fd.get("email"),
      deliveryOption,
      addressLine: needsAddress ? fd.get("addressLine") : "",
      serviceAreaId: needsAddress ? areaId : "",
      landmark: needsAddress ? fd.get("landmark") : "",
      serviceIds,
      estimatedWeightKg: weight,
      preferredDate: date,
      preferredTime: time,
      specialInstructions: fd.get("specialInstructions"),
      paymentMethod,
      promoCode: fd.get("promoCode"),
      acceptTerms: fd.get("acceptTerms") === "on",
      website: fd.get("website") || undefined,
    };
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setErrors(json.fieldErrors ?? {});
        setFormError(json.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        const first = Object.keys(json.fieldErrors ?? {})[0];
        if (first) document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      router.push(`/book/confirmation?ref=${encodeURIComponent(json.reference)}&t=${encodeURIComponent(json.token)}`);
    } catch {
      setFormError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  const err = (k: string) => errors[k];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="space-y-6">
        {/* 1. Services */}
        <Section step={1} title="Choose your services" icon={<Icon name="washing-machine" className="size-5 text-brand-600" />}>
          <div id="f-serviceIds" className="grid gap-3 sm:grid-cols-2">
            {data.services.map((s) => {
              const checked = serviceIds.includes(s.id);
              return (
                <label
                  key={s.id}
                  className={clsx(
                    "relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition",
                    checked ? "border-brand-400 bg-brand-50 ring-2 ring-brand-200" : "border-slate-200 hover:border-brand-300",
                  )}
                >
                  <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleService(s.id)} />
                  <span className={clsx("flex size-10 shrink-0 items-center justify-center rounded-xl", checked ? "bg-brand-400 text-navy-900" : "bg-slate-100 text-slate-500")}>
                    <Icon name={s.icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-navy-700">{s.name}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {s.price !== null ? `${formatPeso(s.price)} / ${pricingTypeUnit(s.pricingType, s.unitLabel)}` : "Price confirmed at the shop"}
                      {s.pricingType === "PER_LOAD" && s.kgPerLoad ? ` (up to ${s.kgPerLoad} kg)` : ""}
                      {s.turnaround ? ` · ${s.turnaround}` : ""}
                    </span>
                  </span>
                  <span className={clsx("absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border", checked ? "border-brand-500 bg-brand-500 text-white" : "border-slate-300")}>
                    {checked && <Check className="size-3.5" aria-hidden="true" />}
                  </span>
                </label>
              );
            })}
          </div>
          {err("serviceIds") && <p className="field-error">{err("serviceIds")}</p>}

          {needsWeight && (
            <div className="mt-5 max-w-xs" id="f-estimatedWeightKg">
              <FieldShell
                label="Estimated laundry weight (kg)"
                name="estimatedWeightKg"
                required
                error={err("estimatedWeightKg")}
                hint="A guess is fine. We weigh your laundry at the shop."
              >
                <input
                  id="estimatedWeightKg"
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={500}
                  step={0.5}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="input"
                  aria-invalid={err("estimatedWeightKg") ? true : undefined}
                  placeholder="e.g. 5"
                />
              </FieldShell>
            </div>
          )}
        </Section>

        {/* 2. Pickup / delivery */}
        <Section step={2} title="Pickup & delivery" icon={<Truck className="size-5 text-brand-600" aria-hidden="true" />}>
          <div id="f-deliveryOption" role="radiogroup" aria-label="Pickup and delivery option" className="grid gap-3 sm:grid-cols-2">
            {DELIVERY_OPTIONS.map((opt) => {
              const needs = opt !== "NONE";
              const disabled = needs && !hasAreas;
              const active = deliveryOption === opt;
              return (
                <label
                  key={opt}
                  className={clsx(
                    "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
                    disabled && "cursor-not-allowed opacity-50",
                    active ? "border-brand-400 bg-brand-50 ring-2 ring-brand-200" : "border-slate-200 hover:border-brand-300",
                  )}
                >
                  <input
                    type="radio"
                    name="deliveryOption"
                    value={opt}
                    checked={active}
                    disabled={disabled}
                    onChange={() => setDeliveryOption(opt)}
                    className="mt-1 accent-sky-600"
                  />
                  <span>
                    <span className="block font-semibold text-navy-700">{DELIVERY_OPTION_LABELS[opt].title}</span>
                    <span className="block text-xs text-slate-500">{DELIVERY_OPTION_LABELS[opt].text}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {!hasAreas && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Pickup and delivery areas are still being set up. You can book a drop-off now, or call us to arrange a pickup.
            </p>
          )}

          {needsAddress && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2" id="f-addressLine">
                <FieldShell label="Complete address" name="addressLine" required error={err("addressLine")} hint="House no., street / purok, sitio">
                  <input id="addressLine" name="addressLine" autoComplete="street-address" className="input" maxLength={300} aria-invalid={err("addressLine") ? true : undefined} />
                </FieldShell>
              </div>
              <div id="f-serviceAreaId">
                <FieldShell label="Barangay" name="serviceAreaId" required error={err("serviceAreaId")} hint="Santa Ana, Cagayan">
                  <select id="serviceAreaId" value={areaId} onChange={(e) => setAreaId(e.target.value)} className="input" aria-invalid={err("serviceAreaId") ? true : undefined}>
                    <option value="">Select barangay</option>
                    {data.areas.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </FieldShell>
              </div>
              <div id="f-landmark">
                <FieldShell label="Nearby landmark" name="landmark" error={err("landmark")} hint="Helps our rider find you">
                  <input id="landmark" name="landmark" className="input" maxLength={200} placeholder="e.g. beside the chapel" />
                </FieldShell>
              </div>
            </div>
          )}
        </Section>

        {/* 3. Schedule */}
        <Section step={3} title={pickupRequired ? "Preferred pickup schedule" : "Preferred drop-off schedule"} icon={<CalendarDays className="size-5 text-brand-600" aria-hidden="true" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div id="f-preferredDate">
              <FieldShell
                label={pickupRequired ? "Pickup date" : "Drop-off date"}
                name="preferredDate"
                required
                error={err("preferredDate") || (dateClosed ? `We are closed on ${DAY_NAMES[dow(date)]}s.` : undefined)}
              >
                <input
                  id="preferredDate"
                  type="date"
                  min={data.minDate}
                  max={data.maxDate}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTime("");
                  }}
                  className="input"
                  aria-invalid={err("preferredDate") || dateClosed ? true : undefined}
                />
              </FieldShell>
            </div>
            <div id="f-preferredTime">
              {data.slots.length > 0 ? (
                <FieldShell label={pickupRequired ? "Pickup time" : "Drop-off time"} name="preferredTime" required error={err("preferredTime")}>
                  <select id="preferredTime" value={time} onChange={(e) => setTime(e.target.value)} className="input" aria-invalid={err("preferredTime") ? true : undefined}>
                    <option value="">{date ? (availableSlots.length ? "Select a time slot" : "No slots on this day") : "Select a date first"}</option>
                    {availableSlots.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </FieldShell>
              ) : (
                <FieldShell label={pickupRequired ? "Preferred pickup time" : "Preferred drop-off time"} name="preferredTime" required error={err("preferredTime")} hint="We will confirm the exact time with you.">
                  <input id="preferredTime" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input" aria-invalid={err("preferredTime") ? true : undefined} />
                </FieldShell>
              )}
            </div>
          </div>
        </Section>

        {/* 4. Contact */}
        <Section step={4} title="Your details" icon={<User className="size-5 text-brand-600" aria-hidden="true" />}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2" id="f-customerName">
              <FieldShell label="Full name" name="customerName" required error={err("customerName")}>
                <input id="customerName" name="customerName" autoComplete="name" className="input" maxLength={120} aria-invalid={err("customerName") ? true : undefined} />
              </FieldShell>
            </div>
            <div id="f-mobile">
              <FieldShell label="Mobile number" name="mobile" required error={err("mobile")} hint="We'll text or call this number. Also used to track your order.">
                <input id="mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" className="input" maxLength={20} aria-invalid={err("mobile") ? true : undefined} />
              </FieldShell>
            </div>
            <div id="f-email">
              <FieldShell label="Email address (optional)" name="email" error={err("email")} hint="For email updates about your order.">
                <input id="email" name="email" type="email" autoComplete="email" className="input" maxLength={200} aria-invalid={err("email") ? true : undefined} />
              </FieldShell>
            </div>
            <div className="sm:col-span-2" id="f-specialInstructions">
              <FieldShell label="Special instructions" name="specialInstructions" error={err("specialInstructions")} hint="e.g. separate whites, delicate items, gate code">
                <textarea id="specialInstructions" name="specialInstructions" rows={3} maxLength={1000} className="input" />
              </FieldShell>
            </div>
          </div>
          {/* Honeypot (hidden from people and screen readers) */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
        </Section>

        {/* 5. Payment */}
        <Section step={5} title="Payment method" icon={<Banknote className="size-5 text-brand-600" aria-hidden="true" />}>
          <div id="f-paymentMethod" role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PAYMENT_METHODS.map((m) => (
              <label
                key={m}
                className={clsx(
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition",
                  paymentMethod === m ? "border-brand-400 bg-brand-50 text-navy-700 ring-2 ring-brand-200" : "border-slate-200 text-slate-600 hover:border-brand-300",
                )}
              >
                <input type="radio" name="paymentMethod" value={m} checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} className="sr-only" />
                {m === "CASH" ? <Banknote className="size-4" aria-hidden="true" /> : <Smartphone className="size-4" aria-hidden="true" />}
                {PAYMENT_METHOD_LABELS[m as keyof typeof PAYMENT_METHOD_LABELS]}
              </label>
            ))}
          </div>
          <p className="field-hint mt-3">You pay after we confirm the final amount. No payment is collected on this website.</p>
          <div className="mt-5 max-w-xs" id="f-promoCode">
            <FieldShell label="Promo code (optional)" name="promoCode" error={err("promoCode")}>
              <input id="promoCode" name="promoCode" className="input uppercase" maxLength={40} autoComplete="off" />
            </FieldShell>
          </div>
        </Section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-24">
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-navy-700 to-navy-900 px-6 py-5 text-white">
            <h2 className="font-display text-lg font-semibold text-white">Booking summary</h2>
            <p className="text-xs text-brand-200">Estimate only. Final price after weighing.</p>
          </div>
          <div className="space-y-4 p-6 text-sm">
            <ul className="space-y-2">
              {selected.length === 0 && <li className="text-slate-500">No services selected</li>}
              {selected.map((s, i) => (
                <li key={s.id} className="flex justify-between gap-3">
                  <span className="text-slate-700">
                    {s.name}
                    {s.pricingType === "PER_KG" && estimate.lines[i] && estimate.lines[i].billableQuantity > 0 && (
                      <span className="block text-xs text-slate-500">{estimate.lines[i].billableQuantity} kg</span>
                    )}
                    {s.pricingType === "PER_LOAD" && estimate.lines[i] && estimate.lines[i].billableQuantity > 0 && (
                      <span className="block text-xs text-slate-500">
                        {Number(weight)} kg = {estimate.lines[i].billableQuantity} load{estimate.lines[i].billableQuantity === 1 ? "" : "s"}
                      </span>
                    )}
                    {s.pricingType === "PER_ITEM" && <span className="block text-xs text-slate-500">Counted at the shop</span>}
                  </span>
                  <span className="font-medium text-navy-700">{estimate.lines[i]?.priced ? formatPeso(estimate.lines[i].lineTotal) : "TBC"}</span>
                </li>
              ))}
            </ul>
            {(pickupRequired || deliveryRequired) && (
              <ul className="space-y-2 border-t border-slate-100 pt-4">
                {pickupRequired && (
                  <li className="flex justify-between"><span>Pickup fee</span><span>{(area?.pickupFee ?? data.pricing.defaultPickupFee ?? null) === null ? "TBC" : formatPeso(estimate.pickupFee)}</span></li>
                )}
                {deliveryRequired && (
                  <li className="flex justify-between">
                    <span>Delivery fee</span>
                    <span>{estimate.freeDeliveryApplied ? <span className="font-semibold text-emerald-600">Free</span> : (area?.deliveryFee ?? data.pricing.defaultDeliveryFee ?? null) === null ? "TBC" : formatPeso(estimate.deliveryFee)}</span>
                  </li>
                )}
              </ul>
            )}
            <div className="flex items-end justify-between border-t border-slate-100 pt-4">
              <span className="font-semibold text-navy-700">Estimated total</span>
              <span className="font-display text-2xl font-bold text-navy-700">{estimate.complete ? formatPeso(estimate.total) : estimate.total > 0 ? `${formatPeso(estimate.total)}+` : "TBC"}</span>
            </div>
            {!estimate.complete && <p className="text-xs text-slate-500">TBC = to be confirmed by our staff.</p>}
            {area && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="size-3.5" aria-hidden="true" /> {area.name}, Santa Ana</p>
            )}

            <label className="flex items-start gap-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600" id="f-acceptTerms">
              <input type="checkbox" name="acceptTerms" className="mt-0.5 size-4 accent-sky-600" />
              <span>
                I agree to the <Link href="/terms" target="_blank" className="font-semibold text-brand-700 underline">Terms &amp; Conditions</Link> and consent to the processing of my personal data as described in the{" "}
                <Link href="/privacy" target="_blank" className="font-semibold text-brand-700 underline">Privacy Notice</Link>.
              </span>
            </label>
            {err("acceptTerms") && <p className="field-error">{err("acceptTerms")}</p>}

            {formError && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {formError}
              </p>
            )}
            <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
              {submitting ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Check className="size-5" aria-hidden="true" />}
              {submitting ? "Submitting…" : "Submit booking"}
            </button>
          </div>
        </div>
      </aside>
    </form>
  );
}
