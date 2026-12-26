/** Cómo se muestra un rol en la lista. El rótulo de «Vale en» está acá porque también lo usa el editor. */
import type { Column } from "@/shared/ui/DataTable";
import type { RoleResponse, RoleScope } from "@/shared/api/types";
import { RoleIdentity, RoleSummary } from "@/shared/ui/RoleSummary";
import { permissionCountInScope } from "./lib/permissionPicker";

type TranslateRole = (key: string) => string;

const roleColumnDefinitions = {
  name: { id: "name", header: "roles:columns.name", type: "text", mobile: "primary", sortable: true, value: (role: RoleResponse) => role.name },
  scope: { id: "scope", sortable: true, sortAs: "status", header: "roles:columns.scope", type: "text", mobile: "status", value: (role: RoleResponse) => role.scope },
  userCount: { id: "userCount", sortable: true, header: "roles:columns.users", type: "integer", value: (role: RoleResponse) => role.userCount },
  permissions: { id: "permissions", sortable: true, header: "roles:columns.permissions", type: "integer", value: (role: RoleResponse) => role.permissions.length },
} satisfies Record<string, Column<RoleResponse>>;

export const roleColumns: Column<RoleResponse>[] = Object.values(roleColumnDefinitions);

/// «Vale en»: toda la organización, cada empresa (los roles que ya valen así) o el nombre de la empresa.
export function roleScopeLabel(scope: RoleScope, t: TranslateRole, companyName?: string): string {
  switch (scope) {
    case "Organization": return t("roles:scope.organization");
    case "AnyCompany": return t("roles:scope.company");
    case "SpecificCompany": return companyName ?? t("roles:scope.specificCompany");
  }
}

const visiblePermissionCount = (role: RoleResponse) => permissionCountInScope(role.permissions, role.scope);

export function roleScope(role: RoleResponse, t: TranslateRole) {
  return roleScopeLabel(role.scope, t, role.companyName ?? undefined);
}

export function roleSortColumns(t: TranslateRole) {
  return [
    ...roleColumns.map((column) => ({ ...column, header: t(String(column.header)) })),
    { id: "type", sortable: true, sortAs: "status" as const, header: t("roles:columns.type"), type: "custom" as const },
  ];
}

export function roleIdentity(role: RoleResponse, t: TranslateRole, open: (trigger: HTMLElement) => void) {
  return <RoleIdentity role={role} scope={roleScope(role, t)} onOpen={open} />;
}

export function roleDetails(role: RoleResponse, t: TranslateRole) {
  return <RoleSummary role={role} scope={roleScope(role, t)} permissionCount={visiblePermissionCount(role)} />;
}
