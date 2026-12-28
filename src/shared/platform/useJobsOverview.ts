/// Inicio comparte las dos lecturas de Trabajos sin bloquear sus otros grupos ante un error.
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { fetchJobs, fetchWork, jobsKey } from "./jobs";

export function useJobAccess() {
  const { data: me } = useCurrentUser();
  const { canPlatform } = usePermissions();
  const { i18n } = useTranslation();
  const allowed = me?.access === "platform" && canPlatform("platform.jobs.read");
  const scope = JSON.stringify([me?.id, me?.access, allowed, i18n.language, me?.culture, me?.timeZoneId]);
  return { allowed, scope };
}

export function useJobsOverview(blocksView = false) {
  const { allowed, scope } = useJobAccess();
  const options = {
    enabled: allowed, retry: false, refetchOnMount: "always" as const, refetchOnWindowFocus: false, refetchOnReconnect: false,
    meta: { silent: true, blocksView },
  };
  const jobs = useQuery({
    ...options, queryKey: jobsKey(scope, "jobs"), queryFn: ({ signal }) => fetchJobs(signal),
  });
  const work = useQuery({
    ...options, queryKey: jobsKey(scope, "work"), queryFn: ({ signal }) => fetchWork(signal),
  });

  async function refresh() {
    if (allowed) await Promise.all([jobs.refetch(), work.refetch()]);
  }

  return {
    allowed, scope, refresh,
    jobs: allowed && jobs.isFetchedAfterMount && !jobs.isError ? jobs.data : undefined,
    work: allowed && work.isFetchedAfterMount && !work.isError ? work.data : undefined,
    loading: allowed && (!jobs.isFetchedAfterMount || !work.isFetchedAfterMount),
    refreshing: allowed && (jobs.isFetching || work.isFetching),
    error: allowed && (jobs.isError || work.isError),
  };
}
