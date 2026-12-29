/** La organización la resuelve la sesión. Las versiones anteriores se usan con la versión vigente de esta misma ruta. */
import { api } from "@/shared/api/httpClient";
import type { OrganizationBrandResponse, UpdateOrganizationBrandRequest, UpdateOrganizationBrandResponse } from "@/shared/api/types";

export const brandKey = ["organization-brand"] as const;
export const brandReadKey = (account?: string, organization?: string | null) =>
  [...brandKey, account, organization] as const;
const path = "/api/organization/brand";

export const fetchBrand = () => api.get<OrganizationBrandResponse>(path);
export const saveBrand = (request: UpdateOrganizationBrandRequest) => api.put<UpdateOrganizationBrandResponse>(path, request);
