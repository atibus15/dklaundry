"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import {
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardList,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  MessageSquareQuote,
  Search,
  Shield,
  Shirt,
  Tag,
  Truck,
  UserCog,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/rbac";
import { Logo } from "@/components/site/logo";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  exact?: boolean;
}

const GROUPS: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/orders", label: "Orders", icon: ClipboardList, permission: "orders:manage" },
      { href: "/admin/schedule", label: "Pickup & Delivery", icon: Truck, permission: "schedule:manage" },
      { href: "/admin/customers", label: "Customers", icon: Users, permission: "customers:manage" },
      { href: "/admin/inquiries", label: "Inquiries", icon: Inbox, permission: "inquiries:manage" },
    ],
  },
  {
    title: "Services & pricing",
    items: [
      { href: "/admin/services", label: "Services", icon: Shirt, permission: "catalog:manage" },
      { href: "/admin/pricing", label: "Fees & booking rules", icon: Wallet, permission: "catalog:manage" },
      { href: "/admin/areas", label: "Service areas", icon: MapPinned, permission: "catalog:manage" },
      { href: "/admin/slots", label: "Time slots", icon: CalendarClock, permission: "catalog:manage" },
      { href: "/admin/promotions", label: "Promotions", icon: Tag, permission: "catalog:manage" },
      { href: "/admin/payments", label: "Payments & QR", icon: CreditCard, permission: "catalog:manage" },
    ],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/content/business", label: "Business info", icon: Building2, permission: "content:manage" },
      { href: "/admin/content/hours", label: "Operating hours", icon: Clock, permission: "content:manage" },
      { href: "/admin/content/homepage", label: "Homepage & About", icon: Home, permission: "content:manage" },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote, permission: "content:manage" },
      { href: "/admin/faqs", label: "FAQs", icon: HelpCircle, permission: "content:manage" },
      { href: "/admin/content/seo", label: "SEO & analytics", icon: Search, permission: "content:manage" },
      { href: "/admin/content/legal", label: "Terms & privacy", icon: FileText, permission: "content:manage" },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/notifications", label: "Notifications", icon: Bell, permission: "notifications:manage" },
      { href: "/admin/users", label: "Users & roles", icon: UserCog, permission: "users:manage" },
      { href: "/admin/audit", label: "Audit log", icon: Shield, permission: "audit:view" },
      { href: "/admin/account", label: "My account", icon: BookOpen },
    ],
  },
];

export function AdminSidebar({
  permissions,
  userName,
  roleLabel,
  logoUrl,
  logoutAction,
  newInquiries,
  pendingOrders,
}: {
  permissions: Permission[];
  userName: string;
  roleLabel: string;
  logoUrl: string;
  logoutAction: () => Promise<void>;
  newInquiries: number;
  pendingOrders: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const allowed = (item: NavItem) => !item.permission || permissions.includes(item.permission);
  const active = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/"));
  const badge = (href: string) => (href === "/admin/inquiries" ? newInquiries : href === "/admin/orders" ? pendingOrders : 0);

  const nav = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Admin">
      {GROUPS.map((g, gi) => {
        const items = g.items.filter(allowed);
        if (items.length === 0) return null;
        return (
          <div key={gi}>
            {g.title && <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{g.title}</p>}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const count = badge(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active(item) ? "page" : undefined}
                      className={clsx(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
                        active(item) ? "bg-brand-50 text-navy-700" : "text-slate-600 hover:bg-slate-50 hover:text-navy-700",
                      )}
                    >
                      <Icon className={clsx("size-4", active(item) ? "text-brand-600" : "text-slate-400")} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {count > 0 && (
                        <span className="rounded-full bg-brand-400 px-2 py-0.5 text-[11px] font-bold text-navy-900">{count}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-slate-100 p-3">
      <div className="flex items-center gap-3 rounded-xl px-3 py-2">
        <span className="flex size-9 items-center justify-center rounded-full bg-navy-700 text-sm font-semibold text-white">
          {userName.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block truncate font-semibold text-navy-700">{userName}</span>
          <span className="block text-xs text-slate-500">{roleLabel}</span>
        </span>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-1">
        <Link href="/" target="_blank" className="btn btn-ghost btn-sm justify-start">
          <ExternalLink className="size-3.5" aria-hidden="true" /> Website
        </Link>
        <form action={logoutAction}>
          <button type="submit" className="btn btn-ghost btn-sm w-full justify-start text-rose-600 hover:bg-rose-50">
            <LogOut className="size-3.5" aria-hidden="true" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Link href="/admin"><Logo logoUrl={logoUrl} size={40} /></Link>
        <button type="button" className="btn btn-ghost px-2" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu className="size-6" />
        </button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside
        className={clsx(
          "no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link href="/admin"><Logo logoUrl={logoUrl} size={40} /></Link>
          <button type="button" className="btn btn-ghost px-2 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X className="size-5" />
          </button>
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
