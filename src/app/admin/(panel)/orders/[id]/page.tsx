import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone, Printer, Tag } from "lucide-react";
import { ActionForm, Checkbox, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { ChargesEditor } from "@/components/admin/charges-editor";
import { MessageGenerator } from "@/components/admin/message-generator";
import { PageHeader, Panel } from "@/components/admin/ui";
import { PaymentBadge, StatusBadge } from "@/components/ui/badges";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { telHref } from "@/lib/links";
import { formatKg, formatPeso, toCents, toNumber, toNumberOrNull, fromCents } from "@/lib/money";
import { activePromotions, slotLabel } from "@/lib/orders";
import { formatPhMobile } from "@/lib/phone";
import { can } from "@/lib/rbac";
import { getAllSettings } from "@/lib/settings";
import {
  NOTIFICATION_EVENT_LABELS,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  STATUS_LABELS,
  STATUS_NOTIFICATION,
  nextStatus,
} from "@/lib/status";
import { dbDateToYmd, formatDate, formatDateTime, manilaDateString, manilaTimeString } from "@/lib/time";
import {
  chargesAction,
  deletePaymentAction,
  detailsAction,
  markLogisticsDoneAction,
  paymentAction,
  renderMessageAction,
  scheduleAction,
  sendNotificationAction,
  updateStatusAction,
} from "../actions";

export const metadata = { title: "Order" };

export default async function OrderDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requirePageUser("orders:manage");
  const { id } = await params;
  const { created } = await searchParams;
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      payments: { orderBy: { receivedAt: "desc" }, include: { recordedBy: { select: { name: true } } } },
      statusHistory: { orderBy: { createdAt: "desc" }, include: { changedBy: { select: { name: true } } } },
      notifications: { orderBy: { createdAt: "desc" }, take: 10 },
      serviceArea: true,
      promotion: true,
      customer: { select: { id: true, _count: { select: { orders: true } } } },
    },
  });
  if (!order) notFound();

  const [settings, services, areas, slots, promos] = await Promise.all([
    getAllSettings(),
    prisma.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.serviceArea.findMany({ orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] }),
    prisma.timeSlot.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }] }),
    activePromotions(),
  ]);
  const promotions = order.promotion && !promos.some((p) => p.id === order.promotionId) ? [order.promotion, ...promos] : promos;

  const flags = { pickupRequired: order.pickupRequired, deliveryRequired: order.deliveryRequired };
  const next = nextStatus(order.status, flags);
  const balance = fromCents(Math.max(0, toCents(order.total) - toCents(order.amountPaid)));
  const pricing = settings.pricing;
  const suggestedPickup = toNumberOrNull(order.serviceArea?.pickupFee) ?? pricing.defaultPickupFee;
  const suggestedDelivery = toNumberOrNull(order.serviceArea?.deliveryFee) ?? pricing.defaultDeliveryFee;
  const slotOptions = slots.map((s) => ({ value: slotLabel(s), label: slotLabel(s) }));
  const today = manilaDateString();
  const defaultMessageEvent = STATUS_NOTIFICATION[order.status] ?? "BOOKING_CONFIRMATION";

  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title={order.reference}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <PaymentBadge status={order.paymentStatus} />
            <span>{order.source === "WALK_IN" ? "Walk-in" : "Online booking"} · created {formatDateTime(order.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <Link href={`/admin/print/receipt/${order.id}`} target="_blank" className="btn btn-outline"><Printer className="size-4" aria-hidden="true" /> Receipt</Link>
            <Link href={`/admin/print/tag/${order.id}`} target="_blank" className="btn btn-outline"><Tag className="size-4" aria-hidden="true" /> Order tag</Link>
          </>
        }
      />
      {created && (
        <p className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="size-4" aria-hidden="true" /> Order created. Reference {order.reference}.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Status */}
          <Panel title="Order status" description={order.cancelReason && order.status === "CANCELLED" ? `Cancelled: ${order.cancelReason}` : undefined}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              {next && (
                <ActionForm action={updateStatusAction} className="shrink-0" showMessage={false}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="status" value={next} />
                  <input type="hidden" name="notify" value="on" />
                  <SubmitButton className="btn btn-primary" pendingText="Updating…">
                    Mark as {STATUS_LABELS[next]} <ArrowRight className="size-4" aria-hidden="true" />
                  </SubmitButton>
                </ActionForm>
              )}
              <ActionForm action={updateStatusAction} className="grid flex-1 gap-3 sm:grid-cols-[minmax(12rem,1.2fr)_1fr_auto] sm:items-start">
                <input type="hidden" name="orderId" value={order.id} />
                <Select name="status" defaultValue={order.status} options={ORDER_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))} aria-label="Status" />
                <Input name="note" placeholder="Note (required to cancel)" aria-label="Status note" />
                <SubmitButton className="btn btn-navy">Update</SubmitButton>
                <Checkbox name="notify" defaultChecked label="Notify customer by email when applicable" className="sm:col-span-3" />
              </ActionForm>
            </div>
          </Panel>

          {/* Charges */}
          <Panel title="Weight & charges" description={order.pricesFinal ? "Final charges" : "Estimate: confirm actual weight and prices, then mark as final."}>
            <ChargesEditor
              action={chargesAction}
              orderId={order.id}
              initialLines={order.items.map((i) => ({
                key: i.id,
                serviceId: i.serviceId ?? "",
                name: i.serviceName,
                type: i.pricingType,
                price: i.unitPrice !== null ? String(toNumber(i.unitPrice)) : "",
                qty: String(toNumber(i.quantity)),
                minKg: i.minimumKg !== null ? String(toNumber(i.minimumKg)) : "",
                kgPerLoad: i.kgPerLoad !== null ? String(toNumber(i.kgPerLoad)) : "",
              }))}
              services={services.map((s) => ({ id: s.id, name: s.name, pricingType: s.pricingType, price: toNumberOrNull(s.price), minimumKg: toNumberOrNull(s.minimumKg), kgPerLoad: toNumberOrNull(s.kgPerLoad) }))}
              promotions={promotions.map((p) => ({ id: p.id, title: p.title, discountType: p.discountType, value: toNumber(p.value), minSubtotal: toNumberOrNull(p.minSubtotal) }))}
              initial={{
                actualWeightKg: order.actualWeightKg !== null ? String(toNumber(order.actualWeightKg)) : "",
                pickupFee: String(toNumber(order.pickupFee)),
                deliveryFee: String(toNumber(order.deliveryFee)),
                promotionId: order.promotionId ?? "",
                manualDiscount: String(toNumber(order.manualDiscount)),
                discountNote: order.discountNote ?? "",
                adjustmentAmount: String(toNumber(order.adjustmentAmount)),
                adjustmentNote: order.adjustmentNote ?? "",
                pricesFinal: order.pricesFinal,
              }}
              pickupRequired={order.pickupRequired}
              deliveryRequired={order.deliveryRequired}
              suggestedFees={{ pickup: suggestedPickup, delivery: suggestedDelivery }}
            />
          </Panel>

          {/* Payments */}
          <Panel
            title="Payments"
            description={`Total ${formatPeso(order.total)} · Paid ${formatPeso(order.amountPaid)} · Balance ${formatPeso(balance)}`}
            actions={<PaymentBadge status={order.paymentStatus} />}
          >
            {order.payments.length > 0 && (
              <div className="mb-5 overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr><th>Date</th><th>Type</th><th>Method</th><th>Reference</th><th className="text-right">Amount</th><th /></tr>
                  </thead>
                  <tbody>
                    {order.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="text-xs">{formatDateTime(p.receivedAt)}<span className="block text-slate-400">{p.recordedBy?.name}</span></td>
                        <td>{p.type === "REFUND" ? <span className="text-rose-600">Refund</span> : "Payment"}</td>
                        <td>{PAYMENT_METHOD_LABELS[p.method]}</td>
                        <td className="text-xs">{p.referenceNo ?? "—"}{p.notes && <span className="block text-slate-400">{p.notes}</span>}</td>
                        <td className="text-right font-medium">{p.type === "REFUND" ? "−" : ""}{formatPeso(p.amount)}</td>
                        <td>
                          {can(user.role, "catalog:manage") && (
                            <ActionForm action={deletePaymentAction} showMessage={false}>
                              <input type="hidden" name="orderId" value={order.id} />
                              <input type="hidden" name="paymentId" value={p.id} />
                              <SubmitButton className="btn btn-ghost btn-sm text-rose-600" confirm="Remove this payment entry?">Remove</SubmitButton>
                            </ActionForm>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <ActionForm action={paymentAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="orderId" value={order.id} />
              <Select label="Type" name="type" options={[{ value: "PAYMENT", label: "Payment received" }, { value: "REFUND", label: "Refund given" }]} />
              <Select label="Method" name="method" defaultValue={order.preferredPaymentMethod ?? "CASH"} options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))} />
              <Input label="Amount ₱" name="amount" type="number" step="0.01" min="0.01" defaultValue={balance > 0 ? balance.toFixed(2) : ""} required />
              <Input label="Reference no." name="referenceNo" placeholder="GCash / bank ref" />
              <Input label="Date received" name="receivedDate" type="date" defaultValue={today} max={today} />
              <Input label="Notes" name="notes" />
              <div className="sm:col-span-2 lg:col-span-3">
                <SubmitButton pendingText="Recording…">Record</SubmitButton>
              </div>
            </ActionForm>
          </Panel>

          {/* History */}
          <Panel title="Status history">
            <ol className="space-y-3 text-sm">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-navy-700">{STATUS_LABELS[h.status]}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(h.createdAt)}{h.changedBy ? ` · ${h.changedBy.name}` : " · Customer"}</p>
                    {h.note && <p className="mt-0.5 text-xs text-slate-600">{h.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <Panel title="Customer">
            <p className="font-semibold text-navy-700">{order.customerName}</p>
            <p className="mt-1 flex items-center gap-2 text-sm"><Phone className="size-4 text-slate-400" aria-hidden="true" /> <a href={telHref(order.mobile)} className="text-brand-700 hover:underline">{formatPhMobile(order.mobile)}</a></p>
            {order.email && <p className="mt-1 flex items-center gap-2 text-sm break-all"><Mail className="size-4 shrink-0 text-slate-400" aria-hidden="true" /> {order.email}</p>}
            {order.addressLine && (
              <p className="mt-1 flex items-start gap-2 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{order.addressLine}, {order.barangay}{order.landmark && <span className="block text-xs text-slate-500">Landmark: {order.landmark}</span>}</span>
              </p>
            )}
            <Link href={`/admin/customers/${order.customerId}`} className="mt-3 inline-block text-sm font-semibold text-brand-700">
              Customer profile ({order.customer._count.orders} order{order.customer._count.orders === 1 ? "" : "s"}) →
            </Link>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
              <div><dt className="text-xs text-slate-500">Service</dt><dd>{order.pickupRequired ? "Pickup" : "Drop-off"} · {order.deliveryRequired ? "Delivery" : "Claim at shop"}</dd></div>
              <div><dt className="text-xs text-slate-500">Requested</dt><dd>{formatDate(order.preferredPickupDate)}<span className="block text-xs">{order.preferredPickupSlot}</span></dd></div>
              <div><dt className="text-xs text-slate-500">Est. weight</dt><dd>{formatKg(order.estimatedWeightKg)}</dd></div>
              <div><dt className="text-xs text-slate-500">Pays with</dt><dd>{order.preferredPaymentMethod ? PAYMENT_METHOD_LABELS[order.preferredPaymentMethod] : "—"}</dd></div>
            </dl>
            {order.specialInstructions && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><strong>Instructions:</strong> {order.specialInstructions}</p>}
            {order.internalNotes && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><strong>Internal:</strong> {order.internalNotes}</p>}

            <details className="mt-4 border-t border-slate-100 pt-4">
              <summary className="cursor-pointer text-sm font-semibold text-navy-700">Edit details</summary>
              <ActionForm action={detailsAction} className="mt-4 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <Input label="Name" name="customerName" defaultValue={order.customerName} required />
                <Input label="Mobile" name="mobile" defaultValue={order.mobile} required />
                <Input label="Email" name="email" type="email" defaultValue={order.email ?? ""} />
                <Checkbox name="pickupRequired" defaultChecked={order.pickupRequired} label="Pickup required" />
                <Checkbox name="deliveryRequired" defaultChecked={order.deliveryRequired} label="Delivery required" />
                <Input label="Address" name="addressLine" defaultValue={order.addressLine ?? ""} />
                <Select label="Barangay" name="serviceAreaId" defaultValue={order.serviceAreaId ?? ""} placeholder="—" options={areas.map((a) => ({ value: a.id, label: a.name + (a.isActive ? "" : " (not served)") }))} />
                <Input label="Landmark" name="landmark" defaultValue={order.landmark ?? ""} />
                <Input label="Estimated weight (kg)" name="estimatedWeightKg" type="number" step="0.1" defaultValue={order.estimatedWeightKg ? String(toNumber(order.estimatedWeightKg)) : ""} />
                <Select label="Preferred payment" name="preferredPaymentMethod" defaultValue={order.preferredPaymentMethod ?? ""} placeholder="—" options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))} />
                <Textarea label="Special instructions" name="specialInstructions" defaultValue={order.specialInstructions ?? ""} />
                <Textarea label="Internal notes (staff only)" name="internalNotes" defaultValue={order.internalNotes ?? ""} />
                <SubmitButton>Save details</SubmitButton>
              </ActionForm>
            </details>
          </Panel>

          <Panel title="Pickup & delivery schedule">
            <ActionForm action={scheduleAction} className="space-y-4">
              <input type="hidden" name="orderId" value={order.id} />
              {order.pickupRequired && (
                <fieldset className="space-y-3">
                  <legend className="mb-2 text-sm font-semibold text-navy-700">
                    Pickup {order.pickupCompletedAt && <span className="ml-1 text-xs font-normal text-emerald-600">✓ done {formatDateTime(order.pickupCompletedAt)}</span>}
                  </legend>
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Date" name="pickupDate" type="date" defaultValue={order.scheduledPickupAt ? manilaDateString(order.scheduledPickupAt) : order.preferredPickupDate ? dbDateToYmd(order.preferredPickupDate) : ""} />
                    <Input label="Time" name="pickupTime" type="time" defaultValue={order.scheduledPickupAt ? manilaTimeString(order.scheduledPickupAt) : ""} />
                  </div>
                  {slotOptions.length > 0 && <Select label="Time slot" name="pickupSlot" defaultValue={order.pickupSlot ?? order.preferredPickupSlot ?? ""} placeholder="—" options={slotOptions} />}
                </fieldset>
              )}
              {order.deliveryRequired && (
                <fieldset className="space-y-3">
                  <legend className="mb-2 text-sm font-semibold text-navy-700">
                    Delivery {order.deliveryCompletedAt && <span className="ml-1 text-xs font-normal text-emerald-600">✓ done {formatDateTime(order.deliveryCompletedAt)}</span>}
                  </legend>
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Date" name="deliveryDate" type="date" defaultValue={order.scheduledDeliveryAt ? manilaDateString(order.scheduledDeliveryAt) : ""} />
                    <Input label="Time" name="deliveryTime" type="time" defaultValue={order.scheduledDeliveryAt ? manilaTimeString(order.scheduledDeliveryAt) : ""} />
                  </div>
                  {slotOptions.length > 0 && <Select label="Time slot" name="deliverySlot" defaultValue={order.deliverySlot ?? ""} placeholder="—" options={slotOptions} />}
                </fieldset>
              )}
              {!order.pickupRequired && !order.deliveryRequired ? (
                <p className="text-sm text-slate-500">Drop-off and claim at the shop: no pickup or delivery to schedule.</p>
              ) : (
                <>
                  {order.pickupRequired && ["PENDING_CONFIRMATION", "CONFIRMED"].includes(order.status) && (
                    <Checkbox name="markScheduled" defaultChecked label="Mark as “Scheduled for Pickup”" />
                  )}
                  <Checkbox name="notify" defaultChecked label="Email the customer the pickup confirmation" />
                  <SubmitButton>Save schedule</SubmitButton>
                </>
              )}
            </ActionForm>
            {(order.pickupRequired && !order.pickupCompletedAt) || (order.deliveryRequired && !order.deliveryCompletedAt) ? (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {order.pickupRequired && !order.pickupCompletedAt && order.status !== "CANCELLED" && (
                  <ActionForm action={markLogisticsDoneAction} showMessage={false}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="kind" value="pickup" />
                    <SubmitButton className="btn btn-outline btn-sm">Mark picked up</SubmitButton>
                  </ActionForm>
                )}
                {order.deliveryRequired && !order.deliveryCompletedAt && order.status !== "CANCELLED" && (
                  <ActionForm action={markLogisticsDoneAction} showMessage={false}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="kind" value="delivery" />
                    <input type="hidden" name="notify" value="on" />
                    <SubmitButton className="btn btn-outline btn-sm" confirm="Mark as delivered and complete this order?">Mark delivered</SubmitButton>
                  </ActionForm>
                )}
              </div>
            ) : null}
          </Panel>

          <Panel title="Customer messages" description="Prefilled from your notification templates">
            <MessageGenerator action={renderMessageAction} orderId={order.id} mobile={order.mobile} email={order.email} defaultEvent={defaultMessageEvent} />
            {order.email && (
              <ActionForm action={sendNotificationAction} className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                <input type="hidden" name="orderId" value={order.id} />
                <select name="event" defaultValue={defaultMessageEvent} className="input" aria-label="Email template">
                  {Object.entries(NOTIFICATION_EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <SubmitButton className="btn btn-navy shrink-0" pendingText="Sending…">Send email</SubmitButton>
              </ActionForm>
            )}
            {order.notifications.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-xs">
                {order.notifications.map((n) => (
                  <li key={n.id} className="flex justify-between gap-2">
                    <span>{NOTIFICATION_EVENT_LABELS[n.event]} · {n.channel}</span>
                    <span className={n.status === "SENT" ? "text-emerald-600" : n.status === "FAILED" ? "text-rose-600" : "text-slate-400"} title={n.error ?? undefined}>
                      {n.status.toLowerCase()} · {formatDateTime(n.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
