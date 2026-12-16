import { ActionForm, Input, SubmitButton } from "@/components/admin/form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requirePageUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/rbac";
import { changePasswordAction } from "../system-actions";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHeader title="My account" description={`${user.name} · ${user.email} · ${ROLE_LABELS[user.role]}`} />
      <Panel title="Change password" className="max-w-md">
        <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-3">
          <Input label="Current password" name="current" type="password" autoComplete="current-password" required />
          <Input label="New password" name="next" type="password" autoComplete="new-password" required hint="Min. 10 characters, upper & lower case and a number." />
          <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required />
          <SubmitButton>Change password</SubmitButton>
        </ActionForm>
      </Panel>
    </>
  );
}
