"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { FieldShell } from "@/components/ui/field";

export function ContactForm({ defaultSubject = "" }: { defaultSubject?: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setLoading(true);
    setErrors({});
    setFormError("");
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          email: fd.get("email"),
          subject: fd.get("subject"),
          message: fd.get("message"),
          acceptPrivacy: fd.get("acceptPrivacy") === "on",
          website: fd.get("website") || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setErrors(json.fieldErrors ?? {});
        setFormError(json.error ?? "Something went wrong.");
      } else {
        setSent(true);
        form.reset();
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="mt-6 flex flex-col items-center rounded-2xl bg-emerald-50 p-8 text-center" role="status">
        <CheckCircle2 className="size-10 text-emerald-600" aria-hidden="true" />
        <p className="mt-3 text-lg font-semibold text-navy-700">Message sent. Thank you!</p>
        <p className="mt-1 text-sm text-slate-600">We will get back to you as soon as we can.</p>
        <button type="button" className="btn btn-outline mt-5" onClick={() => setSent(false)}>Send another message</button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
      <FieldShell label="Name" name="name" required error={errors.name} className="sm:col-span-2">
        <input id="name" name="name" autoComplete="name" className="input" maxLength={120} aria-invalid={errors.name ? true : undefined} />
      </FieldShell>
      <FieldShell label="Mobile number" name="mobile" error={errors.mobile}>
        <input id="mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" className="input" maxLength={20} aria-invalid={errors.mobile ? true : undefined} />
      </FieldShell>
      <FieldShell label="Email" name="email" error={errors.email}>
        <input id="email" name="email" type="email" autoComplete="email" className="input" maxLength={200} aria-invalid={errors.email ? true : undefined} />
      </FieldShell>
      <FieldShell label="Subject" name="subject" error={errors.subject} className="sm:col-span-2">
        <input id="subject" name="subject" defaultValue={defaultSubject} className="input" maxLength={150} />
      </FieldShell>
      <FieldShell label="Message" name="message" required error={errors.message} className="sm:col-span-2">
        <textarea id="message" name="message" rows={5} className="input" maxLength={3000} aria-invalid={errors.message ? true : undefined} />
      </FieldShell>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex items-start gap-2.5 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" name="acceptPrivacy" className="mt-0.5 size-4 accent-sky-600" />
        <span>
          I agree that my details will be used to respond to my message, as described in the{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-brand-700 underline">Privacy Notice</Link>.
        </span>
      </label>
      {errors.acceptPrivacy && <p className="field-error sm:col-span-2">{errors.acceptPrivacy}</p>}
      {formError && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700 sm:col-span-2">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {formError}
        </p>
      )}
      <div className="sm:col-span-2">
        <button type="submit" className="btn btn-navy btn-lg w-full sm:w-auto" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />} Send message
        </button>
      </div>
    </form>
  );
}
