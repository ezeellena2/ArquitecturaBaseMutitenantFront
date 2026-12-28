import { useEffect, useId } from "react";
import { ArrowRight, Building2, Clock, Inbox, KeyRound } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { useJobsOverview } from "@/shared/platform/useJobsOverview";
import { JobState } from "@/shared/platform/JobState";
import type { PlatformModuleRequestResponse, PlatformRecoveryResponse, PlatformTenantResponse, WorkState } from "@/shared/api/types";
import { validationConstraints } from "@/shared/api/generated/validation";
import { moduleRequestTones, recoveryStatusTones, tenantStatusTones } from "@/shared/format/statusTones";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { DateText } from "@/shared/ui/format/DateText";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Surface } from "@/shared/ui/Surface";
import { LoginMethodText } from "@/shared/ui/format/LoginMethodText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { ForbiddenState } from "@/shared/ui/ForbiddenPage";
import { platformPendingQueryKey } from "@/shared/api/queryKeys";
import { fetchPendingModules, fetchPendingOrganizations, fetchPendingRecoveries } from "../api/pending";

type DetailRow = { kind: "organization"; data: PlatformTenantResponse } | { kind: "recovery"; data: PlatformRecoveryResponse }
  | { kind: "module"; data: PlatformModuleRequestResponse };

const since = (row: PendingRow) => row.kind === "module" ? row.data.requestedAtUtc : row.data.createdAtUtc;

type WorkAlert = { kind: "jobs"; data: { id: string; name: string; state: WorkState; createdAtUtc: string | null; to: string; total: number } };
type PendingRow = DetailRow | WorkAlert;

/** Compara solo las cabeceras. El servidor decide la prioridad y el orden de ambas listas. */
function firstAlert({ work, jobs }: ReturnType<typeof useJobsOverview>): WorkAlert | undefined {
  if (!jobs || !work) return;
  const total = jobs.attention + work.attention;
  if (!total) return;
  if (work.firstPriority != null && (jobs.firstPriority == null || work.firstPriority <= jobs.firstPriority)) {
    const item = work.functions[0];
    if (item) return { kind: "jobs", data: { id: item.key, name: item.name, state: item.state, createdAtUtc: item.sinceUtc ?? null, total, to: "/plataforma/trabajos/trabados" } };
  }
  const item = jobs.jobs[0];
  if (item && jobs.firstPriority != null) return { kind: "jobs", data: { id: item.id, name: item.name, state: item.state, createdAtUtc: item.lastExecutionAtUtc ?? item.lastRun?.startedAtUtc ?? null, total, to: "/plataforma/trabajos" } };
}

/** Bloque del núcleo de Plataforma: el módulo recibe únicamente su contenido. */
export function PlatformToResolve() {
  const { t } = useTranslation(["home", "platformJobs", "platformTenants", "platformRecoveries", "common", "modules"]);
  const { data: me } = useCurrentUser();
  const narrow = useMediaQuery("(max-width: 1023px)", { ignorePrint: true });
  const { canPlatform } = usePermissions();
  const canOrganizations = me?.access === "platform" && canPlatform("platform.tenants.read");
  const canRecoveries = me?.access === "platform" && canPlatform("platform.recoveries.manage");
  const canModules = me?.access === "platform" && canPlatform("platform.modules.manage");
  const overview = useJobsOverview();
  const alert = firstAlert(overview);
  const titleId = useId();
  const client = useQueryClient();
  const organizations = useQuery({ queryKey: platformPendingQueryKey(me?.id, "organizations"), enabled: canOrganizations, staleTime: 0,
    queryFn: ({ signal }) => fetchPendingOrganizations(signal), meta: { silent: true } });
  const recoveries = useQuery({ queryKey: platformPendingQueryKey(me?.id, "recoveries"), enabled: canRecoveries, staleTime: 0,
    queryFn: ({ signal }) => fetchPendingRecoveries(signal), meta: { silent: true } });
  const modules = useQuery({ queryKey: platformPendingQueryKey(me?.id, "modules"), enabled: canModules, staleTime: 0,
    queryFn: ({ signal }) => fetchPendingModules(signal), meta: { silent: true } });
  // El hook aísla la sesión. Solo las filas autorizadas sostienen el detalle, sin depender del permiso del otro grupo.
  const { selection, open, close } = useQuickDetail("platform-home", organizations.isFetching || recoveries.isFetching || modules.isFetching);
  const detailRows: DetailRow[] = [
    ...(canOrganizations && !organizations.isError ? organizations.data?.items.map((data): DetailRow => ({ kind: "organization", data })) ?? [] : []),
    ...(canRecoveries && !recoveries.isError ? recoveries.data?.items.map((data): DetailRow => ({ kind: "recovery", data })) ?? [] : []),
    ...(canModules && !modules.isError ? modules.data?.items.map((data): DetailRow => ({ kind: "module", data })) ?? [] : []),
  ];
  const rows: PendingRow[] = alert ? [alert, ...detailRows] : detailRows;
  const selected = detailRows.find((row) => rowKey(row) === selection?.id);
  const sourceKey = platformPendingQueryKey(me?.id, selected?.kind === "organization" ? "organizations" : selected?.kind === "module" ? "modules" : "recoveries");
  useEffect(() => {
    if (selection && !selected) close();
  }, [selection, selected, close]);
  if (!canOrganizations && !canRecoveries && !canModules && !overview.allowed) return null;

  const title = (row: DetailRow) => row.kind === "organization" ? row.data.name :
    row.kind === "module" ? [row.data.organizationName, row.data.organizationSlug, row.data.moduleName].join(" · ") :
    <LoginMethodText type={row.data.previousMethodType} value={row.data.previousMethod} />;
  const state = (row: PendingRow) => row.kind === "jobs" ? <JobState state={row.data.state} needsAttention /> : row.kind === "organization"
    ? <StatusBadge tones={tenantStatusTones} value={row.data.status} />
    : row.kind === "module" ? <StatusBadge tones={moduleRequestTones} value={row.data.state} />
    : <StatusBadge tones={recoveryStatusTones} value={row.data.status} />;
  const identity = (row: PendingRow) => {
    if (row.kind === "jobs") return <Link to={row.data.to} className="flex min-h-11 items-center gap-2 font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)]"><Clock aria-hidden="true" className="size-4" /></span>
      <span>{row.data.name}{row.data.total > 1 && <span className="block text-sm font-normal text-[var(--t3)]">
        <Trans i18nKey="platformJobs:home.moreJobs" count={row.data.total - 1} components={{ amount: <NumberText value={row.data.total - 1} /> }} />
      </span>}</span>
    </Link>;
    const Icon = row.kind === "organization" ? Building2 : row.kind === "module" ? Inbox : KeyRound;
    return <CompactIdentity id={rowKey(row)} title={title(row)}
      leading={<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Icon aria-hidden="true" className="size-4" /></span>}
      onOpen={(trigger) => open(rowKey(row), trigger, rows.indexOf(row))} />;
  };
  const action = (row: PendingRow) => <Link className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]"
    to={destination(row)}>{t("platformRecoveries:actions.review")}</Link>;
  const columns: Column<PendingRow>[] = [
    { id: "title", header: t("home:toResolve.pending"), type: "custom", mobile: "primary", className: "w-[40%]", cell: identity },
    { id: "state", header: t("home:toResolve.state"), type: "custom", cell: state },
    { id: "since", header: t("home:toResolve.since"), type: "date", className: "w-32", value: since },
    { id: "action", header: t("home:toResolve.action"), type: "actions", className: "w-24!", cell: action },
  ];
  const error = (canOrganizations ? organizations.error : null) ?? (canRecoveries ? recoveries.error : null) ?? (canModules ? modules.error : null);
  const loading = overview.loading || canOrganizations && organizations.isLoading || canRecoveries && recoveries.isLoading || canModules && modules.isLoading;
  const groups = [
    ...(alert ? [{ key: "jobs", title: t("common:navigation.jobs"), area: t("common:navigation.administration"), total: alert.data.total, rows: [alert], to: alert.data.to }] : []),
    ...(canOrganizations && !organizations.isError && organizations.data ? [{ key: "organizations", title: t("home:toResolve.organizationsGroup"), area: t("platformTenants:title"),
      total: organizations.data.totalCount, rows: rows.filter((row) => row.kind === "organization"), to: "/plataforma/organizaciones?status=PendingApproval" }] : []),
    ...(canRecoveries && !recoveries.isError && recoveries.data ? [{ key: "recoveries", title: t("home:toResolve.recoveriesGroup"), area: t("platformRecoveries:title"),
      total: recoveries.data.totalCount, rows: rows.filter((row) => row.kind === "recovery"), to: "/plataforma/recuperaciones?status=Pending" }] : []),
    ...(canModules && !modules.isError && modules.data ? [{ key: "modules", title: t("modules:inbox.pendingGroup"), area: t("common:navigation.modules"),
      total: modules.data.totalCount, rows: rows.filter((row) => row.kind === "module"), to: "/plataforma/modulos/pedidos?status=Pending" }] : []),
  ].filter((group) => group.total > 0);
  // Va suelta en la columna del Asistente, que se desplaza: con `overflow-hidden` se achicaría y taparía sus filas.
  return <><Surface className="shrink-0 overflow-hidden"><section aria-labelledby={titleId}>
    <div className="flex items-center gap-2 px-4 py-3"><h2 id={titleId} className="text-[0.9375rem] font-semibold text-[var(--t1)]">{t("home:toResolve.title")}</h2>
      {!loading && !error && !overview.error ? <span className="text-[0.8125rem] font-semibold text-[var(--t3)]"><NumberText value={groups.reduce((sum, group) => sum + group.total, 0)} /></span> : null}</div>
    {overview.error && <div className="flex flex-wrap items-center gap-2 border-t border-[var(--borde)] p-3">
      <strong className="text-sm">{t("common:navigation.jobs")}</strong>
      <span role="alert" className="text-sm">{t("platformJobs:home.jobsError")}</span>
      <Button variant="outline" disabled={overview.refreshing} onClick={() => void overview.refresh()}>{t("common:actions.retry")}</Button>
    </div>}
    {([["organizations", canOrganizations, organizations, t("home:toResolve.organizationsGroup")],
      ["recoveries", canRecoveries, recoveries, t("home:toResolve.recoveriesGroup")],
      ["modules", canModules, modules, t("modules:inbox.pendingGroup")]] as const).map(([key, allowed, source, label]) =>
      allowed && source.error ? <div key={key} className="flex flex-wrap items-center gap-2 border-t border-[var(--borde)] p-3">
        <strong className="text-sm">{label}</strong>
        {isPermissionLossError(source.error) ? <ForbiddenState /> : <FormError message={apiErrorMessage(source.error, t)} />}
        <Button variant="outline" disabled={source.isFetching} onClick={() => void source.refetch()}>{t("common:actions.retry")}</Button>
      </div> : null)}
    {(rows.length > 0 || (!error && !overview.error)) && <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={rowKey} isLoading={loading && !rows.length}
      rowGroups={groups.map((group) => ({ key: group.key, rows: group.rows,
        header: <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.84375rem]"><strong className="font-semibold text-[var(--t1)]">{group.title}</strong>{!narrow && <span className="text-[var(--t3)]">{group.area}</span>}<span className="font-semibold text-[var(--t3)]"><NumberText value={group.total} /></span></div>,
        footer: group.key !== "jobs" && group.total > validationConstraints.PendingGroup.items.maxItems ? <Link to={group.to} className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-[var(--marca-tx)] hover:underline">{t("home:toResolve.viewAll")}<ArrowRight aria-hidden="true" className="size-3.5" /></Link> : undefined,
      }))}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)}
        summary={<span className="flex flex-wrap items-center gap-1">{state(row)}<DateText value={since(row)} /></span>} trailing={action(row)} />}
      emptyTitle={t("home:toResolve.empty")} />}
  </section></Surface>
  {selection && selected && <QuickDetail<DetailRow> selection={selection} onClose={close}
    title={t("home:toResolve.pending")} queryKey={sourceKey}
    onForbidden={() => client.resetQueries({ queryKey: sourceKey, exact: true })}
    load={(signal) => readPending(selected, signal)}
    matches={(row) => rowKey(row) === selection.id}
    onMissing={() => selected.kind === "organization" ? organizations.refetch() : selected.kind === "module" ? modules.refetch() : recoveries.refetch()}
    footer={(row) => <Button asChild variant="outline"><Link to={destination(row)}>{t("platformRecoveries:actions.review")}</Link></Button>}>
    {(row) => <DetailGrid layout="summary" items={[
      { key: "pending", label: t("home:toResolve.pending"), value: title(row) },
      { key: "area", label: t("home:toResolve.area"), value: row.kind === "organization" ? t("platformTenants:title") : row.kind === "module" ? t("common:navigation.modules") : t("platformRecoveries:title") },
      { key: "state", label: t("home:toResolve.state"), value: state(row) },
      { key: "since", label: t("home:toResolve.since"), value: <DateText value={since(row)} /> },
    ]} />}
  </QuickDetail>}
  </>;
}

function rowKey(row: PendingRow) {
  return row.kind + ":" + row.data.id;
}

function destination(row: PendingRow) {
  if (row.kind === "module") return "/plataforma/modulos/pedidos?status=Pending&key=" + encodeURIComponent(row.data.key);
  if (row.kind === "jobs") return row.data.to;
  return row.kind === "organization" ? "/plataforma/organizaciones/" + encodeURIComponent(row.data.id)
    : "/plataforma/recuperaciones?status=Pending";
}

async function readPending(row: DetailRow, signal: AbortSignal): Promise<DetailRow | undefined> {
  if (row.kind === "organization") {
    const data = (await fetchPendingOrganizations(signal)).items.find((item) => item.id === row.data.id && item.status === "PendingApproval");
    return data ? { kind: row.kind, data } : undefined;
  }
  if (row.kind === "module") {
    const data = (await fetchPendingModules(signal)).items.find((item) => item.id === row.data.id && item.state === "Pending");
    return data ? { kind: row.kind, data } : undefined;
  }
  const data = (await fetchPendingRecoveries(signal)).items.find((item) => item.id === row.data.id && item.status === "Pending");
  return data ? { kind: row.kind, data } : undefined;
}
