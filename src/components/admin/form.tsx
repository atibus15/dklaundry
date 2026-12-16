"use client";

import { createContext, useActionState, useContext, useEffect, useId as useReactId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import clsx from "clsx";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/actions";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const FormStateContext = createContext<ActionState>({ ok: false });

export function useFormState() {
  return useContext(FormStateContext);
}

/**
 * Form bound to a server action with inline field errors and a status line.
 * Field components below read errors from context.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  showMessage = true,
  onSuccess,
  encType,
  id,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  showMessage?: boolean;
  onSuccess?: (state: ActionState) => void;
  encType?: "multipart/form-data";
  id?: string;
}) {
  const [state, formAction] = useActionState(action, { ok: false });
  const ref = useRef<HTMLFormElement>(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (state.ok && state.ts) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccessRef.current?.(state);
    }
  }, [state, resetOnSuccess]);

  return (
    <FormStateContext.Provider value={state}>
      <form ref={ref} action={formAction} className={className} encType={encType} id={id} noValidate>
        {children}
        {showMessage && <FormMessage />}
      </form>
    </FormStateContext.Provider>
  );
}

export function FormMessage({ className }: { className?: string }) {
  const state = useFormState();
  if (!state.message || !state.ts) return null;
  return (
    <p
      key={state.ts}
      role={state.ok ? "status" : "alert"}
      className={clsx(
        "mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-sm",
        state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
        className,
      )}
    >
      {state.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
      {state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  className = "btn btn-navy",
  pendingText,
  name,
  value,
  confirm,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      name={name}
      value={value}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

function useFieldError(name: string) {
  const state = useFormState();
  return state.fieldErrors?.[name];
}

interface BaseProps {
  label?: ReactNode;
  name: string;
  hint?: ReactNode;
  className?: string;
  required?: boolean;
}

function Shell({ label, name, hint, className, required, children, id }: BaseProps & { children: ReactNode; id: string }) {
  const error = useFieldError(name);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
          {required && <span className="ml-0.5 text-rose-500" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

function useId(name: string, explicit?: string) {
  const rid = useReactId();
  return explicit ?? `f-${name.replace(/[^a-zA-Z0-9_-]/g, "")}-${rid.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

export function Input({
  label,
  name,
  hint,
  className,
  required,
  id,
  ...rest
}: BaseProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const error = useFieldError(name);
  const fid = useId(name, id);
  return (
    <Shell label={label} name={name} hint={hint} className={className} required={required} id={fid}>
      <input id={fid} name={name} className="input" aria-invalid={error ? true : undefined} {...rest} />
    </Shell>
  );
}

export function Textarea({
  label,
  name,
  hint,
  className,
  required,
  rows = 3,
  id,
  ...rest
}: BaseProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const error = useFieldError(name);
  const fid = useId(name, id);
  return (
    <Shell label={label} name={name} hint={hint} className={className} required={required} id={fid}>
      <textarea id={fid} name={name} rows={rows} className="input" aria-invalid={error ? true : undefined} {...rest} />
    </Shell>
  );
}

export function Select({
  label,
  name,
  hint,
  className,
  required,
  options,
  placeholder,
  id,
  ...rest
}: BaseProps & React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }) {
  const error = useFieldError(name);
  const fid = useId(name, id);
  return (
    <Shell label={label} name={name} hint={hint} className={className} required={required} id={fid}>
      <select id={fid} name={name} className="input" aria-invalid={error ? true : undefined} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Shell>
  );
}

export function Checkbox({
  label,
  name,
  defaultChecked,
  hint,
  className,
}: {
  label: ReactNode;
  name: string;
  defaultChecked?: boolean;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("flex cursor-pointer items-start gap-2.5 text-sm text-slate-700", className)}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 shrink-0 rounded accent-sky-600" />
      <span>
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

export function ImageInput({ label, name, currentUrl, hint }: { label: string; name: string; currentUrl?: string | null; hint?: string }) {
  const error = useFieldError(name);
  const fid = useId(name);
  return (
    <div>
      <label htmlFor={fid} className="label">{label}</label>
      <div className="flex items-center gap-4">
        {currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={currentUrl} alt="" className="size-16 rounded-xl border border-slate-200 object-contain" />
        ) : (
          <span className="flex size-16 items-center justify-center rounded-xl border border-dashed border-slate-300 text-[10px] text-slate-400">None</span>
        )}
        <div className="min-w-0 flex-1">
          <input
            id={fid}
            type="file"
            name={name}
            accept="image/png,image/jpeg,image/webp"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-brand-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-navy-700 hover:file:bg-brand-200"
          />
          {currentUrl && (
            <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" name={`${name}Remove`} className="accent-rose-600" /> Remove current image
            </label>
          )}
        </div>
      </div>
      {error ? <p className="field-error">{error}</p> : <p className="field-hint">{hint ?? "PNG, JPEG or WebP, up to 3 MB."}</p>}
    </div>
  );
}
