/// El diagnóstico de la copia que respondió no permite inferir qué atienden las otras.
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, Folders, RefreshCw, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/auth/usePermissions";
import type { TechnicalWorkResponse, WorkMessageResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { JobState } from "@/shared/platform/JobState";
import { fetchTechnical, jobsKey } from "@/shared/platform/jobs";
import { useJobAccess } from "@/shared/platform/useJobsOverview";
import { ListRow } from "@/shared/ui/app/ListRow";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { Section } from "@/shared/ui/Section";
import { StatusDot } from "@/shared/ui/StatusDot";
import { sortRows } from "@/shared/ui/tableSort";
import { MessageCount, OlderWork } from "../components/WorkCounts";

export function TechnicalWorkPage() {
  const { t } = useTranslation("platformJobs");
  const { allowed, scope } = useJobAccess();
  const back = { ...useListReturn("/plataforma/trabajos/trabados"), label: t("work") };
  const query = useQuery({
    queryKey: jobsKey(scope, "technical"), queryFn: ({ signal }) => fetchTechnical(signal),
    enabled: allowed, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
    meta: { silent: true, blocksView: true, refreshesScreenOnForbidden: true },
  });
  const refresh = () => { if (allowed) void query.refetch(); };
  useBreadcrumbLeaf(allowed && query.isSuccess ? t("technical.title") : undefined);
  if (!allowed) return null;
  if (query.isError) return <LoadErrorPage screen={t("technical.title")} back={back} onRetry={refresh} />;
  const data = query.data;
  if (!data || !query.isFetchedAfterMount) return <PageLoading />;
  const unattended = data.queues.filter(queue => !queue.listening && data.messages.some(row => row.queue === queue.queue));
  return <Page title={t("technical.title")} backTo={back} summary={t("stuck.window")} phoneSubtitle={t("title")}
    cover={{
      leading: <Settings aria-hidden className="size-5" />,
      actions: <Button variant="outline" onClick={refresh} disabled={query.isFetching}>
        <RefreshCw aria-hidden />{t("refresh")}
      </Button>,
    }}>
    {unattended.map(({ queue }) => <Banner key={queue} tone="danger">
      <strong className="block wrap-anywhere">{t("technical.unattended", { queue })}</strong>{t("technical.another")}
    </Banner>)}
    <ProblemMessages messages={data.messages} refreshing={query.isFetching} />
    <OlderWork older={data.older} limitReached={data.limitReached} />
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      <RespondingInstance data={data} />
      <Listeners queues={data.queues} />
    </div>
  </Page>;
}

function ProblemMessages({ messages, refreshing }: { messages: WorkMessageResponse[]; refreshing: boolean }) {
  const { t } = useTranslation("platformJobs");
  const pagination = usePagination();
  const { sort, setSort } = pagination;
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const columns: Column<WorkMessageResponse>[] = [
    { id: "contract", header: t("technical.message"), type: "custom", mobile: "primary", sortable: true,
      sortValue: row => row.contract, cell: row => <code className="wrap-anywhere">{row.contract}</code> },
    { id: "functionName", header: t("stuck.name"), type: "text", sortable: true, value: row => row.functionName },
    { id: "queue", header: t("technical.queue"), type: "text", width: "10.625rem", sortable: true, value: row => row.queue },
    { id: "state", header: t("stuck.state"), type: "custom", width: "9.375rem", sortable: true,
      sortValue: row => t(`states.${row.state}`), cell: row => <JobState state={row.state} /> },
    { id: "items", header: t("stuck.quantity"), type: "custom", width: "7.5rem", sortable: true, sortAs: "number",
      sortValue: row => row.items, cell: row => <MessageCount message={row} /> },
    { id: "since", header: t("stuck.since"), type: "dateTime", width: "10.375rem", sortable: true, value: row => row.sinceUtc },
  ];
  return <Section title={t("technical.messages")} headingIcon={<CircleAlert aria-hidden />}>
    {messages.length ? <>
      {narrow && <FilterBar phoneTools="filter" label={t("technical.messages")} screen={t("technical.title")}
        filters={[]} onClear={() => setSort("")} sort={{ columns, value: sort, onChange: setSort }} />}
      <PagedTable page={pagination} preferList={narrow} rows={sortRows(messages, columns, sort)} columns={columns}
        sort={sort} onSortChange={setSort} isFetching={refreshing} emptyTitle={t("technical.empty")}
        rowKey={row => JSON.stringify([row.contract, row.queue, row.state])}
        mobileRow={row => <ListRow title={<code>{row.contract}</code>} meta={<JobState state={row.state} />}
          lines={[row.functionName, <span key="queue">{row.queue}{" · "}<MessageCount message={row} />{" · "}{t("stuck.since")}{" "}
            <DateText value={row.sinceUtc} kind="dateTime" /></span>]} />} />
      <p className="border-t border-[var(--borde)] px-4 py-3 text-sm text-[var(--t2)]">{t("technical.logs")}</p>
    </> : <p className="p-4 text-sm text-[var(--t2)]">{t("technical.empty")}</p>}
  </Section>;
}

function RespondingInstance({ data }: { data: TechnicalWorkResponse }) {
  const { t } = useTranslation("platformJobs");
  const { canPlatform } = usePermissions();
  return <Section title={t("technical.instance")} headingIcon={<Settings aria-hidden />}
    meta={<DateText value={data.observedAtUtc} kind="dateTime" />}>
    <DetailGrid flush items={[
      { key: "version", label: t("technical.version"), value: data.version },
      { key: "started", label: t("technical.started"), value: <DateText value={data.startedAtUtc} kind="dateTime" /> },
      { key: "publishing", label: t("technical.publishing"), value: data.publisherConnected
        ? <StatusDot tone="success" label={t("technical.connected")} />
        : <StatusDot tone="danger" label={t("technical.disconnected")} /> },
      { key: "inside", label: t("technical.inside"), value: t("technical.unmeasured") },
    ]} />
    <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-[var(--borde)] px-4 py-2 text-sm text-[var(--t2)]">
      <span>{t("technical.other")}</span>
      {canPlatform("platform.audit.read") && <Button variant="link" asChild className="min-h-11">
        <a href="/ops/hangfire">{t("technical.hangfire")}</a>
      </Button>}
    </div>
  </Section>;
}

function Listeners({ queues }: Pick<TechnicalWorkResponse, "queues">) {
  const { t } = useTranslation("platformJobs");
  const { formatInteger } = useFormat();
  const active = queues.filter(queue => queue.listening).length;
  return <Section title={t("technical.queues")} headingIcon={<Folders aria-hidden />}
    meta={t("technical.count", { active: formatInteger(active), total: formatInteger(queues.length) })}>
    <ul className="divide-y divide-[var(--borde)] px-4">
      {queues.map(row => <li key={row.queue} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
        <span className="wrap-anywhere">{row.queue}</span>
        {row.listening ? <StatusDot tone="success" label={t("technical.listening")} />
          : row.enabled ? <StatusDot tone="danger" label={t("technical.silent")} />
            : <StatusDot tone="neutral" label={t("technical.off")} />}
      </li>)}
    </ul>
  </Section>;
}
