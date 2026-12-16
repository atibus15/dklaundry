import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { ActionForm, Input, SubmitButton } from "@/components/admin/form";
import { Logo } from "@/components/site/logo";
import { getCurrentUser } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { loginAction } from "./actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/admin");
  const { business } = await getAllSettings();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo logoUrl={business.logoUrl} name={business.name} showWordmark={false} size={140} priority />
        </div>
        <div className="card p-7">
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Lock className="size-5 text-brand-600" aria-hidden="true" /> Admin sign in
          </h1>
          <ActionForm action={loginAction} className="mt-6 space-y-4">
            <Input label="Email" name="email" type="email" autoComplete="username" required />
            <Input label="Password" name="password" type="password" autoComplete="current-password" required />
            <SubmitButton className="btn btn-navy w-full" pendingText="Signing in…">Sign in</SubmitButton>
          </ActionForm>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">
          <Link href="/" className="hover:text-navy-700">← Back to website</Link>
        </p>
      </div>
    </main>
  );
}
