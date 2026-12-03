import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { fetchFormFilterCounts, fetchForms, formFilterCountsQueryKey, formsQueryKey, type FormsQuery } from "../api/forms";
import { createFormColumns, formPhoneRow } from "../columns";
import { formsPath } from "../registration";

const formFilterKeys = ["status"] as const;
const statusFilters = ["Published", "Drafts"] as const;
const allValue = "all";
const newFormPath = `${formsPath}/nuevo`;

/**
 * Listado «Formularios» (tableros FRM-Formularios y M-FRM-Formularios, E14 F2): resumen con `{ all }` de `filter-counts`,
 * filtro «Estado» en `Picker` sin cantidades (262), orden desde cada columna y desde «Ordenar por» (264), y «Nuevo formulario»
 * visible solo con `forms.manage`. El nombre abre `/org/formularios/:id` en «Diseño» (275).
 */
export function FormsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const canDesign = me.effectivePermissions.organization.includes("forms.manage");

  const { filters, pagination, query, result: forms, paginationProps } = usePagedQuery({
    filterKeys: formFilterKeys,
    defaultSort: "name",
    toQuery: (page, values): FormsQuery => ({
      ...page,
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

  const columns = createFormColumns(t);
  const filtered = Boolean(query.status || pagination.search);
  const emptyList = !filtered && !query.search && !forms.isPlaceholderData && forms.data?.totalCount === 0;
  const summary = counts.data
    ? counts.data.all === 0
      ? t("forms:forms.summaryEmpty")
      : t("forms:forms.summaryTotal", countOf(format, counts.data.all))
    : undefined;

  const statusFilter = {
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
    <Page
      title={t("forms:nav.forms")}
      summary={summary}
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
            sort={emptyList ? undefined : { columns, value: pagination.sort, onChange: pagination.setSort }}
            screen={t("forms:nav.forms")}
            label={t("forms:forms.filters.label")}
            searchLabel={t("forms:forms.filters.search")}
            searchValue={pagination.search ?? ""}
            onSearchChange={pagination.setSearch}
            filters={[statusFilter]}
            clearLabel={t("common:actions.clearFilters")}
            onClear={filters.clear}
          />
        )}
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable
            columns={columns}
            rows={forms.data?.items ?? []}
            rowKey={(form) => form.id}
            sort={pagination.sort}
            onSortChange={pagination.setSort}
            mobileRow={(form) => formPhoneRow(form, t)}
            isLoading={forms.isPending}
            isFetching={forms.isFetching}
            error={forms.error ? t("forms:forms.loadError") : undefined}
            errorDescription={forms.error ? apiErrorMessage(forms.error, t) : undefined}
            failure={forms.error}
            onRetry={() => { void forms.refetch(); }}
            emptyTitle={filtered ? t("forms:forms.empty.filtered") : t("forms:forms.empty.all")}
            emptyAction={
              filtered ? (
                <Button type="button" variant="outline" onClick={filters.clear}>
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
