import type { PagedResultOfPlatformRecoveryResponse } from "@/shared/api/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, ClipboardCheck, FileSearch } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { usePermissions } from "@/auth/usePermissions";
import { invalidateNotifications } from "@/layouts/notifications/api";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { AccountRecoveryStatus, PlatformRecoveryResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { fetchRecoveries, fetchRecoveryCounts, recoveriesQueryKey, recoveriesQueryRoot, recoveryCountsQueryKey, type RecoveriesQuery } from "../api/recoveries";
import { createRecoveryColumns, recoveryPhoneRow } from "../columns";
import { ReviewRecoveryDialog } from "../components/ReviewRecoveryDialog";

const filterKeys = ["status"] as const;
const statuses: readonly (AccountRecoveryStatus | undefined)[] = [undefined, "Pending", "Approved", "Rejected"];
type OwnWrite = Pick<PlatformRecoveryResponse, "version" | "status" | "reason">;

export function RecoveriesPage() {
  const { t } = useTranslation(["platformRecoveries", "common"]); const format = useFormat(); const { phone } = useAppChrome(); const client = useQueryClient(); const location = useLocation();
  const { canPlatform } = usePermissions(); const canManage = canPlatform("platform.recoveries.manage");
  const { filters, pagination, query, result: recoveries, paginationProps } = usePagedQuery({ filterKeys, defaultSort: "-createdAtUtc",
    toQuery: (page, values): RecoveriesQuery => ({ ...page, status: statuses.find((value) => value === values.status) }),
    queryKey: recoveriesQueryKey, queryFn: fetchRecoveries, meta: { silent: true, blocksView: true } });
  // El resumen cuenta todo lo de la lista: los conteos se piden una vez, sin la búsqueda ni los filtros, porque los filtros
  // no llevan cantidades (143).
  const globalCounts = useQuery({ queryKey: recoveryCountsQueryKey({}), queryFn: () => fetchRecoveryCounts({}), meta: { silent: true } });
  const [ownWrites, setOwnWrites] = useState(() => new Map<string, OwnWrite>());
  const rows = (recoveries.data?.items ?? []).map((recovery) => {
    const written = ownWrites.get(recovery.id);
    return written && !(recovery.status !== "Pending" && recovery.version >= written.version) ? { ...recovery, ...written } : recovery;
  });
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const route = location.pathname + location.search;
  const { selection, open: select, close } = useQuickDetail(route, recoveries.isFetching);
  const [review, setReview] = useState<PlatformRecoveryResponse | null>(null);
  const target = selection && canManage && !recoveries.isPlaceholderData && !recoveries.error
    ? rows.find((row) => row.id === selection.id) : undefined;
  // Una decisión usa la versión que se abrió. Al cambiar la cuenta o los métodos se retira la revisión.
  const valid = !review || (target?.status === review.status && target.accountId === review.accountId
    && target.accountName === review.accountName && target.previousMethod === review.previousMethod && target.newMethod === review.newMethod
    && target.previousMethodType === review.previousMethodType && target.newMethodType === review.newMethodType);
  const selected = valid ? target : undefined;
  if (selection && !selected) close(Promise.resolve());
  function open(row: PlatformRecoveryResponse, trigger: HTMLElement | null, decide = false) {
    if (!canManage || recoveries.isPlaceholderData || recoveries.error) return;
    setReview(decide ? row : null);
    select(row.id, trigger, rows.indexOf(row));
  }
  const rowName = (recovery: PlatformRecoveryResponse) => recovery.accountId ? recovery.accountName || format.formatDateTime(recovery.createdAtUtc) : t("platformRecoveries:noAccount");
  const rowActions = (recovery: PlatformRecoveryResponse) => canManage && recovery.status === "Pending" ? <RowActions label={t("platformRecoveries:rowActions", { name: rowName(recovery) })} title={rowName(recovery)} actions={[
    { label: t("platformRecoveries:actions.detail"), accessibleName: t("platformRecoveries:actions.detail"), icon: FileSearch, onSelect: (trigger) => open(recovery, trigger) },
    { label: t("platformRecoveries:actions.review"), accessibleName: t("platformRecoveries:actions.review"), icon: ClipboardCheck, onSelect: (trigger) => open(recovery, trigger, true) },
  ]} /> : null;
  const columns = createRecoveryColumns(t, open, rowActions);
  const pending = globalCounts.data?.statuses.find((item) => item.status === "Pending")?.count ?? 0;
  const summary = globalCounts.data && !globalCounts.isError ? globalCounts.data.total === 0 ? t("platformRecoveries:summaryEmpty") : t("platformRecoveries:summary", {
    requests: t("platformRecoveries:requests", { count: globalCounts.data.total, total: format.formatInteger(globalCounts.data.total) }),
    pending: t("platformRecoveries:pending", { count: pending, total: format.formatInteger(pending) }),
  }) : globalCounts.isError ? null : undefined;
  const filtered = Boolean(pagination.search || query.status);
  return <>
    <Page title={t("platformRecoveries:title")} cover={{ leading: <KeyRound className="size-5" /> }} summary={summary} phoneBody="flush">
      <div className="flex flex-col gap-3 md:gap-3.5">
        <FilterBar sort={{ columns: columns, value: pagination.sort, onChange: pagination.setSort }} phoneTools="compact" screen={t("platformRecoveries:title")} label={t(phone ? "platformRecoveries:filters.phone" : "platformRecoveries:filters.label")} searchLabel={t("platformRecoveries:filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch} clearLabel={t("common:actions.clear")} onClear={filters.clear}
          filters={[{ key: "status", label: t("platformRecoveries:filters.status"), menuLabel: t("platformRecoveries:filters.statusMenu"), value: query.status ?? "", active: query.status !== undefined,
            onChange: (value) => filters.setFilter("status", value === "all" ? undefined : value), options: statuses.map((value) => ({ value: value ?? "all", label: t(`platformRecoveries:filters.statuses.${value ?? "all"}`) })) }]} />
        <Surface className="overflow-hidden" phoneFlush><DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(recovery) => recovery.id} openRowKey={selected?.id ?? null} mobileRow={(row) => recoveryPhoneRow(row, t, open, rowActions(row))}
          isLoading={recoveries.isPending} isFetching={recoveries.isFetching} error={recoveries.error ? apiErrorMessage(recoveries.error, t) : undefined} failure={recoveries.error} onRetry={() => { void recoveries.refetch(); void globalCounts.refetch(); }}
          emptyTitle={t(filtered ? "platformRecoveries:empty.filtered" : "platformRecoveries:empty.all")} emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("platformRecoveries:empty.clear")}</Button> : undefined} sort={pagination.sort} onSortChange={pagination.setSort} />
          {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}</Surface>
      </div>
    </Page>
    {selected && selection ? <ReviewRecoveryDialog key={selected.id} recovery={review ?? selected} reviewing={Boolean(review)}
      onReview={() => setReview(selected)} returnFocusTo={selection.trigger} onClose={() => close(Promise.resolve())} onResolved={(response, operation) => {
      const written: OwnWrite = { version: response.version, status: operation.action === "approve" ? "Approved" : "Rejected", reason: operation.reason };
      setOwnWrites((previous) => new Map(previous).set(operation.id, written));
      client.setQueriesData<PagedResultOfPlatformRecoveryResponse>({ queryKey: [...recoveriesQueryRoot, "paged"] }, (data) => data ? { ...data, items: data.items.map((row) => row.id === operation.id ? { ...row, ...written } : row) } : data);
      toastSuccess(t(operation.action === "approve" ? "platformRecoveries:messages.approved" : "platformRecoveries:messages.rejected", { method: selected.newMethod, account: selected.accountName || format.formatEmpty() }));
      void client.invalidateQueries({ queryKey: recoveriesQueryRoot }); void invalidateNotifications(client);
    }} /> : null}
  </>;
}
