import { Contact, KeyRound, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import type { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EnumText } from "@/shared/ui/format/EnumText";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import type { ApiSchemas } from "@/shared/api/types";
import { credentialKey, fetchIntegrationCredential, fetchIntegrationList, type IntegrationCredentialRow, type IntegrationListQuery, type IntegrationScope } from "../api/credentials";
import { integrationStatus, integrationStatusTones } from "../lib/tones";
import { integrationDetailPath } from "../paths";
import { IntegrationSummary } from "./IntegrationSummary";

type IntegrationPage = ApiSchemas["PagedResultOfIntegrationCredentialRow"];
export type IntegrationListState = Pick<ReturnType<typeof usePagedQuery<"status", IntegrationListQuery, IntegrationPage>>, "query" | "result" | "paginationProps">;

/** La tabla, su consulta rápida y el paginado, iguales en la organización y en la ficha de Plataforma. */
export function IntegrationList({ list: { query, result, paginationProps }, scope, origin, actions, filtered, onClear }: {
  list: IntegrationListState;
  scope?: IntegrationScope;
  /** De qué lista sale la ficha, para volver a ella. Plataforma no tiene ficha propia. */
  origin?: ReturnType<typeof useListOrigin>;
  /** Sin permiso para administrar no se pasan, y la fila queda de consulta. */
  actions?: (row: IntegrationCredentialRow) => RowAction[];
  filtered: boolean;
  onClear: () => void;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const navigate = useNavigate();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const rows = result.data?.items ?? [];
  const { selection, open, close } = useQuickDetail(JSON.stringify(["integrations", scope?.tenantId, query, Boolean(actions)]), result.isFetching);
  // Una dada de baja puede compartir el nombre con la que la reemplazó: ahí el final del secreto las distingue.
  const repeated = repeatedNames(rows, (row) => row.name);
  const label = (row: IntegrationCredentialRow) => repeated(row) ? `${row.name} · …${row.last4}` : row.name;
  const show = (row: IntegrationCredentialRow, trigger: HTMLElement | null) => open(row.id, trigger, rows.indexOf(row));
  const state = (row: IntegrationCredentialRow) => <StatusBadge tones={integrationStatusTones} value={integrationStatus(row)} />;
  const expires = (row: IntegrationCredentialRow) => <DateText value={row.status === "revoked" ? null : row.expiresAtUtc} />;
  const identity = (row: IntegrationCredentialRow) => <CompactIdentity id={row.id} title={label(row)} onOpen={(trigger) => show(row, trigger)}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--s2)] text-[var(--marca-tx)]"><KeyRound className="size-4" /></span>}
    // En Plataforma no hay columna de estado: el punto alcanza para una activa; lo demás se lee.
    mark={scope && integrationStatus(row) === "active" ? <StatusMark tones={integrationStatusTones} value="active" /> : undefined}
    status={!scope ? undefined : integrationStatus(row) !== "active" ? state(row)
      : <EnumText enum={integrationStatusTones.enum} value="active" className="sr-only" />} />;
  const rowActions = (row: IntegrationCredentialRow): ReactNode => actions && row.status !== "revoked" ? <RowActions title={label(row)} label={t("rowActions", { name: label(row) })} actions={[
    { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Contact, onSelect: (trigger) => show(row, trigger) },
    { label: t("edit"), accessibleName: t("edit"), icon: Pencil, hidden: Boolean(scope),
      onSelect: () => { void navigate(integrationDetailPath(row.id), { state: origin?.(row.id) }); } },
    ...actions(row),
  ]} /> : null;
  const columns: Column<IntegrationCredentialRow>[] = [
    { id: "name", type: "custom", mobile: "primary", header: t(scope ? "columns.credential" : "columns.client"), cell: identity },
    scope ? { id: "expiresAtUtc", type: "custom", className: "w-[30%]", header: t("columns.expiration"), cell: expires }
      : { id: "status", type: "custom", className: "w-[30%]", header: t("columns.status"), cell: state },
    ...(actions ? [{ id: "actions", type: "actions" as const, header: t("columns.actions"), cell: rowActions }] : []),
  ];
  const shown = selection && rows.some((row) => row.id === selection.id) ? selection : null;
  const detail = shown ? { selection: shown, onClose: close, title: t("form.integration"), onMissing: () => result.refetch(),
    matches: (row: { id: string }) => row.id === shown.id } : null;
  return <>
    <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={scope ? expires(row) : state(row)} trailing={rowActions(row) ?? <span aria-hidden="true" className={actions ? "w-11 shrink-0 md:w-8" : "w-2 shrink-0"} />} />}
      isLoading={result.isPending} isFetching={result.isFetching} failure={result.error}
      error={result.isError ? apiErrorMessage(result.error, t) : undefined} onRetry={() => { void result.refetch(); }}
      emptyTitle={t(filtered ? "emptyFiltered" : "empty")}
      emptyAction={filtered ? <Button type="button" variant="outline" onClick={onClear}>{t("common:actions.clearFilters")}</Button> : undefined} />
    {paginationProps ? <Pagination {...paginationProps} label={t("pagination")} /> : null}
    {!shown || !detail ? null : scope
      // Plataforma no tiene lectura de una sola credencial: la consulta vuelve a pedir la página y busca su fila.
      ? <QuickDetail {...detail} queryKey={["integrations", scope.tenantId, "quick", shown.id]}
        load={async (signal) => (await fetchIntegrationList(query, scope, signal)).items.find((row) => row.id === shown.id)}>
        {(row) => <IntegrationSummary credential={row} />}
      </QuickDetail>
      : <QuickDetail {...detail} queryKey={credentialKey(shown.id)} fullRecord
        load={(signal) => fetchIntegrationCredential(shown.id, signal)}
        footer={(row) => <Button variant="outline" asChild className="min-h-11 max-md:w-full"><Link to={integrationDetailPath(row.id)} state={origin?.(row.id)}>{t("openRecord")}</Link></Button>}>
        {(row) => <IntegrationSummary credential={row} />}
      </QuickDetail>}
  </>;
}
