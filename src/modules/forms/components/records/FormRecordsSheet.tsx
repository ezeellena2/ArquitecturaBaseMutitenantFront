import { useCallback, useContext, useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import type { ColumnChoice } from "@/shared/hooks/useHiddenColumns";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ColumnsMenu } from "@/shared/ui/ColumnsMenu";
import { DataTable } from "@/shared/ui/DataTable";
import type { FilterBarSort } from "@/shared/ui/FilterBar";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { createFormRecordColumns, formRecordPhoneRow, formRecordSortColumns, recordWorkflowColumns, visibleRecordQuestionColumns } from "../../columns";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import type { FormRecordsData } from "../../hooks/useFormRecordsData";
import type { FormRecordViewState } from "../../hooks/useFormRecordViewState";
import { isFileQuestion } from "../../lib/values";
import { formRecordFullPath } from "../../registration";
import { QuickView } from "./QuickView";

export interface FormRecordsSheetProps {
  readonly formId: string;
  readonly scopeKey: string;
  readonly view: FormRecordViewState;
  readonly data: FormRecordsData;
  readonly columnChoices: readonly ColumnChoice[];
  /** El formulario no tiene respuestas (con un resultado sin filtros ya resuelto): sin barra de filtros. */
  readonly emptyForm: boolean;
  readonly suppressQuickView?: boolean;
  readonly filterBar: (parts: { readonly trailing?: ReactNode; readonly sort: FilterBarSort }) => ReactNode;
  /** El diálogo de exportar, que va con la planilla. */
  readonly children?: ReactNode;
}

/**
 * La pestaña «Respuestas» (FRM-Respuestas y M-FRM-Respuestas): la barra de filtros con «Columnas» y «Ordenar por», la tabla
 * con su paginador (en el teléfono, tarjetas que abren la pantalla completa) y la vista rápida.
 * - Mientras relee, la tabla queda atenuada; si falla una página nueva, siguen las filas de antes con el paginador quieto.
 * - «Volver» desde la pantalla completa enfoca la fila de la respuesta que se estaba leyendo cuando llega su página y la
 *   tabla deja de releer (mientras relee, la tabla queda inerte y no toma el foco). En el teléfono, la tarjeta que la abre.
 */
export function FormRecordsSheet({ formId, scopeKey, view, data, columnChoices, emptyForm, suppressQuickView, filterBar, children }: FormRecordsSheetProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const location = useLocation();
  const scope = useContext(FormRecordScopeContext);
  const { searchQuery, settledPage, previousPage, dynamicColumns, apiSort } = data;
  const shownPage = searchQuery.data ?? previousPage;
  const rows = shownPage?.items ?? [];
  const workflow = recordWorkflowColumns(data.columnsQuery.data?.approvals === true, view.unresolvedOnly, rows);

  const { focusedRecordId, clearFocusedRecord, setQuickViewRecordId } = view;
  const rowsSettled = settledPage !== undefined && !searchQuery.isFetching;
  useEffect(() => {
    if (!focusedRecordId || !rowsSettled) return;
    const row = document.querySelector<HTMLElement>(`[data-record-link="${CSS.escape(focusedRecordId)}"]`)
      ?? document.querySelector<HTMLElement>(`a[href^="${CSS.escape(formRecordFullPath(formId, focusedRecordId))}"]`);
    row?.focus();
    clearFocusedRecord();
  }, [focusedRecordId, rowsSettled, formId, clearFocusedRecord]);
  const closeQuickView = useCallback(() => setQuickViewRecordId(null), [setQuickViewRecordId]);

  const tableColumns = createFormRecordColumns({
    formId,
    scopeKey,
    scope,
    currentSearch: location.search,
    columns: dynamicColumns,
    columnDiff: view.columnDiff,
    hasCustomerOnPage: rows.some((row) => row.respondent.kind === "Contact"),
    workflow,
    format,
    t,
  });
  const sortColumns = formRecordSortColumns({ tableColumns, columns: dynamicColumns, sort: view.sort, workflow, t });
  const showChannel = tableColumns.some(({ id }) => id === "channel");
  const visibleQuestions = visibleRecordQuestionColumns(dynamicColumns, view.columnDiff)
    .filter((col) => !col.catalogField && !col.retired && !isFileQuestion(col.type));
  const hasLogicColumns = dynamicColumns.some((column) => column.type === "Rows" || column.type === "Calculation");
  const phoneQuestions = hasLogicColumns
    ? visibleQuestions.filter((column) => column.type !== "LongText")
    : visibleQuestions.slice(0, 1);

  const searchOnlyActive = view.search.trim().length > 0 && !view.hasActiveNonSearchFilters;
  const unresolvedWithoutFilters = view.unresolvedOnly && !view.hasActiveUserFilters;
  const emptyTitle = emptyForm
    ? t("forms:records.empty.all")
    : unresolvedWithoutFilters ? t("forms:approval.noUnresolved")
    : searchOnlyActive
      ? t("forms:records.empty.search")
      : t("forms:records.empty.filtered");
  const emptyAction = emptyForm || unresolvedWithoutFilters
    ? undefined
    : searchOnlyActive
      ? <Button type="button" variant="outline" onClick={view.clearSearch}>{t("forms:records.empty.clearSearch")}</Button>
      : <Button type="button" variant="outline" onClick={view.clearAllFilters}>{t("common:filters.clearAll")}</Button>;

  const totalPages = shownPage?.totalPages ?? (shownPage ? Math.max(1, Math.ceil(shownPage.totalCount / shownPage.pageSize)) : undefined);
  const pagination: PaginationProps | undefined = shownPage && shownPage.totalCount > 0 && totalPages !== undefined
    ? {
        page: shownPage.page,
        pageSize: shownPage.pageSize,
        totalCount: shownPage.totalCount,
        totalPages,
        hasPrevious: shownPage.hasPrevious ?? shownPage.page > 1,
        hasNext: shownPage.hasNext ?? shownPage.page < totalPages,
        onPageChange: view.setPage,
        onPageSizeChange: view.setPageSize,
        // Lo que se ve no es lo pedido (todavía no llega, o falló): desde ahí no se pide otra página.
        disabled: searchQuery.isPlaceholderData || previousPage !== undefined,
        label: t("forms:records.paginationLabel"),
      }
    : undefined;

  const initialError = searchQuery.isError && !shownPage ? searchQuery.error : null;

  return (
    <div className="flex flex-col gap-3 md:gap-3.5">
      {!emptyForm ? filterBar({
        trailing: !phone ? <ColumnsMenu columns={columnChoices} hidden={view.columnDiff} onHiddenChange={view.setColumnDiff} /> : undefined,
        sort: { columns: sortColumns, value: view.sort, onChange: view.setSort },
      }) : null}
      <Surface className="overflow-hidden" phoneFlush>
        <DataTable
          columns={tableColumns}
          mobileRow={(row) => formRecordPhoneRow(row, { formId, scope, currentSearch: location.search, questions: phoneQuestions, showChannel,
            workflow, columnDiff: view.columnDiff, format, t })}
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
            void data.facetsTotalQuery.refetch();
          }}
          emptyTitle={emptyTitle}
          emptyAction={emptyAction}
          sort={view.sort}
          onSortChange={view.setSort}
        />
        {pagination ? <Pagination {...pagination} /> : null}
      </Surface>
      {!phone ? (
        <QuickView
          scopeKey={scopeKey}
          formId={formId}
          recordId={suppressQuickView ? null : view.quickViewRecordId}
          knownNumber={rows.find((row) => row.id === view.quickViewRecordId)?.displayNumber}
          currentSearch={location.search}
          apiSort={apiSort}
          apiFilters={view.apiFilters}
          onSelectRecord={view.setQuickViewRecordId}
          onClose={closeQuickView}
        />
      ) : null}
      {children}
    </div>
  );
}
