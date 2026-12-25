import type { TFunction } from "i18next";

interface NamedRole {
  roleName: string;
  companyId?: string | null;
  companyName?: string | null;
}

/** «Auditor, Vende en Delta Norte». */
export function credentialRolesText(roles: readonly NamedRole[], t: TFunction): string {
  return roles.map(({ roleName, companyName }) => companyName
    ? t("integrations:roleInCompany", { role: roleName, company: companyName }) : roleName).join(", ") || t("integrations:form.noRoles");
}

/** Los roles de la organización y después los de cada empresa, en el orden en que se eligieron. */
export function credentialRolesByScope(roles: readonly NamedRole[]) {
  const scopes = new Map<string | null, { companyId: string | null; company: string | null; names: string[] }>();
  for (const { roleName, companyId = null, companyName = null } of [...roles.filter((role) => !role.companyId), ...roles.filter((role) => role.companyId)]) {
    const scope = scopes.get(companyId) ?? { companyId, company: companyName, names: [] };
    scope.names.push(roleName);
    scopes.set(companyId, scope);
  }
  return [...scopes.values()];
}
