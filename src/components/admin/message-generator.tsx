"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Loader2, Mail, MessageSquare } from "lucide-react";
import type { ActionState } from "@/lib/actions";
import { smsHref } from "@/lib/links";
import { NOTIFICATION_EVENT_LABELS } from "@/lib/status";

/** Generate prefilled customer messages from notification templates. */
export function MessageGenerator({
  action,
  orderId,
  mobile,
  email,
  defaultEvent,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  orderId: string;
  mobile: string;
  email: string | null;
  defaultEvent: string;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false });
  const [copied, setCopied] = useState(false);
  const [edited, setEdited] = useState<{ ts?: number; text: string }>({ text: "" });
  const data = state.data as { shortText?: string; subject?: string; text?: string } | undefined;
  const text = edited.ts === state.ts ? edited.text : (data?.shortText ?? "");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="space-y-3">
      <form action={formAction} className="flex gap-2">
        <input type="hidden" name="orderId" value={orderId} />
        <select name="event" defaultValue={defaultEvent} className="input" aria-label="Message template">
          {Object.entries(NOTIFICATION_EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button type="submit" className="btn btn-outline shrink-0" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null} Generate
        </button>
      </form>
      {!state.ok && state.message && <p className="field-error">{state.message}</p>}
      {data?.shortText !== undefined && (
        <>
          <textarea
            value={text}
            onChange={(e) => setEdited({ ts: state.ts, text: e.target.value })}
            rows={4}
            className="input text-sm"
            aria-label="Message text"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="btn btn-navy btn-sm">
              {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />} {copied ? "Copied" : "Copy"}
            </button>
            <a href={smsHref(mobile, text)} className="btn btn-outline btn-sm"><MessageSquare className="size-3.5" aria-hidden="true" /> Open in SMS</a>
            {email && (
              <a href={`mailto:${email}?subject=${encodeURIComponent(data.subject ?? "")}&body=${encodeURIComponent(data.text ?? text)}`} className="btn btn-outline btn-sm">
                <Mail className="size-3.5" aria-hidden="true" /> Open in email
              </a>
            )}
          </div>
          <p className="field-hint">Paste into Messenger, Viber or SMS. Edit freely before sending.</p>
        </>
      )}
    </div>
  );
}
