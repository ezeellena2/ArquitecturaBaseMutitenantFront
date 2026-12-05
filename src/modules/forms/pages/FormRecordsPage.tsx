import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { publishAccessError } from "@/shared/api/accessErrorStore";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { isColumnVisible, type ColumnChoice } from "@/shared/hooks/useHiddenColumns";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard, type ListCardField } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { ColumnsMenu } from "@/shared/ui/ColumnsMenu";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar, type FilterBarFilter, type FilterBarSort } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { toastError } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { homeOf } from "@/tenancy/access";
import {
  fetchFormRecordColumns,
  fetchFormRecordFacets,
  formRecordColumnsQueryKey,
  formRecordFacetsQueryKey,
  formRecordsByFormQueryRoot,
  formRecordsSearchQueryKey,
  searchFormRecords,
} from "../api/records";
import type {
  FormRecordColumnResponse,
  FormRecordFacetsRequest,
  FormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../api/types";
import { ExportDialog } from "../components/records/ExportDialog";
import { FormDashboard } from "../components/records/FormDashboard";
import { RecordFiltersMenu, RecordPhoneFilters } from "../components/records/RecordFiltersMenu";
import { QuickView } from "../components/records/QuickView";
import { cachedFormSummary, createFormTabs, formTabPath, type FormTabKey } from "../lib/formTabs";
import {
  ALL_FILTER_OPTION,
  buildRecordFilterChips,
  buildRecordFilterDimensions,
  clearFormRecordState,
  facetResourceOptions,
  filterableQuestionColumns,
  knownCompanyKey,
  quickViewHref,
  recordFullHref,
  recordLinkState,
  recordScopeKey,
  toApiRecordSort,
  useFormRecordViewState,
} from "../lib/recordFilters";
import {
  columnHeaderLabel,
  columnSortKind,
  formatChannel,
  formatCompaniesCell,
  formatCustomerCell,
  formatRecordCell,
  formatRespondentCell,
} from "../lib/values";
import { canReadFormRecords, canReadForms, formRecordFullPath, formsPath } from "../registration";

const maxSearchLength = validationConstraints.FormRecordFiltersHttpRequest.search.maxLength;
const emptyColumns: readonly FormRecordColumnResponse[] = [];

export function FormRecordsPage({ me }: ModuleContentProps) {
  return <FormRecordsShell me={me} activeTab="records" />;
}

/** «Tablero» (`/org/formularios/:id/tablero`, F8): la misma pantalla, con los filtros de la planilla y su tablero. */
export function FormDashboardPage({ me }: ModuleContentProps) {
  return <FormRecordsShell me={me} activeTab="dashboard" />;
}

interface FormRecordsShellProps {
  me: ModuleContentProps["me"];
  activeTab: "records" | "dashboard";
}

/** Otro formulario en la misma ruta arranca de cero: sin las filas del anterior ni la búsqueda que esperaba su turno. */
function FormRecordsShell(props: FormRecordsShellProps) {
  const { id = "" } = useParams();
  return <FormRecordsView key={id} {...props} />;
}

/** Un 403 retira todo: lo privado en memoria y las consultas guardadas del formulario. */
function purgeFormRecords(queryClient: ReturnType<typeof useQueryClient>, scopeKey: string, formId: string) {
  clearFormRecordState(scopeKey, formId);
  queryClient.removeQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
}

function FormRecordsView({ me, activeTab }: FormRecordsShellProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const scopeKey = recordScopeKey(me);
  const view = useFormRecordViewState(scopeKey, id);

  const canReadFormsFlag = canReadForms(me);
  const canReadRecordsFlag = canReadFormRecords(me);
  const canExport = me.effectivePermissions.organization.includes("formrecords.export");
  const back = { to: formsPath, label: t("forms:form.backToList") };
  const cached = cachedFormSummary(queryClient, id);

  const columnsQuery = useQuery({
    queryKey: formRecordColumnsQueryKey(id),
    queryFn: ({ signal }) => fetchFormRecordColumns(id, signal),
    enabled: Boolean(id),
    meta: { silent: true, blocksView: true },
  });

  const dynamicColumns = columnsQuery.data?.columns ?? emptyColumns;
  const activeVersionNumber = columnsQuery.data?.activeVersionNumber ?? null;
  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  // «Exportar a Excel» abierto, con a quién vuelve el foco: el ⋮ de la banda en el teléfono, que se va con su hoja.
  const [exportOpener, setExportOpener] = useState<{ readonly returnFocusTo: HTMLElement | null } | null>(null);

  const facetsTotalQuery = useQuery({
    queryKey: formRecordFacetsQueryKey(id, { dimensions: [] }),
    queryFn: ({ signal }) => fetchFormRecordFacets(id, { dimensions: [] }, signal),
    enabled: Boolean(id) && activeVersionNumber != null,
    meta: { silent: true },
  });

  const visibleFacetDimensions = useMemo(() => {
    if (!filtersMenuOpen) return ["company"];
    const choiceKeys = filterableQuestionColumns(dynamicColumns)
      .filter((col) => col.type === "Choice" || col.type === "MultiChoice")
      .map((col) => `field:${col.fieldId}`);
    return ["company", "respondent", ...choiceKeys];
  }, [filtersMenuOpen, dynamicColumns]);

  const facetsRequest = useMemo<FormRecordFacetsRequest>(
    () => ({
      dimensions: visibleFacetDimensions,
      ...(view.apiFilters ? { filters: view.apiFilters } : {}),
    }),
    [visibleFacetDimensions, view.apiFilters],
  );

  const facetsQuery = useQuery({
    queryKey: formRecordFacetsQueryKey(id, facetsRequest),
    queryFn: ({ signal }) => fetchFormRecordFacets(id, facetsRequest, signal),
    // «Empresa» y «Filtros» son los mismos en la planilla y en el tablero.
    enabled: Boolean(id) && activeVersionNumber != null,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });

  const facetsMap = useMemo(
    () => new Map((facetsQuery.data?.dimensions ?? []).map((dim) => [dim.key, dim])),
    [facetsQuery.data],
  );

  const companyFacet = facetsMap.get("company");
  const useCompanyRemote = Boolean(companyFacet?.hasMore) || (facetsQuery.isError && !companyFacet);
  const companyResource = useMemo(
    () => facetResourceOptions(id, "company", view.apiFilters),
    [id, view.apiFilters],
  );
  const companyResourceQuery = useResourceOptions(
    companyResource,
    Boolean(id) && activeVersionNumber != null && useCompanyRemote,
  );

  const apiSort = useMemo(
    () => toApiRecordSort(view.sort, dynamicColumns),
    [view.sort, dynamicColumns],
  );

  const searchRequest = useMemo<SearchFormRecordsRequest>(
    () => ({
      page: view.page,
      pageSize: view.pageSize,
      ...apiSort,
      ...(view.apiFilters ? { filters: view.apiFilters } : {}),
    }),
    [view.page, view.pageSize, apiSort, view.apiFilters],
  );

  const searchQuery = useQuery({
    queryKey: formRecordsSearchQueryKey(id, searchRequest),
    queryFn: ({ signal }) => searchFormRecords(id, searchRequest, signal),
    enabled: Boolean(id) && activeVersionNumber != null && activeTab === "records",
    placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true },
  });

  const forbiddenError = [columnsQuery.error, searchQuery.error, facetsQuery.error, facetsTotalQuery.error].find(
    (err): err is ApiError => err instanceof ApiError && err.status === 403,
  );

  useEffect(() => {
    if (!forbiddenError || !id) return;
    purgeFormRecords(queryClient, scopeKey, id);
    publishAccessError(forbiddenError);
  }, [forbiddenError, scopeKey, id, queryClient]);

  // El 403 de una consulta principal cambia la pantalla entera (AppShell) y esta puede irse sin llegar a verlo: al irse,
  // si alguna consulta del formulario quedó en 403, retira igual lo privado.
  useEffect(() => () => {
    const denied = queryClient.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(id) })
      .some((query) => query.state.error instanceof ApiError && query.state.error.status === 403);
    if (denied) purgeFormRecords(queryClient, scopeKey, id);
  }, [queryClient, scopeKey, id]);

  // Si la página pedida quedó fuera de rango al cambiar el total, salta a la última página disponible.
  const settledPage = searchQuery.isPlaceholderData ? undefined : searchQuery.data;
  const settledCount = settledPage?.items.length;
  const settledTotal = settledPage?.totalCount;
  const { page, pageSize, setPage } = view;
  useEffect(() => {
    if (settledCount !== 0 || settledTotal === undefined || settledTotal === 0) return;
    const lastPage = Math.max(1, Math.ceil(settledTotal / pageSize));
    if (lastPage !== page) setPage(lastPage);
  }, [settledCount, settledTotal, page, pageSize, setPage]);

  // FRM-Respuestas s12: si falla una relectura teniendo filas previas, conserva las de antes y avisa abajo con Reintentar.
  // También si falla una página, un filtro o un orden nuevos: keepPreviousData sostiene las de antes solo mientras espera,
  // así que quedan las últimas que llegaron, con el paginador quieto hasta que llegue lo pedido.
  const [lastSettledPage, setLastSettledPage] = useState(settledPage);
  if (settledPage && settledPage !== lastSettledPage) setLastSettledPage(settledPage);
  const previousPage = searchQuery.isError && !searchQuery.data ? lastSettledPage : undefined;
  const hasPreviousRows = searchQuery.data !== undefined || previousPage !== undefined;
  const lastNotifiedErrorAt = useRef<number>(0);
  useEffect(() => {
    if (!searchQuery.isError || !hasPreviousRows || forbiddenError) return;
    if (searchQuery.errorUpdatedAt === lastNotifiedErrorAt.current) return;
    lastNotifiedErrorAt.current = searchQuery.errorUpdatedAt;
    toastError(t("forms:records.refreshError"), {
      action: {
        label: t("common:actions.retry"),
        onClick: () => {
          void searchQuery.refetch();
        },
      },
    });
  }, [
    searchQuery.isError,
    hasPreviousRows,
    searchQuery.errorUpdatedAt,
    searchQuery,
    forbiddenError,
    t,
  ]);

  useBreadcrumbLeaf(forbiddenError ? undefined : columnsQuery.data?.formName ?? cached.name);

  const { setQuickViewRecordId } = view;
  const closeQuickView = useCallback(() => setQuickViewRecordId(null), [setQuickViewRecordId]);

  // «Volver» desde la pantalla completa: enfoca la fila de la respuesta que se estaba leyendo cuando llega su página y la
  // tabla deja de releer (mientras relee, la tabla queda inerte y no toma el foco). En el teléfono, la tarjeta que la abre.
  const { focusedRecordId, clearFocusedRecord } = view;
  const rowsSettled = settledPage !== undefined && !searchQuery.isFetching;
  useEffect(() => {
    if (!focusedRecordId || !rowsSettled) return;
    const row = document.querySelector<HTMLElement>(`[data-record-link="${CSS.escape(focusedRecordId)}"]`)
      ?? document.querySelector<HTMLElement>(`a[href^="${CSS.escape(formRecordFullPath(id, focusedRecordId))}"]`);
    row?.focus();
    clearFocusedRecord();
  }, [focusedRecordId, rowsSettled, id, clearFocusedRecord]);

  if (forbiddenError) {
    return null;
  }

  // M-FRM-Respuestas: en el teléfono no hay vista rápida; un enlace con `?respuesta=` abre la respuesta en su pantalla.
  if (phone && view.quickViewRecordId) {
    return <Navigate replace to={recordFullHref(id, view.quickViewRecordId, location.search)} state={recordLinkState()} />;
  }

  if (!id || (!columnsQuery.isPending && !columnsQuery.data && isNotFoundError(columnsQuery.error))) {
    return <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />;
  }

  if (!columnsQuery.isPending && !columnsQuery.data) {
    return (
      <LoadErrorPage
        onRetry={() => {
          void columnsQuery.refetch();
        }}
        screen={t("forms:form.screen")}
        back={back}
      />
    );
  }

  if (!columnsQuery.data) {
    return (
      <Page title={cached.name ?? t("forms:form.screen")} backTo={back}>
        <FormSkeleton zones={1} />
      </Page>
    );
  }

  if (activeVersionNumber == null) {
    return <NotFoundPage homePath={homeOf("business")} screen={t("forms:form.screen")} back={back} />;
  }

  const shownPage = searchQuery.data ?? previousPage;
  const rows = shownPage?.items ?? [];
  const filteredTotal = searchQuery.data?.totalCount ?? null;
  // El total del formulario: el de las facetas o, si no llegó, el de un resultado ya resuelto de un pedido sin filtros.
  const unfilteredTotal =
    facetsTotalQuery.data?.total
    ?? (!view.apiFilters ? settledTotal : undefined)
    ?? cached.recordCount
    ?? null;

  const handleTabChange = (next: FormTabKey) => {
    if (next === activeTab) return;
    void navigate(`${formTabPath(id, next)}${next === "design" ? "" : view.publicSearch}`);
  };

  const hasLongTextSearch = columnsQuery.data.searchLabels.length > 0;
  const formName = columnsQuery.data.formName;
  const versions = columnsQuery.data.versions;

  const rawCompanyOptions = useCompanyRemote ? companyResourceQuery.items : (companyFacet?.options ?? []);
  const companyOptions = [
    { value: ALL_FILTER_OPTION, label: t("forms:records.filters.allCompanies") },
    ...rawCompanyOptions.map((opt) => ({
      value: opt.value,
      label: opt.value === "none" ? opt.label || t("forms:records.filters.noCompany") : opt.label,
    })),
  ];
  const selectedCompany = view.companies[0] ?? "";
  const selectedCompanyLabel = selectedCompany
    ? view.knownItems[knownCompanyKey(selectedCompany)]
      ?? companyResourceQuery.knownItems.find((item) => item.value === selectedCompany)?.label
    : undefined;

  const companyFilter: FilterBarFilter = {
    key: "company",
    label: t("forms:records.filters.company"),
    menuLabel: t("forms:records.filters.companyMenu"),
    value: selectedCompany,
    active: selectedCompany !== "",
    options: companyOptions,
    remote: useCompanyRemote ? companyResourceQuery.remote : undefined,
    selectedLabel: selectedCompanyLabel,
    onChange: (next) => {
      if (!next || next === ALL_FILTER_OPTION) {
        view.setCompanies([]);
        return;
      }
      const chosenLabel =
        companyOptions.find((opt) => opt.value === next)?.label
        ?? companyResourceQuery.knownItems.find((item) => item.value === next)?.label;
      view.setCompanies([next], chosenLabel ? { [knownCompanyKey(next)]: chosenLabel } : undefined);
    },
  };

  const filterDimensions = buildRecordFilterDimensions(dynamicColumns, view, t);
  const extraChips = buildRecordFilterChips({
    columns: dynamicColumns,
    view,
    facetsMap,
    format,
    t,
  });

  // La barra de filtros es la misma en las dos pestañas (estado del módulo por formulario): la planilla suma «Columnas» y
  // «Ordenar por», y el tablero, «Día | Semana | Mes».
  const renderFilterBar = ({ trailing, sort }: { trailing?: ReactNode; sort?: FilterBarSort }) => (
    <FilterBar
      label={t("forms:records.filters.label")}
      searchLabel={hasLongTextSearch ? t("forms:records.filters.search") : undefined}
      searchValue={view.search}
      onSearchChange={hasLongTextSearch ? view.setSearch : undefined}
      searchMaxLength={maxSearchLength}
      phoneTools={hasLongTextSearch ? "search-and-filter" : "filter"}
      screen={formName}
      filters={[companyFilter]}
      extraFilters={!phone ? (
        <RecordFiltersMenu
          formId={id}
          dimensions={filterDimensions}
          versions={versions}
          facetsMap={facetsMap}
          facetsError={facetsQuery.isError}
          view={view}
          onOpenChange={setFiltersMenuOpen}
        />
      ) : undefined}
      phoneFiltersContent={(
        <RecordPhoneFilters
          formId={id}
          dimensions={filterDimensions}
          versions={versions}
          facetsMap={facetsMap}
          facetsError={facetsQuery.isError}
          view={view}
          onOpenChange={setFiltersMenuOpen}
        />
      )}
      extraChips={extraChips}
      hasExtraFilters={extraChips.length > 0}
      clearLabel={t("common:actions.clear")}
      onClear={view.clearAllFilters}
      trailing={trailing}
      sort={sort}
    />
  );

  // La bajada del teléfono: cuántas hay, cuántas de cuántas con filtros, o «Sin respuestas».
  const phoneSummary = (emptyForm: boolean, shown: number | null) => emptyForm
    ? t("forms:records.phoneSummaryEmpty")
    : view.hasAnyActiveFilter && shown != null && unfilteredTotal != null
      ? t("forms:records.phoneSummaryFiltered", {
          shown: format.formatInteger(shown),
          total: format.formatInteger(unfilteredTotal),
        })
      : unfilteredTotal != null
        ? t("forms:records.phoneSummaryTotal", { count: unfilteredTotal, n: format.formatInteger(unfilteredTotal) })
        : undefined;

  const tabsAccess = {
    canReadForms: canReadFormsFlag,
    canReadRecords: canReadRecordsFlag,
    hasPublishedVersion: true,
    recordCount: unfilteredTotal,
  };
  const bandStatus = t("forms:records.bandStatus", { n: format.formatInteger(activeVersionNumber) });

  if (activeTab === "dashboard") {
    return (
      <FormDashboard
        formId={id}
        filters={view.apiFilters}
        filtered={view.hasAnyActiveFilter}
        onClearFilters={view.clearAllFilters}
        toolbar={(trailing) => renderFilterBar({ trailing })}
        frame={({ content, actions, total }) => (
          <Page
            title={formName}
            backTo={back}
            status={bandStatus}
            phoneSubtitle={phoneSummary(!view.hasAnyActiveFilter && total === 0, total)}
            phoneBody="gray"
            actions={actions}
            tabs={createFormTabs(t, "dashboard", handleTabChange, { records: null, dashboard: content, design: null }, tabsAccess)}
          />
        )}
      />
    );
  }

  const hasCustomerOnPage = rows.some((row) => row.respondent.kind === "Contact");

  // Precisión 1: N° no se oculta; las fijas que se ocultan son submittedAtUtc, respondent, channel y companies.
  const columnChoices: ColumnChoice[] = [
    { id: "submittedAtUtc", label: t("forms:records.columns.submittedAtUtc") },
    { id: "respondent", label: t("forms:records.columns.respondent") },
    { id: "channel", label: t("forms:records.columns.channel") },
    { id: "companies", label: t("forms:records.columns.companies") },
    ...dynamicColumns.map((col) => ({
      id: col.key,
      label: columnHeaderLabel(col),
      defaultVisible: !col.retired,
    })),
  ];

  const isFixedVisible = (key: string) => isColumnVisible({ id: key, defaultVisible: true }, view.columnDiff);
  const visibleDynamicColumns = dynamicColumns.filter((col) =>
    isColumnVisible({ id: col.key, defaultVisible: !col.retired }, view.columnDiff),
  );

  const tableColumns: Column<FormRecordRowResponse>[] = [
    {
      id: "number",
      header: t("forms:records.columns.number"),
      type: "custom",
      width: "7.5rem",
      pinned: "left",
      mobile: "primary",
      sortable: true,
      sortAs: "number",
      cell: (row) => (
        <Link
          to={quickViewHref(id, row.id, location.search)}
          data-record-link={row.id}
          className="font-semibold tabular-nums text-[var(--t1)] hover:underline"
        >
          {row.displayNumber}
        </Link>
      ),
    },
    ...(isFixedVisible("submittedAtUtc")
      ? [{
          id: "submittedAtUtc",
          header: t("forms:records.columns.submittedAtUtc"),
          type: "dateTime" as const,
          minWidth: "9.5rem",
          sortable: true,
          value: (row: FormRecordRowResponse) => row.submittedAtUtc,
        }]
      : []),
    ...(isFixedVisible("respondent")
      ? [{
          id: "respondent",
          header: t("forms:records.columns.respondent"),
          type: "custom" as const,
          minWidth: "11rem",
          cell: (row: FormRecordRowResponse) => formatRespondentCell(row.respondent, t),
        }]
      : []),
    ...(hasCustomerOnPage
      ? [{
          id: "respondentKind",
          header: t("forms:records.columns.respondentKind"),
          type: "custom" as const,
          minWidth: "6.5rem",
          sortable: true,
          sortAs: "boolean" as const,
          cell: (row: FormRecordRowResponse) => formatCustomerCell(row.respondent.kind),
        }]
      : []),
    ...(isFixedVisible("channel")
      ? [{
          id: "channel",
          header: t("forms:records.columns.channel"),
          type: "custom" as const,
          minWidth: "6.5rem",
          sortable: true,
          cell: (row: FormRecordRowResponse) => formatChannel(row.channel, t),
        }]
      : []),
    ...(isFixedVisible("companies")
      ? [{
          id: "companies",
          header: t("forms:records.columns.companies"),
          type: "custom" as const,
          minWidth: "9.5rem",
          cell: (row: FormRecordRowResponse) => formatCompaniesCell(row.companies),
        }]
      : []),
    ...visibleDynamicColumns.map((col): Column<FormRecordRowResponse> => ({
      id: col.key,
      header: columnHeaderLabel(col),
      type: "custom",
      minWidth: col.type === "LongText"
        ? "14rem"
        : col.type === "Number" || col.type === "Date" || col.type === "YesNo"
          ? "8rem"
          : "10rem",
      sortable: col.sortable,
      sortAs: columnSortKind(col),
      className: col.type === "Number" && !col.catalogField ? "text-right tabular-nums" : undefined,
      cell: (row) => formatRecordCell(row, col, format, t),
    })),
  ];

  // «Ordenar por» conoce también las que ordenan y no se ven: las ocultas en «Columnas» (fijas o preguntas) y, si es el
  // orden activo, «Es cliente» sin clientes en la página (206). Así el orden activo siempre se puede leer y cambiar.
  const activeSortField = view.sort.replace(/^-/, "");
  const hiddenSortableColumns = [
    { id: "submittedAtUtc", header: t("forms:records.columns.submittedAtUtc"), type: "dateTime", sortable: true },
    ...(activeSortField === "respondentKind"
      ? [{ id: "respondentKind", header: t("forms:records.columns.respondentKind"), type: "custom", sortable: true, sortAs: "boolean" as const }]
      : []),
    { id: "channel", header: t("forms:records.columns.channel"), type: "custom", sortable: true },
    ...dynamicColumns
      .filter((col) => col.sortable)
      .map((col) => ({
        id: col.key,
        header: columnHeaderLabel(col),
        type: "custom",
        sortable: true,
        sortAs: columnSortKind(col),
      })),
  ].filter((col) => !tableColumns.some((shown) => shown.id === col.id));
  const allSortableColumns = [...tableColumns, ...hiddenSortableColumns];

  const firstActiveQuestion = visibleDynamicColumns.find((col) => !col.catalogField && !col.retired);

  const renderMobileRow = (row: FormRecordRowResponse) => {
    const fields: ListCardField[] = [
      { label: t("forms:records.columns.submittedAtUtc"), value: <DateText value={row.submittedAtUtc} kind="dateTime" /> },
      { label: t("forms:records.columns.respondent"), value: formatRespondentCell(row.respondent, t) },
      row.respondent.kind === "Contact"
        ? { label: t("forms:records.columns.respondentKind"), value: formatCustomerCell("Contact") }
        : { label: t("forms:records.columns.companies"), value: formatCompaniesCell(row.companies) },
      ...(firstActiveQuestion
        ? [{ label: columnHeaderLabel(firstActiveQuestion), value: formatRecordCell(row, firstActiveQuestion, format, t) }]
        : []),
    ];
    return (
      <ListCard
        to={recordFullHref(id, row.id, location.search)}
        state={recordLinkState(row.displayNumber)}
        title={row.displayNumber}
        fields={fields}
      />
    );
  };

  // «Sin respuestas» sale de un resultado ya resuelto de un pedido sin filtros: una búsqueda borrada deja de contar enseguida,
  // pero el pedido sin ella sale después.
  const isTrulyEmptyForm = !view.hasAnyActiveFilter && !view.apiFilters && settledPage?.totalCount === 0;
  const searchOnlyActive = view.search.trim().length > 0 && !view.hasActiveNonSearchFilters;

  const emptyTitle = isTrulyEmptyForm
    ? t("forms:records.empty.all")
    : searchOnlyActive
      ? t("forms:records.empty.search")
      : t("forms:records.empty.filtered");

  const emptyAction = isTrulyEmptyForm
    ? undefined
    : searchOnlyActive
      ? <Button type="button" variant="outline" onClick={view.clearSearch}>{t("forms:records.empty.clearSearch")}</Button>
      : <Button type="button" variant="outline" onClick={view.clearAllFilters}>{t("common:filters.clearAll")}</Button>;

  const pageData = shownPage;
  const totalPages = pageData?.totalPages ?? (pageData ? Math.max(1, Math.ceil(pageData.totalCount / pageData.pageSize)) : undefined);
  const paginationProps: PaginationProps | undefined =
    pageData && pageData.totalCount > 0 && totalPages !== undefined
      ? {
          page: pageData.page,
          pageSize: pageData.pageSize,
          totalCount: pageData.totalCount,
          totalPages,
          hasPrevious: pageData.hasPrevious ?? pageData.page > 1,
          hasNext: pageData.hasNext ?? pageData.page < totalPages,
          onPageChange: view.setPage,
          onPageSizeChange: view.setPageSize,
          // Lo que se ve no es lo pedido (todavía no llega, o falló): desde ahí no se pide otra página.
          disabled: searchQuery.isPlaceholderData || previousPage !== undefined,
          label: t("forms:records.paginationLabel"),
        }
      : undefined;

  // 43: sin respuestas, «Exportar a Excel» queda grisado con su motivo. Una búsqueda ya resuelta con filas dice que las
  // hay, aunque el total de las facetas siga en el 0 de antes (un orden nuevo vuelve a buscar, pero no a contar).
  const settledHasRows = settledTotal !== undefined && settledTotal > 0;
  const exportEmpty = !settledHasRows && (unfilteredTotal === 0 || isTrulyEmptyForm);
  const exportDisabledReason = exportEmpty ? t("forms:records.export.emptyReason") : undefined;

  const phoneSubtitle = phoneSummary(isTrulyEmptyForm, filteredTotal);

  const initialError = searchQuery.isError && !shownPage ? searchQuery.error : null;

  // 226: el diálogo de exportar dice los filtros como los chips de la planilla, sin la ✕. La búsqueda, que no es un chip,
  // también filtra el Excel: va primero, con el nombre del buscador, para que nunca diga «Ninguno» filtrando.
  const appliedSearch = view.apiFilters?.search;
  const exportFilterLabels = [
    ...(appliedSearch ? [`${t("forms:records.filters.search")}: ${appliedSearch}`] : []),
    ...(selectedCompany ? [`${companyFilter.label}: ${companyOptions.find((opt) => opt.value === selectedCompany)?.label ?? selectedCompanyLabel ?? ""}`] : []),
    ...extraChips.map((chip) => chip.label),
  ];
  // «Solo las visibles» sigue a «Columnas»: las fijas que se ocultan y las preguntas que se ven (precisión 1).
  const exportVisibleKeys = columnChoices.filter((choice) => isColumnVisible(choice, view.columnDiff)).map((choice) => choice.id);

  const recordsContent = (
    <div className="flex flex-col gap-3 md:gap-3.5">
      {!isTrulyEmptyForm ? renderFilterBar({
        trailing: !phone ? (
          <ColumnsMenu
            columns={columnChoices}
            hidden={view.columnDiff}
            onHiddenChange={view.setColumnDiff}
          />
        ) : undefined,
        sort: {
          columns: allSortableColumns,
          value: view.sort,
          onChange: view.setSort,
        },
      }) : null}
      <Surface className="overflow-hidden" phoneFlush>
        <DataTable
          columns={tableColumns}
          mobileRow={renderMobileRow}
          rows={rows}
          rowKey={(row) => row.id}
          openRowKey={view.quickViewRecordId}
          isLoading={searchQuery.isPending}
          isFetching={searchQuery.isFetching && !searchQuery.isPending}
          error={initialError ? t("forms:records.loadError") : undefined}
          errorDescription={initialError ? apiErrorMessage(initialError, t) : undefined}
          failure={initialError}
          onRetry={() => {
            void searchQuery.refetch();
            void facetsTotalQuery.refetch();
          }}
          emptyTitle={emptyTitle}
          emptyAction={emptyAction}
          sort={view.sort}
          onSortChange={view.setSort}
        />
        {paginationProps ? <Pagination {...paginationProps} /> : null}
      </Surface>
      {!phone ? (
        <QuickView
          scopeKey={scopeKey}
          formId={id}
          recordId={view.quickViewRecordId}
          knownNumber={rows.find((row) => row.id === view.quickViewRecordId)?.displayNumber}
          currentSearch={location.search}
          apiSort={apiSort}
          apiFilters={view.apiFilters}
          onSelectRecord={view.setQuickViewRecordId}
          onClose={closeQuickView}
        />
      ) : null}
      {exportOpener && canExport ? (
        <ExportDialog
          formId={id}
          formName={columnsQuery.data.formName}
          total={settledTotal}
          counting={searchQuery.isFetching}
          filterLabels={exportFilterLabels}
          request={{ ...apiSort, ...(view.apiFilters ? { filters: view.apiFilters } : {}) }}
          visibleKeys={exportVisibleKeys}
          hasHiddenColumns={exportVisibleKeys.length < columnChoices.length}
          returnFocusTo={exportOpener.returnFocusTo}
          onClose={() => setExportOpener(null)}
        />
      ) : null}
    </div>
  );

  return (
    <Page
      title={formName}
      backTo={back}
      status={bandStatus}
      phoneSubtitle={phoneSubtitle}
      phoneBody="flush"
      actions={
        !phone && canExport ? (
          <Button
            type="button"
            variant="outline"
            disabledReason={exportDisabledReason}
            onClick={() => setExportOpener({ returnFocusTo: null })}
          >
            {t("forms:records.export.button")}
          </Button>
        ) : undefined
      }
      moreActions={
        phone && canExport
          ? {
              label: t("forms:form.moreActions", { name: columnsQuery.data.formName }),
              items: [
                {
                  label: t("forms:records.export.button"),
                  disabledReason: exportDisabledReason,
                  onSelect: (trigger) => setExportOpener({ returnFocusTo: trigger }),
                },
              ],
            }
          : undefined
      }
      tabs={createFormTabs(t, "records", handleTabChange, { records: recordsContent, dashboard: null, design: null }, tabsAccess)}
    />
  );
}
