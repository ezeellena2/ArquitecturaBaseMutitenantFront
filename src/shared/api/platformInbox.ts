// Recuperaciones y pedidos de módulos comparten la bandeja paginada y el envío idempotente de la decisión.
import { api } from "./httpClient";
import { toSearch } from "./toSearch";
import type { PagedRequest, VersionResponse } from "./types";

export type InboxAction = "approve" | "reject";
export type InboxFilters<Query extends PagedRequest> = Omit<Query, "page" | "pageSize" | "sort">;

export function platformInbox<Query extends PagedRequest, Page, Counts>(path: string, root: readonly string[]) {
  return {
    pageKey: (query: Query) => [...root, "paged", query] as const,
    countsKey: (filters: InboxFilters<Query>) => [...root, "counts", filters] as const,
    page: (query: Query, signal?: AbortSignal) => api.get<Page>(`${path}/paged${toSearch(query, true)}`, { signal }),
    counts: (filters: InboxFilters<Query>, signal?: AbortSignal) =>
      api.get<Counts>(`${path}/filter-counts${toSearch(filters, true)}`, { signal }),
    decide: (id: string, action: InboxAction, body: object, key: string) =>
      api.post<VersionResponse>(`${path}/${encodeURIComponent(id)}/${action}`, body, { headers: { "Idempotency-Key": key } }),
  };
}
