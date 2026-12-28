// Una fila por pedido, con dirección para distinguir organizaciones homónimas. Los filtros viven en la URL.
import { useQuery } from "@tanstack/react-query";
import { Check, Contact, Inbox, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { ModuleRequestState, PlatformModuleRequestResponse as RequestRow } from "@/shared/api/types";
import { moduleRequestTones as tones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { ModuleIcon } from "@/shared/modules/ModuleIcon";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import {
  fetchModuleRequestCounts, fetchModuleRequests, fetchPlatformModules, moduleCatalogQueryKey,
  moduleRequestCountsQueryKey, moduleRequestsQueryKey, type ModuleRequestsQuery,
} from "../api/modules";
import { DecisionDialog, type Decision, RequestDetail } from "../RequestDecision";
import { useApprovalBlock } from "../useApprovalBlock";

const keys = ["status", "key"] as const;
const states: ModuleRequestState[] = ["Pending", "Approved", "Rejected", "Canceled"];

export function RequestsPage() {
  const { t } = useTranslation(["modules", "common"]);
  const format = useFormat();
  const location = useLocation();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { canPlatform } = usePermissions();
  const manage = canPlatform("platform.modules.manage");
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys: keys, queryKey: moduleRequestsQueryKey, queryFn: fetchModuleRequests,
    toQuery: (page, values): ModuleRequestsQuery => ({ ...page, status: states.find((state) => state === values.status), key: values.key }),
    meta: { silent: true, blocksView: true },
  });
  const catalog = useQuery({ queryKey: moduleCatalogQueryKey, queryFn: ({ signal }) => fetchPlatformModules(signal), meta: { silent: true } });
  const counts = useQuery({ queryKey: moduleRequestCountsQueryKey({}), queryFn: ({ signal }) => fetchModuleRequestCounts({}, signal),
    meta: { silent: true } });
  const pending = counts.data?.statuses.find((item) => item.status === "Pending")?.count ?? 0;
  const rows = result.isSuccess ? result.data.items : [];
  const { selection, open, close } = useQuickDetail(location.pathname + location.search, result.isFetching);
  const [decision, setDecision] = useState<Decision>();
  const target = selection && !result.isPlaceholderData ? rows.find((row) => row.id === selection.id) : undefined;
  useEffect(() => {
    if (selection && !target) close(Promise.resolve());
  }, [selection, target, close]);
  if (decision && (!manage || location.search !== decision.search)) setDecision(undefined);
  const block = useApprovalBlock();
  const name = (row: RequestRow) => [row.organizationName, row.organizationSlug, row.moduleName].join(" · ");
  const show = (row: RequestRow, trigger: HTMLElement | null) => open(row.id, trigger, rows.indexOf(row));
  const decide = (row: RequestRow, action: Decision["action"], trigger: HTMLElement | null) => {
    if (manage && !result.isPlaceholderData && row.can.includes(action)) setDecision({ row, action, trigger, search: location.search });
  };
  const actions = (row: RequestRow) => !manage || !row.can.length || result.isPlaceholderData ? null :
    <RowActions label={t("actions.menu", { module: name(row) })} title={name(row)} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (button) => show(row, button) },
      { label: t("inbox.approve"), accessibleName: t("inbox.approve"), icon: Check, onSelect: (button) => decide(row, "approve", button),
        disabledReason: !row.can.includes("approve") ? block(row) : undefined },
      { label: t("inbox.reject"), accessibleName: t("inbox.reject"), icon: X, onSelect: (button) => decide(row, "reject", button),
        destructive: true, hidden: !row.can.includes("reject") },
    ]} />;
  const identity = (row: RequestRow) => <CompactIdentity id={row.id} leading={<ModuleIcon id={row.key} />}
    label={t("open", { name: name(row) })} title={<>{row.organizationName}<span className="block font-normal text-[var(--t2)]">{row.organizationSlug}</span></>}
    onOpen={(button) => show(row, button)} />;
  const columns: Column<RequestRow>[] = [
    { id: "organizationName", type: "custom", header: t("inbox.organization"), mobile: "primary", sortable: true, cell: identity },
    { id: "key", type: "custom", header: t("module"), cell: (row) => row.moduleName },
    { id: "requestedAtUtc", type: "dateTime", header: t("inbox.date"), sortable: true, value: (row) => row.requestedAtUtc },
    { id: "state", type: "status", header: t("inbox.state"), sortable: true, value: (row) => row.state, tones, mobile: "status" },
  ];
  if (manage) columns.push({ id: "actions", type: "actions", header: t("actions.header"), cell: actions });
  const filtered = !!(pagination.search || query.status || query.key);
  return <>
    <Page title={t("inbox.title")} cover={{ leading: <Inbox className="size-5" /> }} phoneBody="flush"
      summary={counts.data && !counts.error ? t("inbox.summary", { total: format.formatInteger(counts.data.total), pending: format.formatInteger(pending) }) : undefined}>
      <div className="flex flex-col gap-3 md:gap-3.5">
        <FilterBar screen={t("inbox.title")} label={t("inbox.filters")} searchLabel={t("inbox.search")}
          phoneTools="compact" sort={{ columns, value: pagination.sort, onChange: pagination.setSort }}
          searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch} clearLabel={t("common:actions.clear")} onClear={filters.clear}
          filters={[
            { key: "status", label: t("inbox.all"), menuLabel: t("inbox.state"), value: query.status ?? "", active: !!query.status,
              onChange: (value) => filters.setFilter("status", value || undefined),
              options: [{ value: "", label: t("inbox.all") }, ...states.map((value) => ({ value, label: format.formatEnum("ModuleRequestState", value) }))] },
            { key: "key", label: t("inbox.allModules"), menuLabel: t("module"), value: query.key ?? "", active: !!query.key,
              onChange: (value) => filters.setFilter("key", value || undefined),
              options: [{ value: "", label: t("inbox.allModules") }, ...(catalog.data ?? []).map((row) => ({ value: row.key, label: row.name }))] },
          ]} />
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id} openRowKey={selection?.id}
            mobileRow={(row) => <CompactPhoneRow identity={identity(row)} trailing={actions(row)}
              summary={<span className="flex flex-wrap items-center gap-1">{row.moduleName}<StatusBadge tones={tones} value={row.state} />
                <DateText value={row.requestedAtUtc} kind="dateTime" /></span>} />}
            sort={pagination.sort} onSortChange={pagination.setSort} isLoading={result.isPending} isFetching={result.isFetching}
            failure={result.error} error={result.error ? apiErrorMessage(result.error, t) : undefined} onRetry={() => void result.refetch()}
            emptyTitle={t(filtered ? "inbox.none" : "inbox.empty")}
            emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("common:actions.clear")}</Button> : undefined} />
          {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
        </Surface>
      </div>
    </Page>
    {target && selection ? <QuickDetail selection={selection} onClose={close} title={t("inbox.detail")}
      queryKey={moduleRequestsQueryKey(query)}
      load={async (signal) => (await fetchModuleRequests(query, signal)).items.find((row) => row.id === target.id)}
      matches={(row) => row.id === target.id} onMissing={() => result.refetch()}>
      {(row) => <RequestDetail row={row} />}
    </QuickDetail> : null}
    {decision && manage ? <DecisionDialog decision={decision} close={() => setDecision(undefined)} /> : null}
  </>;
}
