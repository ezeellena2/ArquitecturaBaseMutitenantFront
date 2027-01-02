/// Historial por cursor con relectura de la ejecución por su número y el trabajo de origen.
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isNotFoundError } from "@/shared/api/errorMessage";
import type { ScheduledJobRunResponse } from "@/shared/api/types";
import { useAssistantContext } from "@/shared/assistant-context";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf, useBreadcrumbTrail } from "@/shared/hooks/useBreadcrumbLeaf";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { fetchJob, fetchRuns, jobsKey } from "@/shared/platform/jobs";
import { JobState } from "@/shared/platform/JobState";
import { useJobAccess } from "@/shared/platform/useJobsOverview";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { CursorTable } from "@/shared/ui/CursorTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyState } from "@/shared/ui/EmptyState";
import { DateText } from "@/shared/ui/format/DateText";
import { ClockIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RunOutcome } from "./JobDetails";

const meta = { silent: true, blocksView: true };

export function JobHistory({ id }: { id: string }) {
  const { t } = useTranslation(["platformJobs", "common"]);
  const { scope, allowed } = useJobAccess();
  const backTo = { ...useListReturn("/plataforma/trabajos"), label: t("schedules") };
  // Evita confundir un segmento de navegación o la ruta del historial con un identificador.
  const valid = id !== "." && id !== ".." && id !== "runs";
  const detail = useQuery({
    queryKey: jobsKey(scope, "detail", id), queryFn: ({ signal }) => fetchJob(id, signal),
    enabled: allowed && valid, meta, retry: false, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  // La dirección por sí sola no confirma que esta clave exista ni que siga instalada.
  const confirmed = allowed && valid && detail.isSuccess && detail.isFetchedAfterMount && detail.data.id === id;
  // El historial cambia la consulta, no la ruta. La navegación automática se queda en Trabajos.
  useBreadcrumbTrail(confirmed ? [
    { label: t("common:navigation.administration") },
    { label: t("title"), to: backTo.to },
  ] : undefined);
  useBreadcrumbLeaf(confirmed ? detail.data.name : undefined);
  useAssistantContext(confirmed
    ? { screen: "platform.jobs.detail", record: { type: "job", id } }
    : { screen: "platform.jobs", record: null });
  if (!allowed) return null;
  if (!valid || isNotFoundError(detail.error) || (detail.data && detail.data.id !== id)) {
    return <Page title={t("title")} backTo={backTo}><EmptyState title={t("missing")} /></Page>;
  }
  if (detail.error) return <LoadErrorPage screen={t("title")} back={backTo} onRetry={() => { void detail.refetch(); }} />;
  if (!detail.data || !detail.isFetchedAfterMount) return <PageLoading />;
  return <Page title={detail.data.name} backTo={backTo} summary={detail.data.purpose}
    cover={{ leading: <ClockIcon className="size-5" /> }} phoneBody="flush">
    <h2 className="font-semibold">{t("history")}</h2>
    <Runs id={id} scope={scope} />
  </Page>;
}

function Runs({ id, scope }: { id: string; scope: string }) {
  const { t } = useTranslation("platformJobs");
  const { formatInteger } = useFormat();
  const { phone } = useAppChrome();
  const history = useCursorList(jobsKey(scope, "history", id), (cursor, signal) => fetchRuns({ jobId: id }, cursor, signal),
    { meta, retainPreviousData: false, explicitRefresh: true });
  const { selection, open, close } = useQuickDetail(JSON.stringify([scope, id]), history.isFetching);
  const number = (run: ScheduledJobRunResponse) => t("run", { number: formatInteger(run.number) });
  const identity = (run: ScheduledJobRunResponse) => <CompactIdentity id={String(run.number)} title={number(run)}
    leading={<ClockIcon aria-hidden className="size-5 text-[var(--marca-tx)]" />}
    onOpen={trigger => open(String(run.number), trigger, (phone ? history.items : history.cursorPage.items).indexOf(run))} />;
  const current = history.items.find(run => String(run.number) === selection?.id);
  return <>
    <CursorTable<ScheduledJobRunResponse> list={history} rowKey={run => String(run.number)} emptyTitle={t("noRuns")}
      columns={[
        { id: "run", header: t("execution"), type: "custom", mobile: "primary", className: "py-0", cell: identity },
        { id: "state", header: t("state"), type: "custom", cell: run => <JobState state={run.outcome} /> },
        { id: "time", header: t("started"), type: "dateTime", value: run => run.startedAtUtc },
      ]}
      mobileRow={run => <CompactPhoneRow identity={identity(run)} summary={<span className="flex flex-col">
        <JobState state={run.outcome} /><DateText kind="dateTime" value={run.startedAtUtc} />
      </span>} />} />
    {selection && current && <QuickDetail<ScheduledJobRunResponse> selection={selection} onClose={close}
      title={number(current)} queryKey={jobsKey(scope, "run", id, current.number)}
      load={async signal => (await fetchRuns({ jobId: id, number: current.number }, null, signal)).items[0]}
      matches={run => run.jobId === id && run.number === current.number} onMissing={() => history.refetch()}>
      {run => <DetailGrid items={[
        { key: "start", label: t("started"), value: <DateText kind="dateTime" value={run.startedAtUtc} /> },
        { key: "end", label: t("finished"), value: <DateText kind="dateTime" value={run.finishedAtUtc} /> },
        { key: "origin", label: t("origin"), value: t(`origins.${run.origin}`) },
        { key: "state", label: t("state"), value: <JobState state={run.outcome} /> },
        { key: "reason", label: t("happened"), value: <RunOutcome run={run} /> },
      ]} />}
    </QuickDetail>}
  </>;
}
