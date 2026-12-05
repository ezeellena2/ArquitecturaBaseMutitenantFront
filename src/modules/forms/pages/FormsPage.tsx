import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar, type FilterBarFilter } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import {
  fetchFormFilterCounts,
  fetchForms,
  fetchFormsOverview,
  formFilterCountsQueryKey,
  formsOverviewQueryKey,
  formsQueryKey,
  type FormsOverviewQuery,
  type FormsQuery,
} from "../api/forms";
import type { FormOverviewResponse, FormSummaryResponse } from "../api/types";
import { createFormColumns, createFormOverviewColumns, formOverviewPhoneRow, formPhoneRow } from "../columns";
import { canReadFormRecords, canReadForms, formsPath } from "../registration";

const formFilterKeys = ["status"] as const;
const overviewFilterKeys = [] as const;
const statusFilters = ["Published", "Drafts"] as const;
const allValue = "all";
const newFormPath = `${formsPath}/nuevo`;

const formsOnlySortFields = new Set(["name", "questionCount", "status", "updatedAtUtc"]);
const formsWithRecordsSortFields = new Set([
  "name",
  "status",
  "recordCount",
  "lastRecordNumber",
  "lastRecordAtUtc",
]);
const validOverviewSortFields = new Set([
  "name",
  "recordCount",
  "lastRecordNumber",
  "lastRecordAtUtc",
]);

function normalizeSort(sort: string | undefined, allowedFields: ReadonlySet<string>): string {
  if (!sort) return "name";
  const field = sort.startsWith("-") ? sort.slice(1) : sort;
  return allowedFields.has(field) ? sort : "name";
}

function FormsListLayout<TRow extends { id: string }>({
  summary,
  canDesign,
  columns,
  rows,
  mobileRow,
  sort,
  onSortChange,
  searchValue,
  onSearchChange,
  filterItems,
  filtered,
  emptyList,
  onClear,
  result,
  paginationProps,
}: {
  summary: string | undefined;
  canDesign: boolean;
  columns: readonly Column<TRow>[];
  rows: readonly TRow[];
  mobileRow: (row: TRow) => ReactNode;
  sort: string | undefined;
  onSortChange: (sort: string) => void;
  searchValue: string;
  onSearchChange: (search: string) => void;
  filterItems: readonly FilterBarFilter[];
  filtered: boolean;
  emptyList: boolean;
  onClear: () => void;
  result: Pick<UseQueryResult, "isPending" | "isFetching" | "error" | "refetch">;
  paginationProps: PaginationProps | undefined;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const { phone } = useAppChrome();

  return (
    <Page
      title={t("forms:nav.forms")}
      // Tablero FRM-Formularios «Cargando» y «Error»: sin resumen mientras la lista no llegó, aunque filter-counts respondiera.
      summary={result.isPending || result.error ? undefined : summary}
      phoneBody="flush"
      fab={canDesign ? { label: t("forms:forms.new"), to: newFormPath } : undefined}
      actions={
        canDesign ? (
          <Button asChild>
            <Link to={newFormPath}>
              <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
              {t("forms:forms.new")}
            </Link>
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 md:gap-3.5">
        {emptyList && !phone ? null : (
          <FilterBar
            sort={emptyList ? undefined : { columns, value: sort, onChange: onSortChange }}
            screen={t("forms:nav.forms")}
            label={t("forms:forms.filters.label")}
            searchLabel={t("forms:forms.filters.search")}
            searchValue={searchValue}
            onSearchChange={onSearchChange}
            filters={filterItems}
            clearLabel={t("common:actions.clearFilters")}
            onClear={onClear}
          />
        )}
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(form) => form.id}
            sort={sort}
            onSortChange={onSortChange}
            mobileRow={mobileRow}
            isLoading={result.isPending}
            isFetching={result.isFetching}
            error={result.error ? t("forms:forms.loadError") : undefined}
            errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
            failure={result.error}
            onRetry={() => { void result.refetch(); }}
            emptyTitle={filtered ? t("forms:forms.empty.filtered") : t("forms:forms.empty.all")}
            emptyAction={
              filtered ? (
                <Button type="button" variant="outline" onClick={onClear}>
                  {t("common:actions.clearFilters")}
                </Button>
              ) : undefined
            }
          />
          {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
        </Surface>
      </div>
    </Page>
  );
}

function FormsDefinitionsView({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const canDesign = me.effectivePermissions.organization.includes("forms.manage");
  const canReadRecords = canReadFormRecords(me);
  const allowedSortFields = canReadRecords ? formsWithRecordsSortFields : formsOnlySortFields;

  const { filters, pagination, query, result: forms, paginationProps } = usePagedQuery({
    filterKeys: formFilterKeys,
    defaultSort: "name",
    toQuery: (page, values): FormsQuery => ({
      ...page,
      sort: normalizeSort(page.sort, allowedSortFields),
      status: statusFilters.find((entry) => entry === values.status),
    }),
    queryKey: formsQueryKey,
    queryFn: fetchForms,
    meta: { silent: true, blocksView: true },
  });

  const counts = useQuery({
    queryKey: formFilterCountsQueryKey,
    queryFn: ({ signal }) => fetchFormFilterCounts(signal),
    meta: { silent: true },
  });

  const columns = createFormColumns(t, { canReadRecords });
  const effectiveSort = normalizeSort(pagination.sort, allowedSortFields);
  const filtered = Boolean(query.status || pagination.search);
  const emptyList = !filtered && !query.search && !forms.isPlaceholderData && forms.data?.totalCount === 0;
  const summary = counts.data
    ? counts.data.all === 0
      ? t("forms:forms.summaryEmpty")
      : t("forms:forms.summaryTotal", countOf(format, counts.data.all))
    : undefined;

  const statusFilter: FilterBarFilter = {
    key: "status",
    label: t("forms:forms.filters.status"),
    menuLabel: t("forms:forms.filters.statusMenu"),
    value: query.status ?? "",
    active: query.status !== undefined,
    onChange: (value: string) => filters.setFilter("status", value === allValue ? undefined : value),
    options: [
      { value: allValue, label: t("forms:forms.filters.allStatuses") },
      { value: "Published", label: t("forms:forms.filters.published") },
      { value: "Drafts", label: t("forms:forms.filters.drafts") },
    ],
  };

  return (
    <FormsListLayout<FormSummaryResponse>
      summary={summary}
      canDesign={canDesign}
      columns={columns}
      rows={forms.data?.items ?? []}
      mobileRow={(form) => formPhoneRow(form, t, { canReadRecords })}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[statusFilter]}
      filtered={filtered}
      emptyList={emptyList}
      onClear={filters.clear}
      result={forms}
      paginationProps={paginationProps}
    />
  );
}

function FormsOverviewView() {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();

  const { filters, pagination, query, result: overview, paginationProps } = usePagedQuery({
    filterKeys: overviewFilterKeys,
    defaultSort: "name",
    toQuery: (page): FormsOverviewQuery => ({
      ...page,
      sort: normalizeSort(page.sort, validOverviewSortFields),
    }),
    queryKey: formsOverviewQueryKey,
    queryFn: fetchFormsOverview,
    meta: { silent: true, blocksView: true },
  });

  const unfilteredTotal = useQuery({
    queryKey: formsOverviewQueryKey({ page: 1, pageSize: 10, sort: "name" }),
    queryFn: ({ signal }) => fetchFormsOverview({ page: 1, pageSize: 10, sort: "name" }, signal),
    enabled: Boolean(query.search),
    meta: { silent: true },
  });

  const columns = createFormOverviewColumns(t);
  const effectiveSort = normalizeSort(pagination.sort, validOverviewSortFields);
  const filtered = Boolean(pagination.search);
  const emptyList = !filtered && !query.search && !overview.isPlaceholderData && overview.data?.totalCount === 0;
  const totalActive =
    query.search || overview.isPlaceholderData ? unfilteredTotal.data?.totalCount : overview.data?.totalCount;
  const summary = totalActive !== undefined
    ? totalActive === 0
      ? t("forms:forms.summaryEmpty")
      : t("forms:forms.summaryActive", countOf(format, totalActive))
    : undefined;

  return (
    <FormsListLayout<FormOverviewResponse>
      summary={summary}
      canDesign={false}
      columns={columns}
      rows={overview.data?.items ?? []}
      mobileRow={(form) => formOverviewPhoneRow(form, t)}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[]}
      filtered={filtered}
      emptyList={emptyList}
      onClear={filters.clear}
      result={overview}
      paginationProps={paginationProps}
    />
  );
}

/**
 * Listado «Formularios» (tableros FRM-Formularios-15 y M-FRM-Formularios-15, E14 F2 y E15 F2):
 * con `forms.read` lee `GET /api/organization/forms` (+ `filter-counts`); quien solo tiene `formrecords.read`
 * lee `GET /api/organization/forms/overview` y su nombre abre «Respuestas» (275).
 */
export function FormsPage({ me }: ModuleContentProps) {
  return canReadForms(me) ? <FormsDefinitionsView me={me} /> : <FormsOverviewView />;
}
