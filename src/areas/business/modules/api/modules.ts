// El acceso activo determina la organización. Las acciones posibles y los textos de cada módulo llegan del servidor.
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type { ModuleRequestedResponse, OrganizationModuleResponse } from "@/shared/api/types";

const path = "/api/organization/modules";
export const organizationModulesQueryRoot = ["organization-modules"] as const;
export const organizationModulesQueryKey = (key?: string) => [...organizationModulesQueryRoot, key ?? null] as const;

export function fetchOrganizationModules(key?: string, signal?: AbortSignal): Promise<OrganizationModuleResponse[]> {
  return api.get(`${path}${toSearch({ key }, true)}`, { signal });
}

export function requestModule(key: string, idempotencyKey: string): Promise<ModuleRequestedResponse> {
  return api.post(`${path}/${encodeURIComponent(key)}/requests`, {}, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function cancelModuleRequest(id: string, version: number): Promise<void> {
  return api.delete(`${path}/requests/${encodeURIComponent(id)}${toSearch({ version }, true)}`);
}
