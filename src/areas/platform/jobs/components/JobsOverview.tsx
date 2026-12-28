/// Las dos vistas comparten el total de alertas, el selector y la actualización a pedido.
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { ScheduledJobsResponse, StuckWorkResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { ClockIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { useJobsOverview } from "@/shared/platform/useJobsOverview";

interface Overview {
  jobs: ScheduledJobsResponse;
  work: StuckWorkResponse;
  scope: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

export function JobsOverview({ view, children }: {
  view: "schedules" | "work";
  children: (data: Overview) => ReactNode;
}) {
  const { t } = useTranslation("platformJobs");
  const { formatInteger } = useFormat();
  const navigate = useNavigate();
  const { allowed, scope, jobs, work, error, refreshing, refresh } = useJobsOverview(true);
  if (!allowed) return null;
  if (error) return <LoadErrorPage screen={t("title")} onRetry={refresh} />;
  if (!jobs || !work) return <PageLoading />;

  function subjects(jobCount: number, functionCount: number) {
    const jobsLabel = t("jobCount", { count: jobCount, total: formatInteger(jobCount) });
    const workLabel = t("functionCount", { count: functionCount, total: formatInteger(functionCount) });
    return jobCount && functionCount
      ? t("bothCounts", { jobs: jobsLabel, work: workLabel }) : jobCount ? jobsLabel : workLabel;
  }
  const count = jobs.attention + work.attention;
  const unknownJobs = jobs.jobs.filter(job => job.state === "noData").length;
  const unknownFunctions = work.functions.filter(row => row.state === "noData").length;
  const summary = count ? t("attention", { count, subjects: subjects(jobs.attention, work.attention) })
    : unknownJobs || unknownFunctions ? t("notMeasured", { subjects: subjects(unknownJobs, unknownFunctions) })
    : t("nothingUrgent");
  return <Page title={t("title")} summary={summary} phoneBody="flush"
    cover={{
      leading: <ClockIcon className="size-5" />,
      actions: <Button variant="outline" onClick={refresh} disabled={refreshing}><RefreshCw aria-hidden />{t("refresh")}</Button>,
    }}>
    <SegmentedControl aria-label={t("view")} options={[
      { key: "schedules", label: t("schedules"), pressed: view === "schedules",
        onSelect: () => { if (view !== "schedules") void navigate("/plataforma/trabajos"); } },
      { key: "work", label: t("work"), pressed: view === "work",
        onSelect: () => { if (view !== "work") void navigate("/plataforma/trabajos/trabados"); } },
    ]} />
    {children({ scope, jobs, work, refreshing, refresh })}
  </Page>;
}
