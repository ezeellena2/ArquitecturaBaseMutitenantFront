/// Lista del catálogo instalado y ficha actualizada del trabajo elegido.
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { toSearch } from "@/shared/api/toSearch";
import type { ScheduledJobDetailResponse, ScheduledJobResponse, ScheduledJobsResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useFilters } from "@/shared/hooks/useFilters";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { foldText } from "@/shared/lib/text";
import { fetchJob, jobsKey } from "@/shared/platform/jobs";
import { JobState } from "@/shared/platform/JobState";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { ClockIcon } from "@/shared/ui/icons";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import { JobDetails } from "./JobDetails";

const keys = ["estado"] as const;

export function Schedules({ data, scope, refreshing, refresh }: {
  data: ScheduledJobsResponse;
  scope: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
}) {
  const { t } = useTranslation(["platformJobs", "common"]);
  const { formatInteger } = useFormat();
  const location = useLocation();
  const origin = useListOrigin(!refreshing);
  const { selection, open, close } = useQuickDetail(JSON.stringify([scope, location.search]), refreshing);
  const { values, setFilter, clear } = useFilters(keys);
  const pagination = usePagination();
  const { search, setSearch, sort, setSort } = pagination;
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const selected = values.estado === "attention" || values.estado === "completed" ? values.estado : undefined;
  const phrase = foldText(search?.trim() ?? "");
  const filtered = data.jobs.filter(job => {
    if (selected === "attention" && !job.needsAttention) return false;
    if (selected === "completed" && job.state !== "completed") return false;
    return [job.name, job.function.name, job.purpose].some(text => foldText(text).includes(phrase));
  });

  function identity(job: ScheduledJobResponse) {
    return <CompactIdentity id={job.id} title={job.name}
      leading={<ClockIcon aria-hidden className="size-8 shrink-0 rounded-lg bg-[var(--marca-t)] p-2 text-[var(--marca-tx)]" />}
      onOpen={trigger => open(job.id, trigger, rows.indexOf(job))} />;
  }
  const result = (job: ScheduledJobResponse) => <JobState state={job.state} needsAttention={job.needsAttention} />;
  const columns: Column<ScheduledJobResponse>[] = [
    { id: "name", header: t("job"), type: "custom", mobile: "primary", sortable: true, sortValue: job => job.name,
      className: "py-0", cell: identity },
    { id: "state", header: t("state"), type: "custom", sortable: true, sortValue: job => t(`states.${job.state}`), cell: result },
    { id: "last", header: t("last"), type: "dateTime", sortable: true, value: job => job.lastExecutionAtUtc ?? job.lastRun?.startedAtUtc },
    { id: "next", header: t("next"), type: "dateTime", sortable: true, value: job => job.nextRunAtUtc },
  ];
  const rows = sortRows(filtered, columns, sort);
  const current = rows.find(job => job.id === selection?.id);
  const restricted = Boolean(phrase || selected);
  return <div className="flex flex-col gap-3">
    <FilterBar phoneTools="inline" label={t("filters")} searchLabel={t("search")} searchValue={search ?? ""}
      onSearchChange={setSearch} clearLabel={rows.length ? t("common:actions.clear") : undefined} onClear={clear}
      sort={{ columns, value: sort, onChange: setSort }} filters={[
        { key: "estado", label: t("state"), menuLabel: t("stateMenu"), value: selected ?? "all", active: !!selected,
          options: [
            { value: "all", label: t("allStates") }, { value: "attention", label: t("needsAttention") },
            { value: "completed", label: t("states.completed") },
          ],
          onChange: value => setFilter("estado", value === "all" ? undefined : value) },
      ]} />
    <Surface phoneFlush className="overflow-hidden">
      <PagedTable page={pagination} preferList={narrow} rows={rows} columns={columns} sort={sort} onSortChange={setSort}
        isFetching={refreshing} rowKey={job => job.id} emptyTitle={restricted ? t("noMatches") : t("noJobs")}
        emptyAction={restricted ? <Button variant="outline" onClick={clear}>{t("clearFilters")}</Button> : undefined}
        mobileRow={job => <CompactPhoneRow identity={identity(job)} summary={<span className="flex flex-col gap-1">
          {result(job)}
          <span>{t("last")}{" · "}<DateText value={job.lastExecutionAtUtc ?? job.lastRun?.startedAtUtc} kind="dateTime" /></span>
          <span>{t("next")}{" · "}<DateText value={job.nextRunAtUtc} kind="dateTime" /></span>
        </span>} />} />
      {rows.length > 0 && <p className="border-t border-[var(--borde)] px-4 py-3 text-sm text-[var(--t2)]">
        {t("jobCount", { count: rows.length, total: formatInteger(rows.length) })}{" · "}{t("checked")} <DateText value={data.observedAtUtc} kind="dateTime" />
      </p>}
    </Surface>
    {selection && current && <QuickDetail<ScheduledJobDetailResponse> selection={selection} onClose={close}
      title={current.name} queryKey={jobsKey(scope, "detail", current.id)}
      load={signal => fetchJob(current.id, signal)} matches={job => job.id === current.id} onMissing={refresh}
      footer={job => <>
        <Button asChild variant="outline"><Link to={toSearch({ trabajo: job.id }, true)} state={origin(job.id)}>{t("seeHistory")}</Link></Button>
        {job.work && <Button asChild variant="outline">
          <Link to={"/plataforma/trabajos/trabados" + toSearch({ funcion: job.work.key }, true)} state={origin(job.id)}>{t("seeWork")}</Link>
        </Button>}
      </>}>
      {job => <JobDetails job={job} />}
    </QuickDetail>}
  </div>;
}
