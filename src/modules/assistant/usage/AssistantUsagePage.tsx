import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChartColumn, LockKeyhole } from "lucide-react";
import { useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import type { OrganizationAssistantUsageQuery } from "@/modules/assistant/api/types";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useFilters } from "@/shared/hooks/useFilters";
import { usePagination } from "@/shared/hooks/usePagination";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { MonthField } from "@/shared/ui/fields/MonthField";
import { activeOrganization } from "@/tenancy/access";
import { assistantUsageQueryKey, fetchAssistantUsage } from "../api/usage";
import { assistantAccess } from "../registration";
import { AssistantUsageRows } from "./AssistantUsageRows";
import { AssistantUsageSummary } from "./AssistantUsageSummary";

const filterKeys = ["month", "groupBy"] as const;

/** El resumen y sus filas pertenecen a una única respuesta mensual, también al cambiar mes/página. */
export function AssistantUsagePage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["assistant", "common"]); const format = useFormat(); const { phone } = useAppChrome();
  const invalidMonthId = useId();
  const filters = useFilters(filterKeys); const pagination = usePagination();
  const platform = me.access === "platform";
  const group = filters.values.groupBy === "person" ? "person" : "day";
  const currentMonth = format.isLoading ? "" : format.getCurrentMonth();
  const rawMonth = filters.values.month ?? currentMonth;
  let month: string | null = null; let invalidMonth = false;
  try { month = format.parseMonth(rawMonth); } catch { invalidMonth = true; }
  const scope = { access: me.access, tenantId: me.activeTenantId ?? null, userId: me.id };
  const request: OrganizationAssistantUsageQuery = { month: month ?? "", page: pagination.page, pageSize: pagination.pageSize,
    ...(platform ? {} : { groupBy: group }) };
  const query = useQuery({ queryKey: assistantUsageQueryKey(scope, request), queryFn: ({ signal }) => fetchAssistantUsage(scope, request, signal),
    enabled: !format.isLoading && month !== null, placeholderData: keepPreviousData, meta: { silent: true, blocksView: true } });
  // Al cambiar de vista quedan el resumen del mes y el selector; las filas de la otra vista no.
  const previousGroup = query.isPlaceholderData && !platform && (query.data?.rows.items.some((row) => row.kind !== group) ?? false);
  const data = month === null ? undefined : query.data;
  const rows = data?.rows;
  const { page: currentPage, setPage } = pagination;
  const hasRows = rows !== undefined && rows.totalCount > 0;
  const error = query.isError ? apiErrorMessage(query.error, t) : undefined;
  const retry = () => { void query.refetch(); };
  // Copia la corrección de usePagedQuery usando los metadatos publicados del listado anidado.
  useEffect(() => {
    if (!query.isPlaceholderData && rows?.items.length === 0 && rows.totalCount > 0 && rows.totalPages && rows.totalPages !== currentPage) setPage(rows.totalPages);
  }, [query.isPlaceholderData, rows, currentPage, setPage]);
  if (!data && query.isError && month !== null) return <LoadErrorPage screen={t("usage.heading")} failure={query.error} onRetry={retry} />;

  // Una cuenta eliminada no tiene fila por persona: con consumo en el mes, el resumen y «Por día» siguen a mano.
  const empty = data !== undefined && !hasRows && data.totalQueries === 0 && !query.isError;
  const footer = !previousGroup && hasRows && rows.totalPages !== undefined && rows.hasPrevious !== undefined && rows.hasNext !== undefined
    ? <Pagination page={rows.page} pageSize={rows.pageSize} totalCount={rows.totalCount} totalPages={rows.totalPages} hasPrevious={rows.hasPrevious} hasNext={rows.hasNext}
      onPageChange={pagination.setPage} onPageSizeChange={pagination.setPageSize} /> : null;
  // F068: el permiso de uso sin los de chat y configuración. Un módulo apagado no es una falta de permiso.
  const usageOnly = platform && assistantAccess(me, "chat") === "forbidden" && assistantAccess(me, "configure") === "forbidden"
    ? <p className="flex items-center gap-2 text-[0.8125rem] text-[var(--t2)]"><LockKeyhole aria-hidden="true" className="size-4 shrink-0 text-[var(--marca-tx)]" />{t("usage.readOnly")}</p> : null;

  const organization = platform ? t("common:navigation.platform") : activeOrganization(me)?.name;
  const monthField = <MonthField value={rawMonth || null} aria-label={t("usage.month")} aria-invalid={invalidMonth || undefined}
    aria-describedby={invalidMonth ? invalidMonthId : undefined} onChange={(value) => filters.setFilter("month", value ?? undefined)}
    className="max-md:h-11 max-md:px-2.5 max-md:text-[0.8125rem] max-[22.5rem]:gap-1 max-[22.5rem]:px-2 max-[22.5rem]:text-xs" />;
  return <Page title={t("usage.heading")} phoneBody="gray" summary={phone || !organization ? t("usage.summary") : t("usage.scope", { name: organization })}
    cover={{ leading: <ChartColumn className="size-5" />, phoneAction: monthField }} actions={phone ? undefined : monthField}>
    <div className="flex flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
      {invalidMonth ? <p id={invalidMonthId} role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{t("common:fields.invalidMonth")}</p>
        : !data ? <p role="status">{t("loading")}</p>
        : empty ? <>
          {usageOnly}
          <Surface className="flex flex-col items-center rounded-2xl pt-8">
            <ChartColumn aria-hidden="true" className="size-7 text-[var(--marca-tx)]" />
            <EmptyState title={t("usage.empty")} framed={false} className="pt-3" description={data.month === currentMonth ? t("usage.emptyHint") : undefined}
              action={data.month === currentMonth ? undefined : <Button type="button" variant="outline" onClick={() => filters.setFilter("month", undefined)}>{t("usage.backToCurrent")}</Button>} />
          </Surface>
        </> : <>
          <AssistantUsageSummary data={data} platform={platform} />
          {usageOnly}
          <AssistantUsageRows rows={data.rows.items} view={platform ? "organization" : group} loading={previousGroup} fetching={query.isFetching} error={error} failure={query.error} retry={retry}
            onViewChange={(view) => filters.setFilter("groupBy", view === "person" ? "person" : undefined)} footer={footer} />
        </>}
    </div>
  </Page>;
}
