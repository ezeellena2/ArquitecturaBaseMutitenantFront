import { ownCompanyRoleOptions, optionPage } from "@/shared/api/resourceOptions";
import { useQuery } from "@tanstack/react-query";

/// Los roles propios de la empresa, leídos por la ruta que permite el acceso de quien mira (B4).
export function useCompanyRoles(companyId: string, { canReadRoles, canReadMembers }: { canReadRoles: boolean; canReadMembers: boolean }) {
  const own = ownCompanyRoleOptions(companyId, canReadMembers);
  const ownQuery = useQuery({ queryKey: [...own.queryKeyRoot, optionPage], queryFn: () => own.queryFn(optionPage),
    enabled: canReadRoles && Boolean(companyId), staleTime: 30_000, meta: { silent: true } });
  return { own, ownCount: ownQuery.data?.totalCount, canReadRoles };
}

export type CompanyRoles = ReturnType<typeof useCompanyRoles>;
