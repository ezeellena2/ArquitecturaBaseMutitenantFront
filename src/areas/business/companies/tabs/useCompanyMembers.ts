import { usePermissions } from "@/auth/usePermissions";
import type { CompanyMemberState } from "@/shared/api/types";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { companyMembersQueryKey, fetchCompanyMembers, type CompanyMembersQuery } from "../api/companies";

// Orden del filtro «Estado» del tablero Empresa.
export const memberStates = [undefined, "Active", "Inactive", "PendingDeletion"] as const satisfies readonly (CompanyMemberState | undefined)[];
const memberFilterKeys = ["state", "roleId"] as const;

/// Los miembros de la empresa (paginado-y-listados.md): los filtros, la página, el orden y la búsqueda viven en la URL.
/// La ficha la pide para la cantidad de su pestaña; la pestaña muestra todo lo demás.
export function useCompanyMembers(companyId: string, enabled: boolean) {
  // La invitación compartida exige users.invite aunque se pueda gestionar esta empresa.
  const canInvite = usePermissions().can("users.invite");
  const list = usePagedQuery({
    filterKeys: memberFilterKeys,
    defaultSort: "displayName",
    toQuery: (page, values): CompanyMembersQuery => ({
      ...page,
      state: values.state === "Expired" ? "Expired" : memberStates.find((item) => item === values.state),
      roleId: values.roleId === "none" ? undefined : values.roleId,
      withoutRoles: values.roleId === "none" ? true : undefined,
    }),
    queryKey: (query) => companyMembersQueryKey(companyId, query, canInvite),
    queryFn: async (query) => ({ ...await fetchCompanyMembers(companyId, query), companyId, canInvite }),
    enabled: enabled && Boolean(companyId), meta: { silent: true },
  });
  // Conservamos la página previa al paginar, nunca al cambiar de empresa o de alcance.
  const data = list.result.data;
  const sameScope = data?.companyId === companyId && data.canInvite === canInvite;
  return { ...list, canInvite, rows: sameScope ? data.items : [], changingScope: !sameScope && list.result.isPlaceholderData };
}

export type CompanyMembersList = ReturnType<typeof useCompanyMembers>;
