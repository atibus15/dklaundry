"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionForm, Checkbox, SubmitButton, useFormState } from "@/components/admin/form";
import type { ActionState } from "@/lib/actions";
import { formatPeso } from "@/lib/money";
import { calculatePricing, isWeightBased, type PricingTypeName } from "@/lib/pricing";

export interface ChargeLine {
  key: string;
  serviceId: string;
  name: string;
  type: PricingTypeName;
  price: string;
  qty: string;
  minKg: string;
  kgPerLoad: string;
}

interface Props {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  orderId: string;
  initialLines: ChargeLine[];
  services: { id: string; name: string; pricingType: PricingTypeName; price: number | null; minimumKg: number | null; kgPerLoad: number | null }[];
  promotions: { id: string; title: string; discountType: "PERCENT" | "FIXED"; value: number; minSubtotal: number | null }[];
  initial: {
    actualWeightKg: string;
    pickupFee: string;
    deliveryFee: string;
    promotionId: string;
    manualDiscount: string;
    discountNote: string;
    adjustmentAmount: string;
    adjustmentNote: string;
    pricesFinal: boolean;
  };
  pickupRequired: boolean;
  deliveryRequired: boolean;
  suggestedFees: { pickup: number | null; delivery: number | null };
}

const UNIT: Record<PricingTypeName, string> = { PER_KG: "kg", PER_LOAD: "kg", PER_ITEM: "pcs", FIXED: "qty" };

function ItemsError() {
  const s = useFormState();
  return s.fieldErrors?.items ? <p className="field-error">{s.fieldErrors.items}</p> : null;
}

export function ChargesEditor({ action, orderId, initialLines, services, promotions, initial, pickupRequired, deliveryRequired, suggestedFees }: Props) {
  const [lines, setLines] = useState<ChargeLine[]>(initialLines);
  const [weight, setWeight] = useState(initial.actualWeightKg);
  const [pickupFee, setPickupFee] = useState(initial.pickupFee);
  const [deliveryFee, setDeliveryFee] = useState(initial.deliveryFee);
  const [promotionId, setPromotionId] = useState(initial.promotionId);
  const [discount, setDiscount] = useState(initial.manualDiscount);
  const [adjustment, setAdjustment] = useState(initial.adjustmentAmount);
  const [addId, setAddId] = useState("");

  const update = (key: string, patch: Partial<ChargeLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const result = useMemo(() => {
    const promo = promotions.find((p) => p.id === promotionId);
    return calculatePricing({
      lines: lines.map((l) => ({
        pricingType: l.type,
        unitPrice: l.price.trim() === "" ? null : Number(l.price),
        quantity: Number(l.qty) || 0,
        minimumKg: l.minKg.trim() === "" ? null : Number(l.minKg),
        kgPerLoad: l.kgPerLoad.trim() === "" ? null : Number(l.kgPerLoad),
      })),
      pickupRequired,
      deliveryRequired,
      pickupFee: Number(pickupFee) || 0,
      deliveryFee: Number(deliveryFee) || 0,
      promotion: promo ? { discountType: promo.discountType, value: promo.value, minSubtotal: promo.minSubtotal } : null,
      manualDiscount: Number(discount) || 0,
      adjustment: Number(adjustment) || 0,
    });
  }, [lines, pickupFee, deliveryFee, promotionId, discount, adjustment, promotions, pickupRequired, deliveryRequired]);

  function addService() {
    const s = services.find((x) => x.id === addId);
    if (!s) return;
    setLines((ls) => [
      ...ls,
      {
        key: `${s.id}-${Date.now()}`,
        serviceId: s.id,
        name: s.name,
        type: s.pricingType,
        price: s.price !== null ? String(s.price) : "",
        qty: isWeightBased(s.pricingType) ? weight : s.pricingType === "FIXED" ? "1" : "",
        minKg: s.minimumKg !== null ? String(s.minimumKg) : "",
        kgPerLoad: s.kgPerLoad !== null ? String(s.kgPerLoad) : "",
      },
    ]);
    setAddId("");
  }

  function applyWeightToKgLines() {
    setLines((ls) => ls.map((l) => (isWeightBased(l.type) ? { ...l, qty: weight } : l)));
  }

  return (
    <ActionForm action={action} className="space-y-5">
      <input type="hidden" name="orderId" value={orderId} />

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <label htmlFor="actualWeightKg" className="label">Actual weight (kg)</label>
          <input id="actualWeightKg" name="actualWeightKg" type="number" step="0.01" min="0" value={weight} onChange={(e) => setWeight(e.target.value)} className="input" />
        </div>
        <button type="button" onClick={applyWeightToKgLines} className="btn btn-outline btn-sm mb-1.5" disabled={!weight}>
          Apply to weight-based lines
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="table-base min-w-[640px]">
          <thead>
            <tr>
              <th>Service / item</th>
              <th className="w-28">Unit price ₱</th>
              <th className="w-24">Qty</th>
              <th className="w-28">Min kg / kg per load</th>
              <th className="w-28 text-right">Line total</th>
              <th className="w-10"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.key}>
                <td>
                  <input type="hidden" name="itemServiceId[]" value={l.serviceId} />
                  <input type="hidden" name="itemType[]" value={l.type} />
                  <input name="itemName[]" value={l.name} onChange={(e) => update(l.key, { name: e.target.value })} className="input py-1.5" aria-label="Item name" />
                  <span className="mt-0.5 block text-[10px] text-slate-400 uppercase">{l.type.replace("_", " ").toLowerCase()}</span>
                </td>
                <td><input name="itemPrice[]" type="number" step="0.01" min="0" value={l.price} onChange={(e) => update(l.key, { price: e.target.value })} className="input py-1.5" aria-label="Unit price" placeholder="—" /></td>
                <td>
                  <div className="flex items-center gap-1">
                    <input name="itemQty[]" type="number" step="0.01" min="0" value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} className="input py-1.5" aria-label="Quantity" />
                    <span className="text-[10px] text-slate-400">{UNIT[l.type]}</span>
                  </div>
                </td>
                <td>
                  {l.type === "PER_KG" ? (
                    <input name="itemMinKg[]" type="number" step="0.01" min="0" value={l.minKg} onChange={(e) => update(l.key, { minKg: e.target.value })} className="input py-1.5" aria-label="Minimum kg" />
                  ) : (
                    <input type="hidden" name="itemMinKg[]" value="" />
                  )}
                  {l.type === "PER_LOAD" ? (
                    <input name="itemKgPerLoad[]" type="number" step="0.01" min="0.1" value={l.kgPerLoad} onChange={(e) => update(l.key, { kgPerLoad: e.target.value })} className="input py-1.5" aria-label="Kg per load" title="Kg per load" />
                  ) : (
                    <input type="hidden" name="itemKgPerLoad[]" value="" />
                  )}
                </td>
                <td className="text-right font-medium">
                  {result.lines[i]?.priced ? formatPeso(result.lines[i].lineTotal) : <span className="text-amber-600">TBC</span>}
                  {l.type === "PER_LOAD" && (result.lines[i]?.billableQuantity ?? 0) > 0 && (
                    <span className="block text-[10px] font-normal text-slate-500">
                      {result.lines[i].billableQuantity} load{result.lines[i].billableQuantity === 1 ? "" : "s"}
                    </span>
                  )}
                </td>
                <td>
                  <button type="button" className="btn btn-ghost px-2 text-rose-600" aria-label={`Remove ${l.name}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ItemsError />

      <div className="flex flex-wrap items-end gap-2">
        <select value={addId} onChange={(e) => setAddId(e.target.value)} className="input max-w-xs" aria-label="Add service">
          <option value="">Add a service line…</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button type="button" onClick={addService} disabled={!addId} className="btn btn-outline"><Plus className="size-4" aria-hidden="true" /> Add</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pickupRequired ? (
          <div>
            <label htmlFor="pickupFee" className="label">Pickup fee ₱</label>
            <input id="pickupFee" name="pickupFee" type="number" step="0.01" min="0" value={pickupFee} onChange={(e) => setPickupFee(e.target.value)} className="input" />
            <p className="field-hint">{suggestedFees.pickup !== null ? `Area rate: ${formatPeso(suggestedFees.pickup)}` : "No area rate configured"}</p>
          </div>
        ) : (
          <input type="hidden" name="pickupFee" value="0" />
        )}
        {deliveryRequired ? (
          <div>
            <label htmlFor="deliveryFee" className="label">Delivery fee ₱</label>
            <input id="deliveryFee" name="deliveryFee" type="number" step="0.01" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} className="input" />
            <p className="field-hint">{suggestedFees.delivery !== null ? `Area rate: ${formatPeso(suggestedFees.delivery)}` : "No area rate configured"}</p>
          </div>
        ) : (
          <input type="hidden" name="deliveryFee" value="0" />
        )}
        <div>
          <label htmlFor="promotionId" className="label">Promotion</label>
          <select id="promotionId" name="promotionId" value={promotionId} onChange={(e) => setPromotionId(e.target.value)} className="input">
            <option value="">None</option>
            {promotions.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.discountType === "PERCENT" ? `${p.value}%` : formatPeso(p.value)})</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="manualDiscount" className="label">Discount ₱</label>
          <input id="manualDiscount" name="manualDiscount" type="number" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="discountNote" className="label">Discount reason</label>
          <input id="discountNote" name="discountNote" defaultValue={initial.discountNote} className="input" maxLength={200} />
        </div>
        <div>
          <label htmlFor="adjustmentAmount" className="label">Adjustment ₱ (+/−)</label>
          <input id="adjustmentAmount" name="adjustmentAmount" type="number" step="0.01" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} className="input" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="adjustmentNote" className="label">Adjustment note</label>
          <input id="adjustmentNote" name="adjustmentNote" defaultValue={initial.adjustmentNote} className="input" maxLength={200} placeholder="e.g. rush service, extra stain treatment" />
        </div>
      </div>

      <dl className="space-y-1.5 rounded-2xl bg-slate-50 p-4 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPeso(result.subtotal)}</dd></div>
        {pickupRequired && <div className="flex justify-between"><dt>Pickup fee</dt><dd>{formatPeso(result.pickupFee)}</dd></div>}
        {deliveryRequired && <div className="flex justify-between"><dt>Delivery fee</dt><dd>{formatPeso(result.deliveryFee)}</dd></div>}
        {result.promoDiscount > 0 && <div className="flex justify-between text-emerald-700"><dt>Promotion</dt><dd>−{formatPeso(result.promoDiscount)}</dd></div>}
        {result.manualDiscount > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{formatPeso(result.manualDiscount)}</dd></div>}
        {result.adjustment !== 0 && <div className="flex justify-between"><dt>Adjustment</dt><dd>{formatPeso(result.adjustment)}</dd></div>}
        <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-navy-700"><dt>Total</dt><dd>{formatPeso(result.total)}</dd></div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Checkbox name="pricesFinal" defaultChecked={initial.pricesFinal} label="Charges are final" hint="Shows the total to the customer and on receipts." />
        <SubmitButton pendingText="Saving…">Save charges</SubmitButton>
      </div>
    </ActionForm>
  );
}
