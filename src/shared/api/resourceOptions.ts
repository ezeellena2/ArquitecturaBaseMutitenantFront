import type { QueryClient } from "@tanstack/react-query";
import type { PagedResultOfRoleResponse, PagedResultOfCompanyResponse } from "@/shared/api/types";
import { api } from "./httpClient";
import type { PageSize } from "./pageSizes";
import { toSearch } from "./toSearch";
import type { CompanyCandidateResponse, CompanyResponse, PagedRequest, RoleResponse, RoleScopeFilter } from "./types";

export const optionPage: PagedRequest = { page: 1, pageSize: 10, sort: "name" };

export type PagedResource<T> = Omit<PagedResultOfRoleResponse, "items"> & { items: readonly T[] };

export interface ResourceOptions<T, TPage extends PagedResource<T> = PagedResource<T>> {
  readonly queryKeyRoot: readonly unknown[];
  readonly lookupKeyRoot?: readonly unknown[];
  readonly queryFn: (query: PagedRequest, signal?: AbortSignal) => Promise<TPage>;
  readonly id: (item: T) => string;
  readonly pageSize?: PageSize;
}

export function fetchCompanyOptions(query: PagedRequest = optionPage, signal?: AbortSignal): Promise<PagedResultOfCompanyResponse> {
  return api.get(`/api/companies/paged?${toSearch({ ...query, status: "Active" })}`, { signal });
}

export const companiesQueryRoot = ["companies"] as const;
/** Los usuarios de la organización: «Cargar teléfonos» (WhatsApp) los vuelve a leer después de invitar. */
export const usersQueryRoot = ["organization-users"] as const;
/** La auditoría de Plataforma: la ficha de una cuenta la vuelve a leer después de una acción que deja un evento. */
export const platformAuditQueryRoot = ["platform-audit"] as const;

/**
 * La parte de la clave que marca los formularios que otro módulo ofrece para mandar («Enviar formulario» de un chat de
 * WhatsApp, E14). Va dentro de la clave de ese módulo, así lo sigue releyendo lo suyo (el chat), y Formularios los vuelve a
 * leer al dar de baja, borrar, copiar o reactivar uno (E17) sin conocer esa clave.
 */
export const offeredFormsQueryPart = "offered-forms";

/** Vuelve a leer los formularios ofrecidos de todos los chats (la lista cacheada vale 30 s: si no, ofrecería uno dado de baja). */
export function invalidateOfferedForms(client: QueryClient): Promise<void> {
  return client.invalidateQueries({ predicate: (query) => query.queryKey.includes(offeredFormsQueryPart) });
}
export const companyQueryKey = (companyId: string) => [...companiesQueryRoot, "detail", companyId] as const;

export function fetchCompany(companyId: string, signal?: AbortSignal): Promise<CompanyResponse> {
  return api.get(`/api/companies/${encodeURIComponent(companyId)}`, { signal });
}

export function companyQuery(companyId: string) {
  return { queryKey: companyQueryKey(companyId), queryFn: ({ signal }: { signal: AbortSignal }) => fetchCompany(companyId, signal), meta: { silent: true } };
}

export const companyOptions: ResourceOptions<CompanyResponse> = {
  queryKeyRoot: ["companies", "options"], queryFn: fetchCompanyOptions, id: (company) => company.id,
};

export function roleOptions(scope: RoleScopeFilter, companyId?: string): ResourceOptions<RoleResponse> {
  return {
    queryKeyRoot: ["roles", "options", { scope, companyId }], id: (role) => role.id,
    queryFn: (query, signal) => api.get(`/api/roles/paged?${toSearch({ ...query, scope, companyId })}`, { signal }),
  };
}

export function companyRoleOptions(companyId: string, canReadMembers: boolean): ResourceOptions<RoleResponse> {
  if (!canReadMembers) return roleOptions("Company", companyId);
  return {
    queryKeyRoot: ["roles", "options", "company", companyId], id: (role) => role.id,
    queryFn: (query, signal) => api.get(`/api/companies/${encodeURIComponent(companyId)}/roles/paged?${toSearch(query)}`, { signal }),
  };
}

export function ownCompanyRoleOptions(companyId: string, canReadMembers: boolean): ResourceOptions<RoleResponse> {
  return {
    queryKeyRoot: ["roles", "company-own", { companyId, canReadMembers }], id: (role) => role.id,
    queryFn: (query, signal) => api.get<PagedResultOfRoleResponse>(
      canReadMembers ? `/api/companies/${encodeURIComponent(companyId)}/roles/paged?${toSearch({ ...query, onlyOwn: true })}`
        : `/api/roles/paged?${toSearch({ ...query, companyId, onlyOwn: true })}`, { signal }),
  };
}

export function companyCandidateOptions(companyId: string): ResourceOptions<CompanyCandidateResponse> {
  // Decisión 96: la ruta de la empresa conserva el correo enmascarado y busca únicamente por nombre.
  return {
    queryKeyRoot: ["organization-users", "options", "company-candidates", companyId], id: (member) => member.memberId,
    queryFn: (query, signal) => api.get(`/api/companies/${encodeURIComponent(companyId)}/candidates/paged?${toSearch({ ...query, sort: "displayName" })}`, { signal }),
  };
}
