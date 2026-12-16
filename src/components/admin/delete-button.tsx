"use client";

import { Trash2 } from "lucide-react";
import { ActionForm, SubmitButton } from "./form";
import type { ActionState } from "@/lib/actions";

/** Small confirm-then-delete form bound to a server action taking `id`. */
export function DeleteButton({
  action,
  id,
  confirm = "Delete this item? This cannot be undone.",
  label = "Delete",
  extra,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  id: string;
  confirm?: string;
  label?: string;
  extra?: Record<string, string>;
}) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50" confirm={confirm}>
        <Trash2 className="size-3.5" aria-hidden="true" /> {label}
      </SubmitButton>
    </ActionForm>
  );
}
