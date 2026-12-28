import { CalendarClock, Copy, Play, Send, FileText, ListChecks } from "lucide-react";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { BroadcastStatusBadge } from "../components/BroadcastStatusBadge";
import { broadcastDate } from "../lib/broadcastText";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { BanIcon } from "@/shared/ui/icons";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import type { WhatsAppBroadcastResponse, WhatsAppBroadcastStatus } from "../../api/types";
import { fetchBroadcast, broadcastQueryKey, broadcastsQueryKey, fetchBroadcasts, type BroadcastsQuery } from "../api/broadcasts";
import { broadcastDateCell, broadcastDetail, broadcastPath, broadcastSortColumns, broadcastStatusTones, createBroadcastColumns, duplicatePath, newBroadcastPath } from "../columns";
import { PausedBroadcastDialog } from "../components/PausedBroadcastDialog";
import { pauseDisabledReason } from "../lib/broadcastText";
import { countOf } from "../../lib/values";
import { useBroadcastActions } from "../lib/useBroadcastActions";

const broadcastFilterKeys = ["status"] as const;
// Orden del filtro «Estado» de WA-Difusiones-Base2: todos y después cada estado.
const statuses: readonly (WhatsAppBroadcastStatus | undefined)[] = [undefined, "Scheduled", "Sending", "Paused", "Sent", "Cancelled"];
const allValue = "all";

const previewPage = { page: 1, pageSize: 10, sort: "-changedAtUtc" } as const;

export function BroadcastsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const [pausedNotice, setPausedNotice] = useState<WhatsAppBroadcastResponse | null>(null);
  const { filters, pagination, query, result: broadcasts, paginationProps } = usePagedQuery({ defaultSort: "-date",
    filterKeys: broadcastFilterKeys,
    toQuery: (page, values): BroadcastsQuery => ({ ...page, status: statuses.find((status) => status !== undefined && status === values.status) }),
    queryKey: broadcastsQueryKey, queryFn: fetchBroadcasts, meta: { silent: true, blocksView: true },
  });
  const actions = useBroadcastActions();
  const data = broadcasts.data;
  const filtered = Boolean(query.status || pagination.search);

  const navigate = useNavigate();
  const { phone } = useAppChrome();
  const origin = useListOrigin(broadcasts.isSuccess && !broadcasts.isPlaceholderData && !broadcasts.isFetching);
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = data?.items ?? [];
  const ambiguous = repeatedNames(rows, (row) => row.name);
  const label = (row: WhatsAppBroadcastResponse) => {
    if (!ambiguous(row)) return row.name;
    const when = broadcastDate(row);
    return [row.name, row.template.name, when && !format.isLoading ? format.formatDateTime(when) : null].filter(Boolean).join(" · ");
  };
  const allowed = me.effectivePermissions.organization.includes("whatsapp.broadcasts");
  const { selection, open, close } = useQuickDetail(JSON.stringify(["broadcasts", query, allowed]), broadcasts.isFetching);
  const identity = (row: WhatsAppBroadcastResponse) => <CompactIdentity id={row.id} title={row.name} label={label(row)}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--s2)] text-[var(--marca-tx)]"><Send className="size-4" /></span>}
    onOpen={(trigger) => open(row.id, trigger, rows.indexOf(row))} />;
  const rowActions = (broadcast: WhatsAppBroadcastResponse) => <RowActions
    label={t("whatsapp:broadcasts.rowActions", { name: label(broadcast) })}
    title={label(broadcast)} showMenuTitle={ambiguous(broadcast)}
    pending={actions.resumingId === broadcast.id}
    actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: FileText, onSelect: (trigger) => open(broadcast.id, trigger, rows.indexOf(broadcast)) },
      { label: t("whatsapp:broadcasts.actions.results"), accessibleName: t("whatsapp:broadcasts.actions.results"), icon: ListChecks, onSelect: () => { void navigate(broadcastPath(broadcast.id), { state: origin(broadcast.id) }); } },
      { label: t("whatsapp:broadcasts.actions.resume"), accessibleName: t("whatsapp:broadcasts.actions.resume"), icon: Play,
        hidden: broadcast.status !== "Paused" || broadcast.pause?.reason === "WindowExpired", disabledReason: pauseDisabledReason(broadcast, format, t), onSelect: () => actions.resume(broadcast) },
      { label: t("whatsapp:broadcasts.window.reschedule"), accessibleName: t("whatsapp:broadcasts.window.reschedule"), icon: CalendarClock,
        hidden: !broadcast.canReschedule, onSelect: (trigger) => actions.reschedule(broadcast, trigger) },
      { label: t("whatsapp:broadcasts.actions.duplicate"), accessibleName: t("whatsapp:broadcasts.actions.duplicate"), icon: Copy, onSelect: () => { void navigate(duplicatePath(broadcast.id), { state: origin(broadcast.id) }); } },
      { label: t("whatsapp:broadcasts.actions.cancel"), accessibleName: t("whatsapp:broadcasts.actions.cancel"), icon: BanIcon, destructive: true,
        hidden: broadcast.status !== "Scheduled" && broadcast.status !== "Paused", onSelect: (trigger) => actions.askCancel(broadcast, trigger) },
    ]} />;
  const columns: Column<WhatsAppBroadcastResponse>[] = [
    ...createBroadcastColumns(t, identity, setPausedNotice),
    { id: "actions", header: t("whatsapp:broadcasts.columns.actions"), type: "actions", cell: rowActions },
  ];
  const summary = data ? <>
    <span>{t("whatsapp:broadcasts.summaryTotal", countOf(format, data.totalCount))}</span>
    {data.scheduled > 0 ? <><SublineSeparator /><span>{t("whatsapp:broadcasts.summaryScheduled", countOf(format, data.scheduled))}</span></> : null}
    {data.paused > 0 ? <><SublineSeparator /><span>{t("whatsapp:broadcasts.summaryPaused", countOf(format, data.paused))}</span></> : null}
  </> : undefined;

  const create = <Button asChild variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs">
    <Link to={newBroadcastPath} state={origin("")}>{t("whatsapp:broadcasts.new")}</Link>
  </Button>;
  return <>
    <Page title={t("whatsapp:broadcasts.title")} summary={summary} phoneBody="gray"
      cover={{ leading: <Send className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4"
          sort={{ columns: broadcastSortColumns(columns, t), value: pagination.sort, onChange: pagination.setSort }} screen={t("whatsapp:broadcasts.title")} label={t("whatsapp:broadcasts.filters.label")} searchLabel={t("whatsapp:broadcasts.filters.search")}
          searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          filters={[{ key: "status", label: t("whatsapp:broadcasts.filters.status"), menuLabel: t("whatsapp:broadcasts.filters.statusMenu"),
            value: query.status ?? "", active: query.status !== undefined, onChange: (value) => filters.setFilter("status", value === allValue ? undefined : value),
            options: statuses.map((status) => ({ value: status ?? allValue, label: status ? format.formatEnum("WhatsAppBroadcastStatus", status) : t("whatsapp:broadcasts.filters.allStatuses") })) }]}
          clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} />
        <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(broadcast) => broadcast.id} sort={pagination.sort} onSortChange={pagination.setSort}
            mobileRow={(broadcast) => <CompactPhoneRow identity={identity(broadcast)} trailing={rowActions(broadcast)}
              summary={<span className="inline-flex flex-wrap items-center gap-x-2">
                <BroadcastStatusBadge broadcast={broadcast} tones={broadcastStatusTones} t={t} onPauseInfo={setPausedNotice} />
                {broadcastDateCell(broadcast)}
              </span>} />}
            isLoading={broadcasts.isPending} isFetching={broadcasts.isFetching}
            error={broadcasts.error ? apiErrorMessage(broadcasts.error, t) : undefined} failure={broadcasts.error} onRetry={() => { void broadcasts.refetch(); }}
            emptyTitle={filtered ? t("whatsapp:broadcasts.empty.filtered") : t("whatsapp:broadcasts.empty.all")}
            emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
          {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && allowed && rows.some((row) => row.id === selection.id) ? <QuickDetail selection={selection} onClose={close}
      title={t("whatsapp:broadcasts.detail.title")} queryKey={broadcastQueryKey(selection.id, previewPage)} fullRecord
      load={(signal) => fetchBroadcast(selection.id, previewPage, signal)} matches={(page) => page.broadcast.id === selection.id}
      onRead={({ broadcast }, at) => {
        const listed = rows.find((row) => row.id === broadcast.id);
        if (listed?.version !== broadcast.version && !broadcasts.isFetching
          && at > Math.max(broadcasts.dataUpdatedAt, broadcasts.errorUpdatedAt)) void broadcasts.refetch();
      }}
      onMissing={() => broadcasts.refetch()} footer={({ broadcast }) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={broadcastPath(broadcast.id)} state={origin(broadcast.id)}>{t("whatsapp:broadcasts.actions.results")}</Link>
      </Button>}>
      {({ broadcast }) => broadcastDetail(broadcast, t)}
    </QuickDetail> : null}
    {pausedNotice ? <PausedBroadcastDialog broadcast={pausedNotice} onClose={() => setPausedNotice(null)} /> : null}
    {actions.dialog}
  </>;
}
