"use client";

import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { AlertCircle, Check, Loader2, Search, XCircle } from "lucide-react";
import type { OrderStatus, PaymentStatus } from "@prisma/client";
import { formatPeso } from "@/lib/money";
import { PAYMENT_STATUS_LABELS, STATUS_DESCRIPTIONS, STATUS_LABELS, timelineState } from "@/lib/status";
import { formatDate, formatDateTime } from "@/lib/time";

interface TrackedOrder {
  reference: string;
  customerFirstName: string;
  status: OrderStatus;
  pickupRequired: boolean;
  deliveryRequired: boolean;
  preferredPickupDate: string | null;
  preferredPickupSlot: string | null;
  scheduledPickupAt: string | null;
  pickupSlot: string | null;
  scheduledDeliveryAt: string | null;
  deliverySlot: string | null;
  items: { name: string }[];
  weightKg: number | null;
  pricesFinal: boolean;
  total: number;
  amountPaid: number;
  paymentStatus: PaymentStatus;
  history: { status: OrderStatus; createdAt: string }[];
  createdAt: string;
}

export function TrackOrder({ initialReference }: { initialReference: string }) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: fd.get("reference"), mobile: fd.get("mobile") }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setOrder(null);
        setError(json.error ?? "Something went wrong.");
        setFieldErrors(json.fieldErrors ?? {});
      } else {
        setOrder(json.order);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const historyTime = (status: OrderStatus) => {
    const h = order?.history.filter((x) => x.status === status).at(-1);
    return h ? formatDateTime(new Date(h.createdAt)) : null;
  };

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="card grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6" noValidate>
        <div>
          <label htmlFor="reference" className="label">Reference number</label>
          <input
            id="reference"
            name="reference"
            defaultValue={initialReference}
            placeholder="DK-261216-7KQ4"
            className="input font-mono uppercase"
            autoComplete="off"
            required
            maxLength={20}
            aria-invalid={fieldErrors.reference ? true : undefined}
          />
          {fieldErrors.reference && <p className="field-error">{fieldErrors.reference}</p>}
        </div>
        <div>
          <label htmlFor="mobile" className="label">Mobile number</label>
          <input id="mobile" name="mobile" type="tel" inputMode="tel" placeholder="09XX XXX XXXX" className="input" required maxLength={20} aria-invalid={fieldErrors.mobile ? true : undefined} />
          {fieldErrors.mobile && <p className="field-error">{fieldErrors.mobile}</p>}
        </div>
        <button type="submit" className="btn btn-primary h-[42px]" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
          Track
        </button>
      </form>

      {error && !Object.keys(fieldErrors).length && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {error}
        </p>
      )}

      {order && (
        <div className="card overflow-hidden" aria-live="polite">
          <div className="flex flex-col gap-2 bg-navy-700 px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-brand-200 uppercase">Order</p>
              <p className="font-mono text-2xl font-bold">{order.reference}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-brand-200">Current status</p>
              <p className="text-lg font-semibold">{STATUS_LABELS[order.status]}</p>
            </div>
          </div>

          <div className="p-6">
            <p className="text-slate-600">
              Hi {order.customerFirstName}! {STATUS_DESCRIPTIONS[order.status]}
            </p>

            {order.status === "CANCELLED" ? (
              <div className="mt-6 flex items-center gap-3 rounded-2xl bg-rose-50 p-4 text-rose-700">
                <XCircle className="size-6" aria-hidden="true" /> This order was cancelled. Please contact us if you have questions.
              </div>
            ) : (
              <ol className="relative mt-8 space-y-0">
                {timelineState(order.status, order).map((step, i, arr) => {
                  const time = historyTime(step.status);
                  return (
                    <li key={step.status} className="relative flex gap-4 pb-7 last:pb-0">
                      {i < arr.length - 1 && (
                        <span
                          className={clsx("absolute top-9 left-[17px] h-[calc(100%-2.25rem)] w-0.5", step.state === "done" ? "bg-brand-400" : "bg-slate-200")}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={clsx(
                          "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                          step.state === "done" && "border-brand-400 bg-brand-400 text-navy-900",
                          step.state === "current" && "border-brand-500 bg-white text-brand-600 ring-4 ring-brand-100",
                          step.state === "upcoming" && "border-slate-200 bg-white text-slate-400",
                        )}
                      >
                        {step.state === "done" ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                      </span>
                      <div className="pt-1.5">
                        <p className={clsx("font-semibold", step.state === "upcoming" ? "text-slate-400" : "text-navy-700")}>
                          {STATUS_LABELS[step.status]}
                          {step.state === "current" && <span className="sr-only"> (current)</span>}
                        </p>
                        {time && step.state !== "upcoming" && <p className="text-xs text-slate-500">{time}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            <dl className="mt-8 grid gap-4 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Services</dt>
                <dd className="font-medium text-navy-700">{order.items.map((i) => i.name).join(", ")}</dd>
              </div>
              <div>
                <dt className="text-slate-500">{order.pickupRequired ? "Pickup" : "Drop-off"}</dt>
                <dd className="font-medium text-navy-700">
                  {order.scheduledPickupAt
                    ? `${formatDate(new Date(order.scheduledPickupAt))}${order.pickupSlot ? ` · ${order.pickupSlot}` : ""}`
                    : `${formatDate(order.preferredPickupDate)} · ${order.preferredPickupSlot ?? ""} (requested)`}
                </dd>
              </div>
              {order.deliveryRequired && (
                <div>
                  <dt className="text-slate-500">Delivery</dt>
                  <dd className="font-medium text-navy-700">
                    {order.scheduledDeliveryAt ? `${formatDate(new Date(order.scheduledDeliveryAt))}${order.deliverySlot ? ` · ${order.deliverySlot}` : ""}` : "To be scheduled"}
                  </dd>
                </div>
              )}
              {order.weightKg !== null && (
                <div>
                  <dt className="text-slate-500">Weight</dt>
                  <dd className="font-medium text-navy-700">{order.weightKg} kg</dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500">Total</dt>
                <dd className="font-medium text-navy-700">{order.pricesFinal ? formatPeso(order.total) : "To be confirmed"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Payment</dt>
                <dd className="font-medium text-navy-700">
                  {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                  {order.amountPaid > 0 && ` · ${formatPeso(order.amountPaid)} paid`}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
