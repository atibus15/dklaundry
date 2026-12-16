import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-brand-50 to-white px-6 text-center">
      <p className="font-display text-7xl font-extrabold text-brand-400">404</p>
      <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
      <p className="mt-2 max-w-md text-slate-600">The page you are looking for doesn&apos;t exist or has moved.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn btn-primary">Go home</Link>
        <Link href="/book" className="btn btn-outline">Book a pickup</Link>
      </div>
    </main>
  );
}
