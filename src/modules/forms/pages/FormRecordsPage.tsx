import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { isColumnVisible } from "@/shared/hooks/useHiddenColumns";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import type { FilterBarSort } from "@/shared/ui/FilterBar";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { homeOf } from "@/tenancy/access";
import {
  fetchFormRecordColumns, fetchFormRecordFacets, fetchFormRecordNavigation, formRecordColumnsQueryKey, formRecordFacetsQueryKey, formRecordNavigationQueryKey,
} from "../api/records";
import { fetchFormApprovals, formApprovalsQueryKey, formApprovalsQueryRoot } from "../api/workflow";
import type { PagedPendingFormApprovals } from "../api/types";
import { formRecordColumnChoices, recordWorkflowColumns } from "../components/records/columns";
import { ExportDialog } from "../components/records/ExportDialog";
import { ApprovalQueue } from "../components/records/ApprovalQueue";
import { FormDashboard } from "../components/records/FormDashboard";
import { FormRecordsSheet } from "../components/records/FormRecordsSheet";
import { RecordsFilterBar } from "../components/records/RecordsFilterBar";
import { useFormRecordsData } from "../hooks/useFormRecordsData";
import { FormRecordScopeContext, FormRecordWriteScopeContext } from "../hooks/formRecordScope";
import { rememberRecordReturn, useFormRecordViewState } from "../hooks/useFormRecordViewState";
import { cachedFormSummary, createFormTabs, formRecordHeader, formTabPath, type FormTabKey } from "../lib/formTabs";
import {
  buildRecordCompanyFilter,
  buildRecordFilterChips,
  buildRecordFilterDimensions,
} from "../lib/recordFilterChips";
import { useFolderBreadcrumb, type FolderRouteState } from "../lib/folderNavigation";
import { recordFullHref, recordLinkState, recordScopeKey } from "../lib/recordFilters";
import { isFileQuestion } from "../lib/values";
import { canCreateFormRecords, canDecideFormApprovals, canManageFormRules, canManageFormSuggestions, canReadFormRecords, canReadForms, formEntryPath, formsPath } from "../registration";

export function FormRecordsPage(props: Omit<FormRecordsShellProps, "activeTab">) {
  return <FormRecordsShell {...props} activeTab="records" />;
}

/** «Tablero» (`/org/formularios/:id/tablero`, F8): la misma pantalla, con los filtros de la planilla y su tablero. */
export function FormDashboardPage({ me }: ModuleContentProps) {
  const folder = useFolderBreadcrumb();
  return <FormRecordsShell me={me} activeTab="dashboard" folder={folder} />;
}

interface FormRecordsShellProps {
  me: ModuleContentProps["me"];
  activeTab: "records" | "dashboard";
  folder?: FolderRouteState;
  entryPanelOpen?: boolean;
  onOpenEntryPanel?: () => void;
  savedRecordId?: string | null;
  onSavedRecordHandled?: (recordId: string) => void;
}

const noApprovalFilters = [] as const;

/** Otro formulario en la misma ruta arranca de cero: sin las filas del anterior ni la búsqueda que esperaba su turno. */
function FormRecordsShell(props: FormRecordsShellProps) {
  const { id = "" } = useParams();
  const scope = canReadFormRecords(props.me) ? "all" : "own";
  const writeScope = props.me.effectivePermissions.organization.includes("formrecords.correct") ? "all" : "own";
  return <FormRecordScopeContext value={scope}><FormRecordWriteScopeContext value={writeScope}>
    {/* Perder solo la decisión no desmonta la planilla ni una corrección en curso. El alcance de lectura sí la reinicia. */}
    {props.activeTab === "records"
      ? <WorkflowRecords key={`${id}:${scope}`} formId={id} {...props} />
      : <FormRecordsView key={`${id}:${scope}`} {...props} />}
  </FormRecordWriteScopeContext></FormRecordScopeContext>;
}

function WorkflowRecords({ formId, ...props }: FormRecordsShellProps & { formId: string }) {
  const { me, entryPanelOpen } = props;
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const update = useQueryUpdate();
  const canRead = canReadFormRecords(me);
  const canReadOwn = canCreateFormRecords(me);
  const canBrowse = canRead || canReadOwn;
  const canDesign = canReadForms(me);
  const canResolve = canRead && canManageFormRules(me);
  const canDecide = canDecideFormApprovals(me);
  const scope = canRead ? "all" : "own";
  const requested = params.get("vista");
  const taskId = requested === "por-aprobar" ? params.get("respuesta") : null;
  const openFirst = requested === "por-aprobar" && params.get("abrir") === "primera";
  const { result, paginationProps } = usePagedQuery({
    filterKeys: noApprovalFilters, prefix: "aprobaciones-",
    toQuery: ({ page, pageSize }) => ({ page, pageSize }),
    queryKey: (query) => formApprovalsQueryKey(formId, query),
    queryFn: (query) => fetchFormApprovals(formId, query),
    enabled: canDecide && Boolean(formId), meta: { silent: true },
  });
  const columns = useQuery({
    queryKey: formRecordColumnsQueryKey(formId, scope),
    queryFn: ({ signal }) => fetchFormRecordColumns(formId, signal, scope),
    enabled: canBrowse && (canDecide || canResolve) && Boolean(formId),
    meta: { silent: true },
  });
  const cached = cachedFormSummary(queryClient, formId, scope);
  const pendingName = queryClient.getQueriesData<PagedPendingFormApprovals>({ queryKey: [...formApprovalsQueryRoot, "pending"] })
    .flatMap(([, page]) => page?.items ?? []).find((form) => form.id === formId)?.name;
  const total = result.data?.totalCount ?? 0;
  const unresolved = columns.data?.unresolvedActionCount ?? 0;
  const showResolve = canResolve && (unresolved > 0 || requested === "por-resolver");
  const explicitTask = params.has("respuesta") && requested !== "por-aprobar";
  const [defaultView, setDefaultView] = useState<"por-aprobar" | "todas" | null>(null);
  if (defaultView === null && canDecide && canBrowse && (!result.isPending || entryPanelOpen || props.savedRecordId)) {
    setDefaultView(total > 0 && !entryPanelOpen && !props.savedRecordId ? "por-aprobar" : "todas");
  }
  const defaultQueue = !requested && !explicitTask && defaultView === "por-aprobar";
  const queue = canDecide && (!canBrowse || requested === "por-aprobar" || defaultQueue);
  const recordTotal = useQuery({
    queryKey: formRecordFacetsQueryKey(formId, { dimensions: [] }, scope),
    queryFn: ({ signal }) => fetchFormRecordFacets(formId, { dimensions: [] }, signal, scope),
    enabled: queue && canRead && columns.data?.activeVersionNumber != null,
    meta: { silent: true },
  });
  const recordCount = canRead ? recordTotal.data?.total ?? cached.recordCount : undefined;
  const needsDefault = canDecide && canBrowse && !requested && !explicitTask && defaultView === null;
  const resolve = showResolve && requested === "por-resolver";
  const name = columns.data?.formName ?? cached.name ?? pendingName;
  const changeView = (view: "por-aprobar" | "por-resolver" | "todas") => update({ vista: view, respuesta: undefined, abrir: undefined });
  // El rótulo y su cantidad van como un solo texto: si no entran, la cantidad baja entera en vez de partirse.
  const withCount = (label: string, count: number) => <>{label}{" "}<span className="whitespace-nowrap">{`(${format.formatInteger(count)})`}</span></>;
  const views = canBrowse && (canDecide || showResolve) ? (
    <SegmentedControl fullWidth aria-label={t("forms:approval.views")} options={[
      ...(canDecide ? [{ key: "pending", label: withCount(t("forms:approval.pending"), total),
        pressed: queue, onSelect: () => changeView("por-aprobar") }] : []),
      ...(showResolve ? [{ key: "unresolved", label: withCount(t("forms:approval.unresolved"), unresolved),
        pressed: resolve, onSelect: () => changeView("por-resolver") }] : []),
      { key: "all", label: t("forms:approval.all"), pressed: !queue && !resolve, onSelect: () => changeView("todas") },
    ]} />
  ) : null;

  if (needsDefault) return <Page title={name ?? t("forms:form.screen")} backTo={{ to: formsPath, label: t("forms:form.backToList") }}
    {...formRecordHeader(t, format, columns.data, undefined)}>
    <FormSkeleton zones={1} />
  </Page>;
  if (queue) return <ApprovalQueue formId={formId} formName={name} canRead={canRead} scopeKey={recordScopeKey(me, scope)}
    taskId={taskId} openFirst={openFirst} query={result} pagination={paginationProps} views={views} recordCount={recordCount}
    recordColumns={canRead ? columns.data : undefined}
    onSelect={(next) => update({ vista: "por-aprobar", respuesta: next ?? undefined, abrir: undefined })}
    tabs={(content) => canBrowse || canDesign || canManageFormRules(me)
      ? createFormTabs(t, "records", (next) => void navigate(formTabPath(formId, next), { state: props.folder }), { records: content }, {
        canReadForms: canDesign, canReadRecords: true, canReadDashboard: canRead, hasPublishedVersion: true,
        canManageRules: canManageFormRules(me), canManageSuggestions: canManageFormSuggestions(me), recordCount,
      })
      : undefined} />;
  return <FormRecordsView {...props} views={views} unresolvedOnly={resolve} />;
}

/**
 * «Respuestas» y «Tablero» de un formulario publicado (E15): la banda con su versión, las pestañas y, en las dos, la misma
 * barra de filtros (estado del módulo por formulario). Los datos salen de `useFormRecordsData`; la planilla la arma
 * `FormRecordsSheet` y el tablero, `FormDashboard`.
 */
function FormRecordsView({ me, activeTab, folder, entryPanelOpen, onOpenEntryPanel, savedRecordId, onSavedRecordHandled, views, unresolvedOnly = false }: FormRecordsShellProps & {
  views?: ReactNode;
  unresolvedOnly?: boolean;
}) {
  const { id = "" } = useParams();
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const scope = useContext(FormRecordScopeContext);
  const scopeKey = recordScopeKey(me, scope);
  const view = useFormRecordViewState(scopeKey, id, unresolvedOnly);
  const canExport = me.effectivePermissions.organization.includes("formrecords.export");
  const back = { to: formsPath, label: t("forms:form.backToList") };
  const cached = cachedFormSummary(queryClient, id, scope);

  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [activeFacet, setActiveFacet] = useState<string>();
  const [companyOptionsOpen, setCompanyOptionsOpen] = useState(false);
  // «Exportar a Excel» abierto, con a quién vuelve el foco: el ⋮ de la banda en el teléfono, que se va con su hoja.
  const [exportOpener, setExportOpener] = useState<{ readonly returnFocusTo: HTMLElement | null } | null>(null);

  const data = useFormRecordsData({ scopeKey, formId: id, view, activeTab, filtersMenuOpen, companyOptionsOpen, activeFacet });
  const { columnsQuery, dynamicColumns, activeVersionNumber, facetsMap, searchQuery, settledPage } = data;
  const savedNavigationRequest = { ...data.apiSort, filters: view.apiFilters };
  const savedNavigation = useQuery({
    queryKey: formRecordNavigationQueryKey(id, savedRecordId ?? "", savedNavigationRequest, scope),
    queryFn: ({ signal }) => fetchFormRecordNavigation(id, savedRecordId ?? "", savedNavigationRequest, signal, scope),
    enabled: Boolean(savedRecordId && columnsQuery.data) && activeTab === "records",
    meta: { silent: true },
  });
  const returnToSavedRecord = useEffectEvent((recordId: string) => {
    if (savedNavigation.data) {
      rememberRecordReturn(scopeKey, id, recordId, savedNavigation.data.position);
    } else if (isNotFoundError(savedNavigation.error)) {
      if (entryPanelOpen) return;
      view.setQuickViewRecordId(recordId);
    }
    onSavedRecordHandled?.(recordId);
  });
  useEffect(() => {
    if (savedRecordId && (savedNavigation.isSuccess || savedNavigation.isError)) returnToSavedRecord(savedRecordId);
  }, [savedRecordId, savedNavigation.isSuccess, savedNavigation.isError, entryPanelOpen]);

  useBreadcrumbLeaf(data.forbiddenError ? undefined : columnsQuery.data?.formName ?? cached.name);

  if (data.forbiddenError) {
    return null;
  }

  // M-FRM-Respuestas: en el teléfono no hay vista rápida; un enlace con `?respuesta=` abre la respuesta en su pantalla.
  if (phone && view.quickViewRecordId) {
    return <Navigate replace to={recordFullHref(id, view.quickViewRecordId, location.search)} state={recordLinkState()} />;
  }

  if (!id || (!columnsQuery.isPending && !columnsQuery.data && isNotFoundError(columnsQuery.error))) {
    return <NotFoundPage homePath={homeOf("business")} back={back} />;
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
      <Page title={cached.name ?? t("forms:form.screen")} backTo={back} {...formRecordHeader(t, format, undefined, undefined)}>
        <FormSkeleton zones={1} />
      </Page>
    );
  }

  if (activeVersionNumber == null) {
    return <NotFoundPage homePath={homeOf("business")} back={back} />;
  }

  const columns = columnsQuery.data;
  const formName = columns.formName;
  const settledTotal = settledPage?.totalCount;
  const filteredTotal = searchQuery.data?.totalCount ?? null;
  // El total del formulario: el de las facetas o, si no llegó, el de un resultado ya resuelto de un pedido sin filtros.
  const unfilteredTotal = data.facetsTotalQuery.data?.total
    ?? (!view.apiFilters ? settledTotal : undefined)
    ?? cached.recordCount
    ?? null;

  const handleTabChange = (next: FormTabKey) => {
    if (next === activeTab) return;
    void navigate(`${formTabPath(id, next)}${next === "records" || next === "dashboard" ? view.publicSearch : ""}`, { state: folder });
  };

  const companyOptions = data.companyOptions;
  const companyFilter = { ...buildRecordCompanyFilter({
    options: data.companyRemote ? companyOptions.items : (data.companyFacet?.options ?? []),
    knownOptions: companyOptions.knownItems,
    remote: data.companyRemote ? companyOptions.remote : undefined,
    view,
    t,
  }), onOpenChange: setCompanyOptionsOpen };
  const chips = buildRecordFilterChips({ columns: dynamicColumns, view, facetsMap, format, t });
  const filterBar = ({ trailing, sort }: { readonly trailing?: ReactNode; readonly sort?: FilterBarSort }) => (
    <RecordsFilterBar
      formId={id}
      columns={columnsQuery.data}
      view={view}
      companyFilter={companyFilter}
      dimensions={buildRecordFilterDimensions(dynamicColumns, view, t, scope, columnsQuery.data.canLoad !== undefined, columnsQuery.data.approvals ?? false)}
      facetsMap={facetsMap}
      facetsError={data.facetsQuery.isError}
      chips={chips}
      onFiltersMenuOpenChange={setFiltersMenuOpen}
      onActiveFacet={setActiveFacet}
      trailing={trailing}
      sort={sort}
    />
  );

  // El resumen de la banda: cuántas hay, cuántas de cuántas con filtros, o «Sin respuestas».
  const recordSummary = (emptyForm: boolean, shown: number | null) => emptyForm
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
    canReadForms: canReadForms(me),
    canReadRecords: true,
    canReadDashboard: scope === "all",
    canManageRules: canManageFormRules(me),
    canManageSuggestions: canManageFormSuggestions(me),
    hasPublishedVersion: true,
    recordCount: unfilteredTotal,
  };

  if (activeTab === "dashboard") {
    return (
      <FormDashboard
        formId={id}
        filters={view.apiFilters}
        filtered={view.hasAnyActiveFilter}
        onClearFilters={view.clearAllFilters}
        toolbar={(trailing) => filterBar({ trailing })}
        frame={({ content, actions, total }) => (
          <Page
            title={formName}
            backTo={back}
            {...formRecordHeader(t, format, columns, recordSummary(!view.hasAnyActiveFilter && total === 0, total))}
            phoneBody="gray"
            actions={actions}
            tabs={createFormTabs(t, "dashboard", handleTabChange, { records: null, dashboard: content, design: null }, tabsAccess)}
          />
        )}
      />
    );
  }

  // «Sin respuestas» sale de un resultado ya resuelto de un pedido sin filtros: una búsqueda borrada deja de contar enseguida,
  // pero el pedido sin ella sale después.
  const isTrulyEmptyForm = !view.hasAnyActiveFilter && !view.apiFilters && settledPage?.totalCount === 0;

  // 43: sin respuestas, «Exportar a Excel» queda grisado con su motivo. Una búsqueda ya resuelta con filas dice que las
  // hay, aunque el total de las facetas siga en el 0 de antes (un orden nuevo vuelve a buscar, pero no a contar).
  const settledHasRows = settledTotal !== undefined && settledTotal > 0;
  const exportEmpty = !settledHasRows && (unfilteredTotal === 0 || isTrulyEmptyForm);
  const exportDisabledReason = exportEmpty ? t("forms:records.export.emptyReason") : undefined;

  // 226: el diálogo de exportar dice los filtros como los chips de la planilla, sin la ✕. La búsqueda, que no es un chip,
  // también filtra el Excel: va primero, con el nombre del buscador, para que nunca diga «Ninguno» filtrando.
  const appliedSearch = view.apiFilters?.search;
  const exportFilterLabels = [
    ...(unresolvedOnly ? [t("forms:approval.unresolved")] : []),
    ...(appliedSearch ? [`${t("forms:records.filters.search")}: ${appliedSearch}`] : []),
    ...(companyFilter.selectedOptions ?? []).map((item) => `${companyFilter.label}: ${item.label}`),
    ...chips.map((chip) => chip.label),
  ];
  // «Solo las visibles» sigue a «Columnas»: las fijas que se ocultan y las preguntas que se ven (precisión 1).
  const workflow = recordWorkflowColumns(columnsQuery.data.approvals === true, unresolvedOnly, (searchQuery.data ?? data.previousPage)?.items ?? []);
  const columnChoices = formRecordColumnChoices(dynamicColumns, t, scope, workflow);
  const exportVisibleKeys = columnChoices.filter((choice) => isColumnVisible(choice, view.columnDiff)).map((choice) => choice.id);
  const rowsBlock = dynamicColumns.find((column) => column.type === "Rows" && !column.retired)
    ?? dynamicColumns.find((column) => column.type === "Rows");

  const canLoad = canCreateFormRecords(me) && !columns.deactivatedAtUtc ? columns.canLoad : undefined;
  const addLabel = t("forms:records.addResponse");
  const addHref = formEntryPath(id);

  const recordsContent = <>
    {views ? <div className="px-3 pt-3 md:w-105 md:max-w-full md:px-0 md:pt-0 md:pb-3">{views}</div> : null}
    <FormRecordsSheet
      formId={id}
      scopeKey={scopeKey}
      view={view}
      data={data}
      columnChoices={columnChoices}
      emptyForm={isTrulyEmptyForm}
      suppressQuickView={entryPanelOpen}
      filterBar={filterBar}
    >
      {exportOpener && canExport ? (
        <ExportDialog
          formId={id}
          formName={formName}
          total={settledTotal}
          counting={searchQuery.isFetching}
          filterLabels={exportFilterLabels}
          request={{ ...data.apiSort, ...(view.apiFilters ? { filters: view.apiFilters } : {}) }}
          visibleKeys={exportVisibleKeys}
          hasHiddenColumns={exportVisibleKeys.length < columnChoices.length}
          fileColumnKeys={dynamicColumns.filter((column) => isFileQuestion(column.type)).map((column) => column.key)}
          rowsBlock={rowsBlock}
          returnFocusTo={exportOpener.returnFocusTo}
          onClose={() => setExportOpener(null)}
        />
      ) : null}
    </FormRecordsSheet>
  </>;

  return (
    <Page
      title={formName}
      backTo={back}
      {...formRecordHeader(t, format, columns, recordSummary(isTrulyEmptyForm, filteredTotal))}
      phoneBody="gray"
      fab={phone && canLoad === true ? { label: addLabel, to: addHref } : undefined}
      actions={(!phone && (canExport || canLoad === true)) || canLoad === false ? (
        <>
          {!phone && canExport ? (
          <Button
            type="button"
            variant="outline"
            disabledReason={exportDisabledReason}
            onClick={() => setExportOpener({ returnFocusTo: null })}
          >
            {t("forms:records.export.button")}
          </Button>
          ) : null}
          {!phone && canLoad === true ? <Button type="button" variant="outline" className="text-[var(--marca-tx)]" disabled={entryPanelOpen} onClick={onOpenEntryPanel}>{addLabel}</Button> : null}
          {canLoad === false ? <Button variant={phone ? "default" : "outline"} disabledReason={t("forms:forms.reasons.entryOnlyCustomers")}>{addLabel}</Button> : null}
        </>
      ) : undefined}
      moreActions={
        phone && canExport
          ? {
              label: t("forms:form.moreActions", { name: formName }),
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
