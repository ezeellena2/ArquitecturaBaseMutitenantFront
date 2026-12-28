// Conserva las claves de consulta y el cuerpo de decisión de Recuperaciones en la bandeja común.
import { platformInbox, type InboxAction, type InboxFilters } from "@/shared/api/platformInbox";
import type {
  AccountRecoveryStatus, PagedRequest, PagedResultOfPlatformRecoveryResponse, PlatformAccountActionRequest, PlatformRecoveryFilterCounts,
} from "@/shared/api/types";

export interface RecoveriesQuery extends PagedRequest { status?: AccountRecoveryStatus }
export type RecoveryCountsQuery = InboxFilters<RecoveriesQuery>;
export type RecoveryAction = InboxAction;

export const recoveriesQueryRoot = ["platform-recoveries"] as const;
const inbox = platformInbox<RecoveriesQuery, PagedResultOfPlatformRecoveryResponse, PlatformRecoveryFilterCounts>(
  "/api/platform/recoveries", recoveriesQueryRoot,
);
export const recoveriesQueryKey = inbox.pageKey;
export const recoveryCountsQueryKey = inbox.countsKey;
export const fetchRecoveries = inbox.page;
export const fetchRecoveryCounts = inbox.counts;
export function changeRecovery(id: string, action: RecoveryAction, request: PlatformAccountActionRequest, key: string) {
  return inbox.decide(id, action, request, key);
}
