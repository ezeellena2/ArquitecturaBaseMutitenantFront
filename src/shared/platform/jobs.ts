/// Lecturas de Horarios, sus ejecuciones y el trabajo pendiente de Plataforma.
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type {
  ScheduledJobDetailResponse, ScheduledJobRunsCursorResponse, ScheduledJobsResponse, StuckWorkResponse, TechnicalWorkResponse,
} from "@/shared/api/types";

const schedules = "/api/platform/scheduled-jobs";
const work = "/api/platform/stuck-work";

export const jobsKey = (scope: string, ...parts: unknown[]) => ["platform-jobs", scope, ...parts] as const;

export function fetchJobs(signal: AbortSignal) {
  return api.get<ScheduledJobsResponse>(schedules, { signal });
}

export function fetchJob(id: string, signal: AbortSignal) {
  return api.get<ScheduledJobDetailResponse>(schedules + "/" + encodeURIComponent(id), { signal });
}

interface RunFilters {
  jobId?: string;
  number?: number;
  attention?: boolean;
}

export function fetchRuns(filters: RunFilters, cursor: string | null, signal: AbortSignal) {
  return api.get<ScheduledJobRunsCursorResponse>(schedules + "/runs" + toSearch({ ...filters, cursor }, true), { signal });
}

export function fetchWork(signal: AbortSignal) {
  return api.get<StuckWorkResponse>(work, { signal });
}

export function fetchTechnical(signal: AbortSignal) {
  return api.get<TechnicalWorkResponse>(work + "/technical", { signal });
}
