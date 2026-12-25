import { useEffect, useId } from "react";
import { ArrowRight, Building2, KeyRound } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import type { PlatformRecoveryResponse, PlatformTenantResponse } from "@/shared/api/types";
import { validationConstraints } from "@/shared/api/generated/validation";
import { recoveryStatusTones, tenantStatusTones } from "@/shared/format/statusTones";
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
import { fetchPendingOrganizations, fetchPendingRecoveries, platformPendingQueryKey } from "../api/pending";

type PendingRow = { kind: "organization"; data: PlatformTenantResponse } | { kind: "recovery"; data: PlatformRecoveryResponse };

/** Bloque del núcleo de Plataforma: el módulo recibe únicamente su contenido. */
export function PlatformToResolve() {
  const { t } = useTranslation(["home", "platformTenants", "platformRecoveries", "common"]);
  const { data: me } = useCurrentUser();
  const narrow = useMediaQuery("(max-width: 1023px)", { ignorePrint: true });
  const { canPlatform } = usePermissions();
  const canOrganizations = me?.access === "platform" && canPlatform("platform.tenants.read");
  const canRecoveries = me?.access === "platform" && canPlatform("platform.recoveries.manage");
  const titleId = useId();
  const client = useQueryClient();
  const organizations = useQuery({ queryKey: platformPendingQueryKey(me?.id, "organizations"), enabled: canOrganizations, staleTime: 0,
    queryFn: ({ signal }) => fetchPendingOrganizations(signal), meta: { silent: true } });
  const recoveries = useQuery({ queryKey: platformPendingQueryKey(me?.id, "recoveries"), enabled: canRecoveries, staleTime: 0,
    queryFn: ({ signal }) => fetchPendingRecoveries(signal), meta: { silent: true } });
  // El hook aísla la sesión. Solo las filas autorizadas sostienen el detalle, sin depender del permiso del otro grupo.
  const { selection, open, close } = useQuickDetail("platform-home", organizations.isFetching || recoveries.isFetching);
  const rows: PendingRow[] = [
    ...(canOrganizations && !organizations.isError ? organizations.data?.items.map((data): PendingRow => ({ kind: "organization", data })) ?? [] : []),
    ...(canRecoveries && !recoveries.isError ? recoveries.data?.items.map((data): PendingRow => ({ kind: "recovery", data })) ?? [] : []),
  ];
  const selected = rows.find((row) => rowKey(row) === selection?.id);
  const sourceKey = platformPendingQueryKey(me?.id, selected?.kind === "organization" ? "organizations" : "recoveries");
  useEffect(() => {
    if (selection && !selected) close();
  }, [selection, selected, close]);
  if (!canOrganizations && !canRecoveries) return null;

  const title = (row: PendingRow) => row.kind === "organization" ? row.data.name :
    <LoginMethodText type={row.data.previousMethodType} value={row.data.previousMethod} />;
  const state = (row: PendingRow) => row.kind === "organization"
    ? <StatusBadge tones={tenantStatusTones} value={row.data.status} />
    : <StatusBadge tones={recoveryStatusTones} value={row.data.status} />;
  const identity = (row: PendingRow) => {
    const Icon = row.kind === "organization" ? Building2 : KeyRound;
    return <CompactIdentity id={rowKey(row)} title={title(row)}
      leading={<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Icon aria-hidden="true" className="size-4" /></span>}
      onOpen={(trigger) => open(rowKey(row), trigger, rows.indexOf(row))} />;
  };
  const action = (row: PendingRow) => <Link className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]"
    to={destination(row)}>{t("platformRecoveries:actions.review")}</Link>;
  const columns: Column<PendingRow>[] = [
    { id: "title", header: t("home:toResolve.pending"), type: "custom", mobile: "primary", className: "w-[40%]", cell: identity },
    { id: "state", header: t("home:toResolve.state"), type: "custom", cell: state },
    { id: "since", header: t("home:toResolve.since"), type: "date", className: "w-32", value: (row) => row.data.createdAtUtc },
    { id: "action", header: t("home:toResolve.action"), type: "actions", className: "w-24!", cell: action },
  ];
  const error = (canOrganizations ? organizations.error : null) ?? (canRecoveries ? recoveries.error : null);
  const loading = canOrganizations && organizations.isLoading || canRecoveries && recoveries.isLoading;
  const groups = [
    ...(canOrganizations && !organizations.isError && organizations.data ? [{ key: "organizations", title: t("home:toResolve.organizationsGroup"), area: t("platformTenants:title"),
      total: organizations.data.totalCount, rows: rows.filter((row) => row.kind === "organization"), to: "/plataforma/organizaciones?status=PendingApproval" }] : []),
    ...(canRecoveries && !recoveries.isError && recoveries.data ? [{ key: "recoveries", title: t("home:toResolve.recoveriesGroup"), area: t("platformRecoveries:title"),
      total: recoveries.data.totalCount, rows: rows.filter((row) => row.kind === "recovery"), to: "/plataforma/recuperaciones?status=Pending" }] : []),
  ].filter((group) => group.total > 0);
  // Va suelta en la columna del Asistente, que se desplaza: con `overflow-hidden` se achicaría y taparía sus filas.
  return <><Surface className="shrink-0 overflow-hidden"><section aria-labelledby={titleId}>
    <div className="flex items-center gap-2 px-4 py-3"><h2 id={titleId} className="text-[0.9375rem] font-semibold text-[var(--t1)]">{t("home:toResolve.title")}</h2>
      {!loading && !error ? <span className="text-[0.8125rem] font-semibold text-[var(--t3)]"><NumberText value={groups.reduce((sum, group) => sum + group.total, 0)} /></span> : null}</div>
    {([["organizations", canOrganizations, organizations, t("home:toResolve.organizationsGroup")],
      ["recoveries", canRecoveries, recoveries, t("home:toResolve.recoveriesGroup")]] as const).map(([key, allowed, source, label]) =>
      allowed && source.error ? <div key={key} className="flex flex-wrap items-center gap-2 border-t border-[var(--borde)] p-3">
        <strong className="text-sm">{label}</strong>
        {isPermissionLossError(source.error) ? <ForbiddenState /> : <FormError message={apiErrorMessage(source.error, t)} />}
        <Button variant="outline" disabled={source.isFetching} onClick={() => void source.refetch()}>{t("common:actions.retry")}</Button>
      </div> : null)}
    {(rows.length > 0 || !error) && <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={rowKey} isLoading={loading && !rows.length}
      rowGroups={groups.map((group) => ({ key: group.key, rows: group.rows,
        header: <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.84375rem]"><strong className="font-semibold text-[var(--t1)]">{group.title}</strong>{!narrow && <span className="text-[var(--t3)]">{group.area}</span>}<span className="font-semibold text-[var(--t3)]"><NumberText value={group.total} /></span></div>,
        footer: group.total > validationConstraints.PendingGroup.items.maxItems ? <Link to={group.to} className="inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-[var(--marca-tx)] hover:underline">{t("home:toResolve.viewAll")}<ArrowRight aria-hidden="true" className="size-3.5" /></Link> : undefined,
      }))}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)}
        summary={<span className="flex flex-wrap items-center gap-1">{state(row)}<DateText value={row.data.createdAtUtc} /></span>} trailing={action(row)} />}
      emptyTitle={t("home:toResolve.empty")} />}
  </section></Surface>
  {selection && selected && <QuickDetail<PendingRow> selection={selection} onClose={close}
    title={t("home:toResolve.pending")} queryKey={sourceKey}
    onForbidden={() => client.resetQueries({ queryKey: sourceKey, exact: true })}
    load={(signal) => readPending(selected, signal)}
    matches={(row) => rowKey(row) === selection.id}
    onMissing={() => selected.kind === "organization" ? organizations.refetch() : recoveries.refetch()}
    footer={(row) => <Button asChild variant="outline"><Link to={destination(row)}>{t("platformRecoveries:actions.review")}</Link></Button>}>
    {(row) => <DetailGrid layout="summary" items={[
      { key: "pending", label: t("home:toResolve.pending"), value: title(row) },
      { key: "area", label: t("home:toResolve.area"), value: row.kind === "organization" ? t("platformTenants:title") : t("platformRecoveries:title") },
      { key: "state", label: t("home:toResolve.state"), value: state(row) },
      { key: "since", label: t("home:toResolve.since"), value: <DateText value={row.data.createdAtUtc} /> },
    ]} />}
  </QuickDetail>}
  </>;
}

function rowKey(row: PendingRow) {
  return row.kind + ":" + row.data.id;
}

function destination(row: PendingRow) {
  return row.kind === "organization" ? "/plataforma/organizaciones/" + encodeURIComponent(row.data.id)
    : "/plataforma/recuperaciones?status=Pending";
}

async function readPending(row: PendingRow, signal: AbortSignal): Promise<PendingRow | undefined> {
  if (row.kind === "organization") {
    const data = (await fetchPendingOrganizations(signal)).items.find((item) => item.id === row.data.id && item.status === "PendingApproval");
    return data ? { kind: row.kind, data } : undefined;
  }
  const data = (await fetchPendingRecoveries(signal)).items.find((item) => item.id === row.data.id && item.status === "Pending");
  return data ? { kind: row.kind, data } : undefined;
}
