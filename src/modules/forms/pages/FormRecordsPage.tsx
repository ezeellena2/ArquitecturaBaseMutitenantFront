import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { isColumnVisible } from "@/shared/hooks/useHiddenColumns";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import type { FilterBarSort } from "@/shared/ui/FilterBar";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { homeOf } from "@/tenancy/access";
import { fetchFormRecordNavigation, formRecordNavigationQueryKey } from "../api/records";
import { formRecordColumnChoices } from "../columns";
import { ExportDialog } from "../components/records/ExportDialog";
import { FormDashboard } from "../components/records/FormDashboard";
import { FormRecordsSheet } from "../components/records/FormRecordsSheet";
import { RecordsFilterBar } from "../components/records/RecordsFilterBar";
import { useFormRecordsData } from "../hooks/useFormRecordsData";
import { FormRecordScopeContext } from "../hooks/formRecordScope";
import { rememberRecordReturn, useFormRecordViewState } from "../hooks/useFormRecordViewState";
import { cachedFormSummary, createFormTabs, formTabPath, type FormTabKey } from "../lib/formTabs";
import {
  buildRecordCompanyFilter,
  buildRecordFilterChips,
  buildRecordFilterDimensions,
  selectedFilterLabel,
} from "../lib/recordFilterChips";
import { recordFullHref, recordLinkState, recordScopeKey } from "../lib/recordFilters";
import { isFileQuestion } from "../lib/values";
import { canCreateFormRecords, canManageFormRules, canReadFormRecords, canReadForms, formEntryPath, formsPath } from "../registration";

export function FormRecordsPage(props: Omit<FormRecordsShellProps, "activeTab">) {
  return <FormRecordsShell {...props} activeTab="records" />;
}

/** «Tablero» (`/org/formularios/:id/tablero`, F8): la misma pantalla, con los filtros de la planilla y su tablero. */
export function FormDashboardPage({ me }: ModuleContentProps) {
  return <FormRecordsShell me={me} activeTab="dashboard" />;
}

interface FormRecordsShellProps {
  me: ModuleContentProps["me"];
  activeTab: "records" | "dashboard";
  entryPanelOpen?: boolean;
  onOpenEntryPanel?: () => void;
  savedRecordId?: string | null;
  onSavedRecordHandled?: (recordId: string) => void;
}

/** Otro formulario en la misma ruta arranca de cero: sin las filas del anterior ni la búsqueda que esperaba su turno. */
function FormRecordsShell(props: FormRecordsShellProps) {
  const { id = "" } = useParams();
  const scope = canReadFormRecords(props.me) ? "all" : "own";
  return <FormRecordScopeContext value={scope}><FormRecordsView key={`${id}:${scope}`} {...props} /></FormRecordScopeContext>;
}

/**
 * «Respuestas» y «Tablero» de un formulario publicado (E15): la banda con su versión, las pestañas y, en las dos, la misma
 * barra de filtros (estado del módulo por formulario). Los datos salen de `useFormRecordsData`; la planilla la arma
 * `FormRecordsSheet` y el tablero, `FormDashboard`.
 */
function FormRecordsView({ me, activeTab, entryPanelOpen, onOpenEntryPanel, savedRecordId, onSavedRecordHandled }: FormRecordsShellProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const scope = useContext(FormRecordScopeContext);
  const scopeKey = recordScopeKey(me, scope);
  const view = useFormRecordViewState(scopeKey, id);
  const canExport = me.effectivePermissions.organization.includes("formrecords.export");
  const back = { to: formsPath, label: t("forms:form.backToList") };
  const cached = cachedFormSummary(queryClient, id, scope);

  const [filtersMenuOpen, setFiltersMenuOpen] = useState(false);
  const [companyOptionsOpen, setCompanyOptionsOpen] = useState(false);
  // «Exportar a Excel» abierto, con a quién vuelve el foco: el ⋮ de la banda en el teléfono, que se va con su hoja.
  const [exportOpener, setExportOpener] = useState<{ readonly returnFocusTo: HTMLElement | null } | null>(null);

  const data = useFormRecordsData({ scopeKey, formId: id, view, activeTab, filtersMenuOpen, companyOptionsOpen });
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

  const formName = columnsQuery.data.formName;
  const settledTotal = settledPage?.totalCount;
  const filteredTotal = searchQuery.data?.totalCount ?? null;
  // El total del formulario: el de las facetas o, si no llegó, el de un resultado ya resuelto de un pedido sin filtros.
  const unfilteredTotal = data.facetsTotalQuery.data?.total
    ?? (!view.apiFilters ? settledTotal : undefined)
    ?? cached.recordCount
    ?? null;

  const handleTabChange = (next: FormTabKey) => {
    if (next === activeTab) return;
    void navigate(`${formTabPath(id, next)}${next === "records" || next === "dashboard" ? view.publicSearch : ""}`);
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
      dimensions={buildRecordFilterDimensions(dynamicColumns, view, t, scope, columnsQuery.data.canLoad !== undefined)}
      facetsMap={facetsMap}
      facetsError={data.facetsQuery.isError}
      chips={chips}
      onFiltersMenuOpenChange={setFiltersMenuOpen}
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
    canReadForms: canReadForms(me),
    canReadRecords: true,
    canReadDashboard: scope === "all",
    canManageRules: canManageFormRules(me),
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
        toolbar={(trailing) => filterBar({ trailing })}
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
    ...(appliedSearch ? [`${t("forms:records.filters.search")}: ${appliedSearch}`] : []),
    ...(companyFilter.active ? [`${companyFilter.label}: ${selectedFilterLabel(companyFilter)}`] : []),
    ...chips.map((chip) => chip.label),
  ];
  // «Solo las visibles» sigue a «Columnas»: las fijas que se ocultan y las preguntas que se ven (precisión 1).
  const columnChoices = formRecordColumnChoices(dynamicColumns, t, scope);
  const exportVisibleKeys = columnChoices.filter((choice) => isColumnVisible(choice, view.columnDiff)).map((choice) => choice.id);
  const rowsBlock = dynamicColumns.find((column) => column.type === "Rows" && !column.retired)
    ?? dynamicColumns.find((column) => column.type === "Rows");

  const columns = columnsQuery.data;
  const canLoad = canCreateFormRecords(me) && !columns.deactivatedAtUtc ? columns.canLoad : undefined;
  const addLabel = t("forms:records.addResponse");
  const addHref = formEntryPath(id);

  const recordsContent = (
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
  );

  return (
    <Page
      title={formName}
      backTo={back}
      status={bandStatus}
      phoneSubtitle={phoneSummary(isTrulyEmptyForm, filteredTotal)}
      phoneBody="flush"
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
          {!phone && canLoad === true ? <Button type="button" disabled={entryPanelOpen} onClick={onOpenEntryPanel}>{addLabel}</Button> : null}
          {canLoad === false ? <Button disabledReason={t("forms:forms.reasons.entryOnlyCustomers")}>{addLabel}</Button> : null}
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
