import type { Role } from "@prisma/client";

/** Role-based permissions. OWNER ⊃ ADMIN ⊃ STAFF. */
export type Permission =
  | "orders:manage"
  | "customers:manage"
  | "schedule:manage"
  | "inquiries:manage"
  | "reports:view"
  | "catalog:manage" // services, pricing, areas, time slots, promotions, payment QR codes
  | "content:manage" // business info, homepage, testimonials, FAQs, SEO, legal
  | "notifications:manage"
  | "audit:view"
  | "users:manage";

const STAFF: Permission[] = ["orders:manage", "customers:manage", "schedule:manage", "inquiries:manage"];
const ADMIN: Permission[] = [...STAFF, "reports:view", "catalog:manage", "content:manage", "notifications:manage", "audit:view"];
const OWNER: Permission[] = [...ADMIN, "users:manage"];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  STAFF: new Set(STAFF),
  ADMIN: new Set(ADMIN),
  OWNER: new Set(OWNER),
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  STAFF: "Staff",
};
