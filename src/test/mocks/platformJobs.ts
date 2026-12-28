/// Dobles HTTP de Plataforma para el historial por cursor y el vínculo entre horarios y funciones.
import { http, HttpResponse } from "msw";
import type {
  ScheduledJobDetailResponse, ScheduledJobRunResponse, ScheduledJobRunsCursorResponse, TechnicalWorkResponse,
} from "@/shared/api/types";
import {
  healthyJobsFixture, healthyRunsFixture, scheduledJobsFixture, scheduledRunsFixture,
  stuckWorkFixture, technicalWorkFixture, upToDateWorkFixture,
} from "./platformJobFixtures.ts";

const schedules = "/api/platform/scheduled-jobs";
const backlog = "/api/platform/stuck-work";

function problem(status: number, code: string) {
  return HttpResponse.json({ status, code, traceId: "platform-jobs-test" },
    { status, headers: { "Content-Type": "application/problem+json" } });
}

function missing() {
  return problem(404, "Platform.ScheduledJob.NotFound");
}

function history(query: URLSearchParams, runs: ScheduledJobRunResponse[]) {
  const jobId = query.get("jobId");
  const number = query.get("number");
  const attention = query.get("attention");
  const cursor = query.get("cursor");
  if (jobId && !scheduledJobsFixture.jobs.some(job => job.id === jobId)) return missing();
  if ((number !== null && !/^[1-9]\d*$/.test(number)) || (attention !== null && !["true", "false"].includes(attention))) {
    return problem(400, "Validation.Failed");
  }

  const rows = runs.filter(run => {
    const alert = run.outcome === "failed" || run.outcome === "partial" || run.reason === "keyRingMismatch";
    return (!jobId || run.jobId === jobId) && (!number || String(run.number) === number)
      && (attention === null || attention === String(alert));
  });
  const start = cursor === null ? 0 : rows.findIndex(row => "run-" + row.number === cursor) + 1;
  if (cursor !== null && !start) return problem(400, "Validation.Failed");
  const items = rows.slice(start, start + 10);
  const hasMore = start + items.length < rows.length;
  const page: ScheduledJobRunsCursorResponse = { items, hasMore, nextCursor: hasMore ? "run-" + items.at(-1)?.number : null };
  return HttpResponse.json(page);
}

export function platformJobsHandlers({ upToDate = false } = {}) {
  const jobs = upToDate ? healthyJobsFixture : scheduledJobsFixture;
  const runs = upToDate ? healthyRunsFixture : scheduledRunsFixture;
  const work = upToDate ? upToDateWorkFixture : stuckWorkFixture;
  const technical: TechnicalWorkResponse = upToDate
    ? { ...technicalWorkFixture, older: 0, messages: [], queues: technicalWorkFixture.queues.map(q => ({ ...q, listening: q.enabled })) }
    : technicalWorkFixture;
  return [
    http.get(schedules, () => HttpResponse.json(jobs)),
    http.get(schedules + "/runs", ({ request }) => history(new URL(request.url).searchParams, runs)),
    http.get(schedules + "/:id", ({ params }) => {
      const job = jobs.jobs.find(row => row.id === params.id);
      if (!job) return missing();
      const detail: ScheduledJobDetailResponse = {
        ...job, work: work.functions.find(row => row.key === job.function.key) ?? null,
      };
      return HttpResponse.json(detail);
    }),
    http.get(backlog, () => HttpResponse.json(work)),
    http.get(backlog + "/technical", () => HttpResponse.json(technical)),
  ];
}
