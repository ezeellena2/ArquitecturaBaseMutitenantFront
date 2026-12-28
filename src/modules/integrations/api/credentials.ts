/** Reúne las consultas y cambios de las credenciales para que las pantallas usen el mismo contrato. */
import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import type { ApiSchemas } from "@/shared/api/types";

export type IntegrationCredentialRow = ApiSchemas["IntegrationCredentialRow"];
export type IntegrationCredentialDetail = ApiSchemas["IntegrationCredentialDetail"];
export type IntegrationCredentialCreated = ApiSchemas["IntegrationCredentialCreated"];
export type IntegrationFeedbackRow = ApiSchemas["IntegrationFeedbackRow"];
export type IntegrationCredentialStatus = ApiSchemas["IntegrationCredentialStatus"];
export type CredentialRoleInput = ApiSchemas["IntegrationCredentialRoleHttpInput"];
export type IntegrationScope = { tenantId: string };
export type IntegrationListQuery = { page?: number; pageSize?: number; search?: string; status?: IntegrationCredentialStatus };

function integrationsPath(scope?: IntegrationScope) {
  return scope ? `/api/platform/tenants/${encodeURIComponent(scope.tenantId)}/integrations` : "/api/organization/integrations";
}

const credentialPath = (id: string, scope?: IntegrationScope) => `${integrationsPath(scope)}/${encodeURIComponent(id)}`;
export const credentialsKey = (scope?: IntegrationScope) => ["integrations", scope?.tenantId ?? "organization"] as const;
export const integrationListKey = (query: IntegrationListQuery, scope?: IntegrationScope) => [...credentialsKey(scope), "list", query] as const;
export const credentialKey = (id: string) => [...credentialsKey(), "detail", id] as const;
export const integrationFeedbackKey = (id: string, query: { page?: number; pageSize?: number }) => [...credentialsKey(), "feedback", id, query] as const;

export function fetchIntegrationList(query: IntegrationListQuery, scope?: IntegrationScope, signal?: AbortSignal) {
  const { page, pageSize, status, search } = query;
  return api.get<ApiSchemas["PagedResultOfIntegrationCredentialRow"]>(`${integrationsPath(scope)}${toSearch({ page, pageSize, status, search: scope ? undefined : search }, true)}`, { signal });
}

export const integrationOptions: ResourceOptions<IntegrationCredentialRow> = {
  queryKeyRoot: [...credentialsKey(), "options"], id: (credential) => credential.id,
  queryFn: ({ page, pageSize, search }, signal) => fetchIntegrationList({ page, pageSize, search: search ?? undefined }, undefined, signal),
};

export function fetchIntegrationTools(credentialId: string | undefined, signal: AbortSignal) {
  return api.get<ApiSchemas["IntegrationToolsResponse"]>(`${integrationsPath()}/tools${toSearch({ credentialId }, true)}`, { signal });
}

export function fetchIntegrationCredential(id: string, signal?: AbortSignal) {
  return api.get<IntegrationCredentialDetail>(credentialPath(id), { signal });
}

export function fetchIntegrationFeedback(id: string, { page, pageSize }: { page?: number; pageSize?: number }, signal?: AbortSignal) {
  return api.get<ApiSchemas["PagedResultOfIntegrationFeedbackRow"]>(`${credentialPath(id)}/feedback${toSearch({ page, pageSize }, true)}`, { signal });
}

export function integrationCompanyOptions(scope?: IntegrationScope): ResourceOptions<ApiSchemas["IntegrationCompanyOption"]> {
  return {
    queryKeyRoot: [...credentialsKey(scope), "companies"], id: (company) => company.id,
    queryFn: ({ page, pageSize, search }, signal) => api.get<ApiSchemas["PagedResultOfIntegrationCompanyOption"]>(
      `${integrationsPath(scope)}/companies${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export function integrationRoleOptions(companyId?: string, scope?: IntegrationScope): ResourceOptions<ApiSchemas["IntegrationRoleOption"]> {
  return {
    queryKeyRoot: [...credentialsKey(scope), "roles", companyId ?? "organization"], id: (role) => role.id,
    queryFn: ({ page, pageSize, search }, signal) => api.get<ApiSchemas["PagedResultOfIntegrationRoleOption"]>(
      `${integrationsPath(scope)}/roles${toSearch({ page, pageSize, search, companyId }, true)}`, { signal }),
  };
}

/** Lo que respondió la rotación pasa a la ficha y a las listas en el momento, sin el secreto: la acción siguiente parte de
 *  esa versión y no espera la relectura. */
export function adoptRotatedCredential(client: QueryClient, { secret: _secret, ...rotated }: IntegrationCredentialCreated, scope?: IntegrationScope) {
  client.setQueriesData<ApiSchemas["PagedResultOfIntegrationCredentialRow"]>({ queryKey: [...credentialsKey(scope), "list"] }, (page) =>
    page && { ...page, items: page.items.map((row) => row.id === rotated.id ? { ...row, ...rotated } : row) });
  if (!scope) client.setQueryData<IntegrationCredentialDetail>(credentialKey(rotated.id), (current) => current && rotated);
}

export function createIntegrationCredential(request: ApiSchemas["CreateIntegrationCredentialHttpRequest"], key: string, scope?: IntegrationScope, reason?: string) {
  return api.post<IntegrationCredentialCreated>(integrationsPath(scope), scope ? { ...request, reason } : request, { headers: { "Idempotency-Key": key } });
}

export function updateIntegrationCredential(id: string, request: ApiSchemas["UpdateIntegrationCredentialHttpRequest"]) {
  return api.put<IntegrationCredentialDetail>(credentialPath(id), request);
}

export function rotateIntegrationCredential(id: string, request: ApiSchemas["RotateIntegrationCredentialHttpRequest"], key: string, scope?: IntegrationScope, reason?: string) {
  return api.post<IntegrationCredentialCreated>(`${credentialPath(id, scope)}/rotate`, scope ? { ...request, reason } : request, { headers: { "Idempotency-Key": key } });
}

export function revokeIntegrationCredential(id: string, request: ApiSchemas["RevokeIntegrationCredentialHttpRequest"], scope?: IntegrationScope, reason?: string) {
  return api.post<void>(`${credentialPath(id, scope)}/revoke`, scope ? { ...request, reason } : request);
}
