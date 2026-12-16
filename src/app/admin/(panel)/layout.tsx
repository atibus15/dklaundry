import { AdminSidebar } from "@/components/admin/sidebar";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLE_LABELS, ROLE_PERMISSIONS } from "@/lib/rbac";
import { getAllSettings } from "@/lib/settings";
import { logoutAction } from "../login/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const [settings, newInquiries, pendingOrders] = await Promise.all([
    getAllSettings(),
    prisma.inquiry.count({ where: { status: "NEW" } }),
    prisma.order.count({ where: { status: "PENDING_CONFIRMATION" } }),
  ]);
  return (
    <div className="min-h-dvh">
      <AdminSidebar
        permissions={[...ROLE_PERMISSIONS[user.role]]}
        userName={user.name}
        roleLabel={ROLE_LABELS[user.role]}
        logoUrl={settings.business.logoUrl}
        logoutAction={logoutAction}
        newInquiries={newInquiries}
        pendingOrders={pendingOrders}
      />
      <div className="lg:pl-72">
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
