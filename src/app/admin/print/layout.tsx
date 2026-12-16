import { requirePageUser } from "@/lib/auth";

export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser("orders:manage");
  return <div className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">{children}</div>;
}
