import Link from "next/link";
import type { PaymentQrCode } from "@prisma/client";
import { ActionForm, Checkbox, ImageInput, Input, Select, SubmitButton, Textarea } from "@/components/admin/form";
import { DeleteButton } from "@/components/admin/delete-button";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPeso } from "@/lib/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/status";
import { formatDateTime } from "@/lib/time";
import { deleteQrAction, saveQrAction } from "../catalog-actions";

export const metadata = { title: "Payments & QR codes" };

const METHOD_OPTIONS = [
  { value: "GCASH", label: "GCash" },
  { value: "MAYA", label: "Maya" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
];

function QrForm({ qr }: { qr?: PaymentQrCode }) {
  return (
    <ActionForm action={saveQrAction} resetOnSuccess={!qr} className="grid gap-3 sm:grid-cols-2">
      {qr && <input type="hidden" name="id" value={qr.id} />}
      <Select label="Method" name="method" defaultValue={qr?.method ?? "GCASH"} options={METHOD_OPTIONS} />
      <Input label="Label" name="label" defaultValue={qr?.label ?? ""} placeholder="e.g. GCash – DoubleK" required />
      <Input label="Account name" name="accountName" defaultValue={qr?.accountName ?? ""} />
      <Input label="Account / mobile number" name="accountNumber" defaultValue={qr?.accountNumber ?? ""} />
      <Textarea label="Instructions" name="instructions" defaultValue={qr?.instructions ?? ""} rows={2} className="sm:col-span-2" placeholder="e.g. Put your booking reference in the message." />
      <div className="sm:col-span-2"><ImageInput label="QR code image" name="image" currentUrl={qr?.imageUrl} /></div>
      <Input label="Sort order" name="sortOrder" type="number" min="0" defaultValue={String(qr?.sortOrder ?? 0)} />
      <div className="pt-7"><Checkbox name="isActive" defaultChecked={qr?.isActive ?? true} label="Show to customers" /></div>
      <div><SubmitButton>{qr ? "Save" : "Add payment option"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function PaymentsPage() {
  await requirePageUser("catalog:manage");
  const [qrs, recent] = await Promise.all([
    prisma.paymentQrCode.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.payment.findMany({ orderBy: { receivedAt: "desc" }, take: 30, include: { order: { select: { id: true, reference: true, customerName: true } }, recordedBy: { select: { name: true } } } }),
  ]);
  return (
    <>
      <PageHeader
        title="Payments & QR codes"
        description="QR codes are shown on the booking confirmation when a customer chooses GCash, Maya or bank transfer. Payments are recorded manually by staff on each order; no online payments are processed."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          {qrs.map((q) => (
            <Panel key={q.id} title={`${q.label}${q.isActive ? "" : " (hidden)"}`} description={PAYMENT_METHOD_LABELS[q.method]} actions={<DeleteButton action={deleteQrAction} id={q.id} confirm="Delete this payment option?" />}>
              <QrForm qr={q} />
            </Panel>
          ))}
          <Panel title="Add a payment option"><QrForm /></Panel>
        </div>
        <Panel title="Recent payments" bodyClassName="p-0">
          {recent.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Date</th><th>Order</th><th>Method</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {recent.map((p) => (
                    <tr key={p.id}>
                      <td className="text-xs">{formatDateTime(p.receivedAt)}<span className="block text-slate-400">{p.recordedBy?.name}</span></td>
                      <td><Link href={`/admin/orders/${p.order.id}`} className="font-mono text-xs font-semibold text-navy-700 hover:underline">{p.order.reference}</Link><span className="block text-xs text-slate-500">{p.order.customerName}</span></td>
                      <td className="text-xs">{PAYMENT_METHOD_LABELS[p.method]}{p.referenceNo && <span className="block text-slate-400">{p.referenceNo}</span>}</td>
                      <td className={`text-right font-medium ${p.type === "REFUND" ? "text-rose-600" : ""}`}>{p.type === "REFUND" ? "−" : ""}{formatPeso(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
