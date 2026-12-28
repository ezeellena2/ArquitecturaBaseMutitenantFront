// El catálogo y los pedidos comparten la raíz para invalidarse juntos al cambiar una oferta o resolver un pedido.
import { api } from "@/shared/api/httpClient";
import { platformInbox, type InboxFilters } from "@/shared/api/platformInbox";
import type {
  ApproveModuleRequest, ModuleRequestFilterCounts, ModuleRequestState, PagedRequest, PagedResultOfPlatformModuleRequestResponse,
  PlatformModuleResponse, RejectModuleRequest, UpdateModuleOfferRequest, VersionResponse,
} from "@/shared/api/types";

const path = "/api/platform/modules";
export const platformModulesQueryRoot = ["platform-modules"] as const;
export const moduleCatalogQueryKey = [...platformModulesQueryRoot, "catalog"] as const;

export function fetchPlatformModules(signal?: AbortSignal): Promise<PlatformModuleResponse[]> {
  return api.get(path, { signal });
}

export function updateModuleOffer(key: string, { offered, reason, version }: UpdateModuleOfferRequest): Promise<VersionResponse> {
  return api.put(`${path}/${encodeURIComponent(key)}`, { offered, reason, version });
}

export interface ModuleRequestsQuery extends PagedRequest { key?: string; status?: ModuleRequestState }
export type ModuleRequestCountsQuery = InboxFilters<ModuleRequestsQuery>;
export const moduleRequestsQueryRoot = [...platformModulesQueryRoot, "requests"] as const;
const inbox = platformInbox<ModuleRequestsQuery, PagedResultOfPlatformModuleRequestResponse, ModuleRequestFilterCounts>(
  `${path}/requests`, moduleRequestsQueryRoot,
);
export const moduleRequestsQueryKey = inbox.pageKey;
export const moduleRequestCountsQueryKey = inbox.countsKey;
export const fetchModuleRequests = inbox.page;
export const fetchModuleRequestCounts = inbox.counts;

export function approveModuleRequest(id: string, { version, reason, expiresOn }: ApproveModuleRequest, key: string) {
  return inbox.decide(id, "approve", { version, reason, expiresOn }, key);
}

export function rejectModuleRequest(id: string, { version, publicReason }: RejectModuleRequest, key: string) {
  return inbox.decide(id, "reject", { version, publicReason }, key);
}
