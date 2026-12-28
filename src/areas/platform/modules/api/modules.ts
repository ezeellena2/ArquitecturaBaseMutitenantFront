// El catálogo y los pedidos comparten la raíz para invalidarse juntos al cambiar una oferta o resolver un pedido.
import { api } from "@/shared/api/httpClient";
import type { InboxFilters } from "@/shared/api/platformInbox";
import { moduleInbox as inbox, platformModulesPath as path, platformModulesQueryRoot, type ModuleRequestsQuery } from "@/shared/api/moduleRequests";
import type {
  ApproveModuleRequest,
  PlatformModuleResponse, RejectModuleRequest, UpdateModuleOfferRequest, VersionResponse,
} from "@/shared/api/types";

export { platformModulesQueryRoot, moduleRequestsQueryRoot, type ModuleRequestsQuery } from "@/shared/api/moduleRequests";
export const moduleCatalogQueryKey = [...platformModulesQueryRoot, "catalog"] as const;

export function fetchPlatformModules(signal?: AbortSignal): Promise<PlatformModuleResponse[]> {
  return api.get(path, { signal });
}

export function updateModuleOffer(key: string, { offered, reason, version }: UpdateModuleOfferRequest): Promise<VersionResponse> {
  return api.put(`${path}/${encodeURIComponent(key)}`, { offered, reason, version });
}

export type ModuleRequestCountsQuery = InboxFilters<ModuleRequestsQuery>;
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
