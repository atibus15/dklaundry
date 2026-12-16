import type { User } from "@prisma/client";
import { ActionForm, Checkbox, Input, Select, SubmitButton } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/rbac";
import { formatDateTime } from "@/lib/time";
import { saveUserAction } from "../system-actions";

export const metadata = { title: "Users & roles" };

const ROLE_OPTIONS = [
  { value: "STAFF", label: "Staff: orders, schedule, customers, inquiries" },
  { value: "ADMIN", label: "Administrator: everything except user management" },
  { value: "OWNER", label: "Owner: full access" },
];

function UserForm({ u }: { u?: Pick<User, "id" | "name" | "email" | "role" | "isActive"> }) {
  return (
    <ActionForm action={saveUserAction} resetOnSuccess={!u} className="grid gap-3 sm:grid-cols-2">
      {u && <input type="hidden" name="id" value={u.id} />}
      <Input label="Name" name="name" defaultValue={u?.name} required />
      <Input label="Email" name="email" type="email" defaultValue={u?.email} required autoComplete="off" />
      <Select label="Role" name="role" defaultValue={u?.role ?? "STAFF"} options={ROLE_OPTIONS} />
      <Input label={u ? "New password (optional)" : "Password"} name="password" type="password" autoComplete="new-password" hint="Min. 10 characters, upper & lower case and a number." />
      <Checkbox name="isActive" defaultChecked={u?.isActive ?? true} label="Active (can sign in)" className="sm:col-span-2" />
      <div><SubmitButton>{u ? "Save" : "Add user"}</SubmitButton></div>
    </ActionForm>
  );
}

export default async function UsersPage() {
  await requirePageUser("users:manage");
  const users = await prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }], select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true } });
  return (
    <>
      <PageHeader title="Users & roles" description="Give each staff member their own account. Changing a password or deactivating signs the user out everywhere." />
      <div className="max-w-3xl space-y-4">
        {users.map((u) => (
          <Panel key={u.id} title={`${u.name}${u.isActive ? "" : " (inactive)"}`} description={`${ROLE_LABELS[u.role]} · last sign-in ${u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "never"}`}>
            <UserForm u={u} />
          </Panel>
        ))}
        <Panel title="Add a user"><UserForm /></Panel>
      </div>
    </>
  );
}
