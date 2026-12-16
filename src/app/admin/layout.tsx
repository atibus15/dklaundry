import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | DoubleK Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-slate-50">{children}</div>;
}
