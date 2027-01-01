/** S6 · la bandeja central separa fallas de pedidos. Solo la apertura explícita consulta el diagnóstico. */
import { useQuery } from "@tanstack/react-query";
import { CircleHelp } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { sessionSignal } from "@/auth/sessionScope";
import { ApiError } from "@/shared/api/ApiError";
import { defaultPageSize } from "@/shared/api/pageSizes";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useListOrigin, useListReturn } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Page } from "@/shared/ui/Page";
import { Section } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import { platformHelpdeskQueryRoot } from "../api/helpdesk";
import { fetchPlatformIncident, fetchPlatformIncidents } from "../api/platformIncidents";
import type { PlatformHelpdeskIncidentDetailResponse } from "../api/types";
import { platformHelpdeskPath, platformRequestPath } from "../paths";
import { RequestStatus } from "./RequestLabels";
import { DetailPanel, type PanelNavigation } from "./RequestPanel";

type Incident = PlatformHelpdeskIncidentDetailResponse["incident"];
const queryRoot = [...platformHelpdeskQueryRoot, "incidents"] as const;
export const incidentSearch = "?view=incidents";

function useIncidentLabels() {
  const { t } = useTranslation("platformHelpdesk");
  const format = useFormat();
  return {
    source: (row: Incident) => row.organizationId ? row.organizationName || t("organization") : t("incidents.platform"),
    count: (row: Incident) => t("incidents.count", countOf(format, row.occurrences)),
  };
}

function Diagnosis({ id, operator, ...navigation }: PanelNavigation & { id: string; operator: string }) {
  const { t } = useTranslation(["platformHelpdesk", "common", "helpdeskRequests"]);
  const { phone } = useAppChrome();
  const { source, count } = useIncidentLabels();
  const query = useQuery({
    queryKey: [...queryRoot, operator, "detail", id],
    queryFn: ({ signal }) => fetchPlatformIncident(id, AbortSignal.any([signal, sessionSignal()])),
    gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
    meta: { silent: true, refreshesScreenOnForbidden: true, deferLiveRefresh: true },
  });
  const wait = useRetryAfterOf(query.error);
  const denied = query.error instanceof ApiError && [401, 403, 404].includes(query.error.status);
  const data = query.isSuccess && query.isFetchedAfterMount ? query.data : undefined;
  const label = data && !phone ? t("incidents.detail", { reference: data.incident.reference }) : t("incidents.title");
  return <DetailPanel {...navigation} label={label}>
    <div className="flex min-w-0 flex-col gap-4 max-md:p-3">
      {data ? <>
        <Section title={t("incidents.failure")}>
          <DetailGrid layout="summary" className="[&>div]:px-3" items={[
            ...(phone ? [{ key: "reference", label: t("helpdeskRequests:systemFailure.reference"),
              value: data.incident.reference, valueClassName: "break-all" }] : []),
            { key: "source", label: t("incidents.source"), value: source(data.incident) },
            { key: "date", label: t("incidents.date"), value: <DateText kind="dateTime" value={data.incident.occurredAtUtc} /> },
            { key: "status", label: t("status"), value: <RequestStatus status={data.incident.status} /> },
            { key: "count", label: t("incidents.times"), value: count(data.incident) },
          ]} />
        </Section>
        <Section title={t("incidents.diagnosis")}>
          <DetailGrid layout="summary" className="[&>div]:px-3" items={[
            { key: "category", label: t("incidents.category"), value: data.diagnosis.category },
            { key: "event", label: t("incidents.event"), value: String(data.diagnosis.eventId) },
            { key: "error", label: t("incidents.type"), value: data.diagnosis.exceptionType || t("incidents.unknown") },
          ]} />
        </Section>
      </> : query.isError ? <FormError message={denied ? t("incidents.missing") : <>
        {t("incidents.failed")}
        <Button type="button" variant="link" disabled={wait.isRunning || query.isFetching} onClick={() => void query.refetch()}>
          {wait.label || t("common:actions.retry")}
        </Button>
      </>} /> : <FormSkeleton />}
    </div>
  </DetailPanel>;
}

export function PlatformIncidents({ operator, selector }: { operator: string; selector: ReactNode }) {
  const { t } = useTranslation(["platformHelpdesk", "helpdeskRequests"]);
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { source, count } = useIncidentLabels();
  const { id } = useParams();
  const navigate = useNavigate();
  const result = useCursorList([...queryRoot, operator, "list"], (after, signal) =>
    fetchPlatformIncidents({ after: after ?? undefined, limit: defaultPageSize }, AbortSignal.any([signal, sessionSignal()])),
  { retainPreviousData: false, staleTime: 0, meta: { silent: true, blocksView: true, refreshesScreenOnForbidden: true } });
  const loaded = result.isSuccess && result.isFetchedAfterMount;
  const rows = loaded ? [...new Map(result.items.map(row => [row.id, row])).values()] : [];
  const origin = useListOrigin(!id && loaded && !result.isFetching);
  const back = useListReturn(platformHelpdeskPath);
  const backTo = { ...back, to: platformHelpdeskPath + incidentSearch, label: t("incidents.title") };
  const denied = result.error instanceof ApiError && [401, 403].includes(result.error.status);
  const panel = id && !denied && <Diagnosis key={id} id={id} operator={operator} backTo={backTo}
    onClose={() => void navigate(backTo.to, { state: back.state, replace: true, preventScrollReset: true })} />;
  if (phone && panel) return panel;

  const identity = (row: Incident) => <CompactIdentity leading={null} id={row.id} label={row.reference + " · " + source(row)}
    title={<span className="break-all text-[var(--marca-tx)]">{row.reference}</span>} onOpen={() => void navigate(platformRequestPath(row.id) + incidentSearch,
      { state: origin(row.id), replace: !!id, preventScrollReset: true })} />;
  const columns: Column<Incident>[] = [
    { id: "reference", header: t("helpdeskRequests:systemFailure.reference"), type: "custom", className: "w-[32%]", mobile: "primary", cell: identity },
    { id: "source", header: t("incidents.source"), type: "text", value: source },
    { id: "status", header: t("status"), type: "custom", cell: row => <RequestStatus status={row.status} /> },
    { id: "date", header: t("incidents.date"), type: "dateTime", value: row => row.occurredAtUtc },
    { id: "count", header: t("incidents.times"), type: "text", value: count },
  ];
  return <>
    <Page title={t("title")} summary={t("incidents.summary")} cover={{ leading: <CircleHelp className="size-5" /> }} phoneBody="flush">
      <div className="flex flex-col gap-3 md:gap-3.5">
        {selector}
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable columns={columns} rows={rows} rowKey={row => row.id} openRowKey={id ?? null}
            preferList={narrow} mobileRow={row => <CompactPhoneRow identity={<div className="min-w-0 flex-1 py-1">
              <div className="flex items-center gap-2">{identity(row)}<RequestStatus status={row.status} /></div>
              <div className="flex flex-wrap justify-between gap-x-2 text-xs wrap-anywhere">
                {source(row)} <DateText kind="dateTime" value={row.occurredAtUtc} />
              </div>
              <span className="text-xs text-[var(--t2)]">{count(row)}</span>
            </div>} />}
            isLoading={result.isPending} isFetching={result.isFetching} failure={result.error}
            error={result.isError ? t("incidents.failed") : undefined} onRetry={() => void result.refetch()}
            emptyTitle={t("incidents.empty")} />
          {loaded && <LoadMore label={t("helpdeskRequests:more")} hasMore={result.hasNextPage} isLoading={result.isFetching}
            onLoadMore={() => void result.fetchNextPage({ cancelRefetch: false })} />}
        </Surface>
      </div>
    </Page>
    {panel}
  </>;
}
