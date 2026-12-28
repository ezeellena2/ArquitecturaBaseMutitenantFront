/// El servidor explica cada resultado y la próxima ejecución fija la hora en la zona del operador.
import { useTranslation } from "react-i18next";
import type { JobExecutionResponse, ScheduledJobDetailResponse } from "@/shared/api/types";
import { useAssistantContext } from "@/shared/assistant-context";
import { useFormat } from "@/shared/format/useFormat";
import { JobState } from "@/shared/platform/JobState";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { useCountLabel } from "./useCountLabel";

export function RunOutcome({ run }: { run: JobExecutionResponse }) {
  const { t } = useTranslation("platformJobs");
  const label = useCountLabel();
  // La explicación ya incluye los motivos, las cantidades y sus topes. La versión anterior los enviaba por separado.
  if (run.resultText) return <div>{run.resultText}</div>;
  const { reason, reasonText, affected, failedScopes, unit } = run;
  const handOver = reason === "handOverFailed" || reason === "processingDisabled" || reason === "keyRingMismatch";
  const total = affected == null ? null : label(affected, run.limitReached).n;
  return <div className="flex flex-col gap-1">
    {reasonText && <span>{reasonText}</span>}
    {total != null && <span>
      {handOver ? t("handedOver") : t("processed")}{" · "}<span>{total}{unit ? " " + unit : null}</span>
    </span>}
    {failedScopes != null && <span>{t(handOver ? "handOverFailures" : "scopeFailures", {
      count: failedScopes, total: label(failedScopes, run.failedScopesLimitReached).n,
    })}</span>}
    {run.hasPendingWork && <span>{t("pending")}</span>}
    {!reasonText && total == null && failedScopes == null && !run.hasPendingWork && <JobState state={run.outcome} />}
  </div>;
}

function Frequency({ job }: { job: ScheduledJobDetailResponse }) {
  const { t } = useTranslation("platformJobs");
  const { formatInteger, formatTime } = useFormat();
  const { kind, intervalMinutes } = job.schedule;
  if (kind === "interval" && intervalMinutes != null) {
    return t("interval", { count: intervalMinutes, total: formatInteger(intervalMinutes) });
  }
  if (kind === "hourly") return t("hourly");
  if (kind === "daily" && job.nextRunAtUtc) return t("daily", { time: formatTime(job.nextRunAtUtc) });
  return null;
}

export function JobDetails({ job }: { job: ScheduledJobDetailResponse }) {
  useAssistantContext({ screen: "platform.jobs.detail", record: { type: "job", id: job.id } });
  const { t } = useTranslation("platformJobs");
  const { formatInteger } = useFormat();
  const { lastRun, work, failuresLast30Days: failures, partialLast30Days: partial = 0 } = job;
  const lastExecution = job.lastExecutionAtUtc ?? lastRun?.startedAtUtc;
  const delayed = job.state === "late";
  const execution = lastRun ? <>
    <RunOutcome run={lastRun} />
    <span className="block text-[var(--t2)]">{t("run", { number: formatInteger(lastRun.number) })}</span>
  </> : t("noRecord");
  return <DetailGrid items={[
    { key: "result", label: t("state"), value: <>
      <JobState state={job.state} needsAttention={job.needsAttention} />
      {!delayed && lastExecution && <>{" · "}<DateText kind="dateTime" value={lastExecution} /></>}
    </> },
    { key: "happened", label: t("happened"), value: delayed ? job.reasonText ?? t("notStarted") : execution },
    ...(delayed && (lastExecution || lastRun) ? [{ key: "previous", label: t("previous"), value: <>
      {lastExecution && <DateText className="block" kind="dateTime" value={lastExecution} />}
      {execution}
    </> }] : []),
    ...(job.needsAttention ? [
      { key: "meanwhile", label: t("meanwhile"), value: job.meanwhile },
      { key: "nextStep", label: t("nextStep"), value: job.nextStep },
    ] : []),
    { key: "next", label: t("next"), value: <>
      <DateText kind="dateTime" value={job.nextRunAtUtc} />
      <span className="block text-[var(--t2)]"><Frequency job={job} /></span>
    </> },
    ...(job.needsAttention || failures > 0 || partial > 0 ? [{ key: "complete", label: t("completedAt"), value: <>
      <DateText kind="dateTime" value={job.lastCompletedAtUtc} />
      {failures > 0 && <span className="block">{t("failures", { count: failures, total: formatInteger(failures) })}</span>}
      {partial > 0 && <span className="block">{t("partial", { count: partial, total: formatInteger(partial) })}</span>}
    </> }] : []),
    { key: "purpose", label: t("purpose"), value: job.purpose },
    { key: "function", label: t("function"), value: <>{job.function.name}{work && <>{" · "}<JobState state={work.state} /></>}</> },
    ...(job.notEditableReason ? [{ key: "change", label: t("editable"), value: job.notEditableReason }] : []),
  ]} />;
}
