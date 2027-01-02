/// La búsqueda incluye lo que hace cada función, aunque no requiera atención.
import { Layers } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { StuckWorkResponse, WorkFunctionResponse } from "@/shared/api/types";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useFilters } from "@/shared/hooks/useFilters";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { foldText } from "@/shared/lib/text";
import { fetchWork, jobsKey } from "@/shared/platform/jobs";
import { JobState } from "@/shared/platform/JobState";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import { JobsOverview } from "../components/JobsOverview";
import { FunctionCount, ItemCount, OlderWork, OrganizationCount } from "../components/WorkCounts";
import { WorkFunctionDetail } from "../components/WorkFunctionDetail";

const keys = ["estado", "funcion"] as const;

export function StuckWorkPage() {
  return <JobsOverview view="work">{props => <WorkList {...props} />}</JobsOverview>;
}

function WorkList({ work, scope, refreshing, refresh }: {
  work: StuckWorkResponse;
  scope: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
}) {
  const { t } = useTranslation(["platformJobs", "common"]);
  useBreadcrumbLeaf(t("work"));
  const location = useLocation();
  const origin = useListOrigin(!refreshing);
  const { selection, open, close } = useQuickDetail(JSON.stringify([scope, location.search]), refreshing);
  const { values, setFilter } = useFilters(keys);
  const update = useQueryUpdate();
  const pagination = usePagination();
  const { search, setSearch, sort, setSort } = pagination;
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const attention = values.estado === "attention" || (values.estado !== "all" && work.attention > 0);
  const phrase = foldText(search?.trim() ?? "");
  const filtered = work.functions.filter(row => phrase
    ? [row.name, row.includes].some(text => foldText(text).includes(phrase))
    : !attention || row.needsAttention);
  const allHealthy = work.functions.length > 0 && !work.attention && !work.older
    && work.functions.every(row => row.state === "upToDate");
  const clear = () => update({ estado: "all", search: undefined, page: undefined });

  function identity(row: WorkFunctionResponse) {
    return <CompactIdentity id={row.key} title={row.name}
      leading={<Layers aria-hidden className="size-8 shrink-0 rounded-lg bg-[var(--marca-t)] p-2 text-[var(--marca-tx)]" />}
      onOpen={trigger => open(row.key, trigger, rows.indexOf(row))} />;
  }
  const state = (row: WorkFunctionResponse) => <JobState state={row.state} needsAttention={row.needsAttention} />;
  const columns: Column<WorkFunctionResponse>[] = [
    { id: "name", header: t("stuck.name"), type: "custom", mobile: "primary", width: "14.125rem", sortable: true,
      sortValue: row => row.name, className: "py-0", cell: identity },
    { id: "state", header: t("stuck.state"), type: "custom", width: "8.625rem", sortable: true,
      sortValue: row => t(`states.${row.state}`), cell: state },
    { id: "items", header: t("stuck.quantity"), type: "custom", width: "8.25rem", sortable: true,
      sortAs: "number", sortValue: row => row.items, cell: row => <ItemCount row={row} /> },
    { id: "organizations", header: t("stuck.organizationsColumn"), type: "custom", width: "8.25rem", sortable: true,
      sortAs: "number", sortValue: row => row.items ? row.organizations : null, cell: row => <OrganizationCount row={row} /> },
    { id: "since", header: t("stuck.since"), type: "dateTime", width: "10.375rem", sortable: true, value: row => row.sinceUtc },
    { id: "next", header: t("nextStep"), type: "custom", sortable: true, className: "wrap-anywhere text-[var(--t2)]",
      sortValue: row => row.items || row.needsAttention ? row.nextStep : "",
      cell: row => row.items || row.needsAttention ? row.nextStep : <EmptyValue /> },
  ];
  const rows = sortRows(filtered, columns, sort);
  const linked = values.funcion;
  const detail = linked ? { id: linked, index: rows.findIndex(row => row.key === linked), trigger: null, scope } : selection;
  const restricted = Boolean(phrase || attention);
  return <div className="flex flex-col gap-3">
    <FilterBar phoneTools="inline" label={t("stuck.filters")} searchLabel={t("stuck.search")}
      searchValue={search ?? ""} onSearchChange={setSearch} clearLabel={t("common:actions.clear")} onClear={clear}
      sort={{ columns, value: sort, onChange: setSort }} filters={[
        { key: "estado", label: t("stuck.state"), menuLabel: t("stuck.stateMenu"),
          value: attention ? "attention" : "all", active: attention,
          options: [{ value: "all", label: t("stuck.all") }, { value: "attention", label: t("needsAttention") }],
          onChange: value => setFilter("estado", value) },
      ]} />
    {attention && !phrase && <p className="flex flex-wrap items-center gap-x-3 text-sm text-[var(--t2)]">
      <span>{t("stuck.only")}</span>
      <Button variant="link" className="min-h-11" onClick={clear}>{t("stuck.showAll")}</Button>
    </p>}
    {allHealthy && <Banner tone="success">
      <strong className="block">{t("stuck.healthy")}</strong><span>{t("stuck.coverage")}</span>
    </Banner>}
    <Surface phoneFlush className="overflow-hidden">
      <PagedTable page={pagination} preferList={narrow} rows={rows} columns={columns} sort={sort} onSortChange={setSort}
        rowKey={row => row.key} isFetching={refreshing} openRowKey={detail?.id}
        emptyTitle={restricted ? t("noMatches") : t("stuck.none")}
        emptyAction={restricted ? <Button variant="outline" onClick={clear}>{t("clearFilters")}</Button> : undefined}
        mobileRow={row => <CompactPhoneRow identity={identity(row)} summary={<span className="flex flex-col gap-1">
          {state(row)}
          {row.items > 0 && <>
            <FunctionCount row={row} />
            <span>{t("stuck.since")} <DateText value={row.sinceUtc} kind="dateTime" /></span>
          </>}
          {(row.items > 0 || row.needsAttention) && <span className="wrap-anywhere">{row.nextStep}</span>}
        </span>} />} />
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-[var(--borde)] px-4 py-2 text-sm text-[var(--t2)]">
        <span>{t("stuck.window")}{" · "}{t("checked")} <DateText value={work.observedAtUtc} kind="dateTime" /></span>
        <Button variant="link" asChild className="min-h-11">
          <Link data-detail-id="technical" to="/plataforma/trabajos/tecnico" state={origin("technical")}>{t("technical.title")}</Link>
        </Button>
      </div>
    </Surface>
    <OlderWork older={work.older} limitReached={work.limitReached} />
    {detail && <QuickDetail<WorkFunctionResponse> selection={detail} onClose={linked ? () => setFilter("funcion", undefined) : close}
      title={work.functions.find(row => row.key === detail.id)?.name ?? t("stuck.name")}
      queryKey={jobsKey(scope, "function", detail.id)} matches={row => row.key === detail.id}
      load={async signal => (await fetchWork(signal)).functions.find(row => row.key === detail.id)} onMissing={refresh}>
      {row => <WorkFunctionDetail row={row} />}
    </QuickDetail>}
  </div>;
}
