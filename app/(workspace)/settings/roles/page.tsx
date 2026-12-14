import { requireGroup } from "@/lib/frappe/require-role";
import { frappeCall } from "@/lib/frappe/client";
import { SettingsBackLink } from "@/components/settings/settings-back-link";
import { RolesConsole } from "@/components/settings/roles-console";
import type {
  AppPermission,
  RolePermissionRow,
} from "@/components/settings/roles-console";

export const metadata = { title: "Roles & Permissions · Colossal Hub" };

type PermissionsResp = {
  permissions: AppPermission[];
  by_category: Record<string, AppPermission[]>;
};
type RolesResp = { roles: RolePermissionRow[]; can_manage: boolean };

export default async function RolesPage() {
  // Role + permission administration is an IT Admin / System Manager concern,
  // same gate as /settings/users. HR Directors who type the URL land on
  // /forbidden. The console itself still disables editing unless the backend
  // says the caller holds `roles.manage`.
  await requireGroup("IT_ADMIN", "/settings/roles");

  const [perms, roles] = await Promise.all([
    frappeCall<PermissionsResp>({
      method: "recruitment_app.api.access_policy.list_permissions",
      as: "user",
    }),
    frappeCall<RolesResp>({
      method: "recruitment_app.api.access_policy.list_roles",
      as: "user",
    }),
  ]);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8">
      <SettingsBackLink />
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">
          Roles &amp; permissions
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Decide what each role can reach in the app. Pick a role on the left,
          then tick the areas it should have. Changes take effect within a
          minute. To choose who holds a role, use{" "}
          <span className="font-medium">Users &amp; roles</span>.
        </p>
      </div>

      <RolesConsole
        initialPermissions={perms.permissions}
        initialByCategory={perms.by_category}
        initialRoles={roles.roles}
        canManage={roles.can_manage}
      />
    </div>
  );
}
