import { api } from "@/shared/api/httpClient";
import type { OrganizationAuditActorResponse, OrganizationAuditCursorResponse, PagedRequest, PagedResultOfOrganizationAuditActorResponse } from "@/shared/api/types";
import { optionPage, type ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";

/// Los tipos de actor siguen disponibles aun cuando una entrada histórica no traiga su identificador.
export const auditActorKinds = ["System", "PlatformOperator", "Integration"] as const;
export type AuditActorKind = (typeof auditActorKinds)[number];

/// Por dónde llegó un cambio que no se guardó desde la pantalla. Lo hecho en la app no tiene canal.
export const auditChannels = ["WhatsApp", "Mcp"] as const;
export type AuditChannel = (typeof auditChannels)[number];

export interface AuditQuery {
  after?: string;
  limit?: number;
  period?: string;
  category?: string;
  /** Una persona; el back deja afuera lo que hicieron el sistema y la plataforma. */
  actorId?: string;
  actorKind?: AuditActorKind;
  channel?: AuditChannel;
  search?: string;
}

export const auditQueryRoot = ["organization-audit"] as const;

function queryString(query: AuditQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export function fetchAudit(query: AuditQuery): Promise<OrganizationAuditCursorResponse> {
  const search = queryString(query);
  return api.get<OrganizationAuditCursorResponse>(`/api/organization/audit${search ? `?${search}` : ""}`);
}

type ActorOptionsFilters = Omit<AuditQuery, "after" | "actorId" | "actorKind" | "limit">;

export function fetchAuditActors(filters: ActorOptionsFilters, page: PagedRequest = optionPage, signal?: AbortSignal): Promise<PagedResultOfOrganizationAuditActorResponse> {
  const { search: auditSearch, ...otherFilters } = filters;
  return api.get(`/api/organization/audit/actors/paged?${toSearch({ ...otherFilters, auditSearch, ...page })}`, { signal });
}

export function auditActorOptions(access: string, filters: ActorOptionsFilters): ResourceOptions<OrganizationAuditActorResponse> {
  return { queryKeyRoot: [...auditQueryRoot, "actor-options", access, filters], lookupKeyRoot: [...auditQueryRoot, "actor-options", access],
    id: (actor) => actor.actorId ?? actor.actorKind, queryFn: (query, signal) => fetchAuditActors(filters, query, signal) };
}
