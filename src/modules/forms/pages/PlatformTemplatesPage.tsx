import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import {
  fetchPlatformTemplateCounts, fetchPlatformTemplates, platformTemplateCategoryOptions, platformTemplateCountsQueryKey, platformTemplatesQueryKey,
  type PlatformTemplateRow, type PlatformTemplatesQuery,
} from "../api/platformTemplates";
import { NewTemplateDialog } from "../components/templates/NewTemplateDialog";
import { platformTemplatePath } from "../platformTemplateRegistration";

const filterKeys = ["state", "categoryId"] as const;
const states = ["draft", "published", "retired"] as const;
const sorts = ["name", "category", "state", "usedByCount", "lastPublishedAtUtc"] as const;
const sortValues = sorts.flatMap((column) => [column, `-${column}`] as const);
const all = "all";

export function PlatformTemplatesPage() {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const [creating, setCreating] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys, defaultSort: "name",
    toQuery: ({ sort, ...page }, selected): PlatformTemplatesQuery => ({
      ...page, sort: sortValues.find((value) => value === sort), state: states.find((value) => value === selected.state), CategoryId: selected.categoryId,
    }),
    queryKey: platformTemplatesQueryKey, queryFn: fetchPlatformTemplates, meta: { blocksView: true, silent: true },
  });
  const categoryOptions = useResourceOptions(platformTemplateCategoryOptions, categoryOpen);
  const countQuery = { search: query.search, CategoryId: query.CategoryId };
  const counts = useQuery({ queryKey: platformTemplateCountsQueryKey(countQuery),
    queryFn: ({ signal }) => fetchPlatformTemplateCounts(countQuery, signal), meta: { silent: true } });
  const rows = result.data?.items ?? [];
  const filtered = Boolean(query.search || query.state || query.CategoryId || pagination.search);
  const empty = !filtered && !result.isPlaceholderData && result.data?.totalCount === 0;

  const title = t("formsLibrary:title");
  const used = (row: PlatformTemplateRow) => row.usedByCount ? format.formatInteger(row.usedByCount) : <EmptyValue />;
  const status = (row: PlatformTemplateRow) => <StatusDot tone={row.state === "Published" ? "success" : "neutral"} label={t(`formsLibrary:states.${row.state}`)} />;
  const link = (row: PlatformTemplateRow) => <Link className="font-semibold text-[var(--marca-tx)] hover:underline"
    to={platformTemplatePath(row.id)}>{row.name}</Link>;
  const columns: Column<PlatformTemplateRow>[] = [
    { id: "name", header: t("formsLibrary:template"), type: "custom", sortable: true, mobile: "primary", cell: link },
    { id: "category", header: t("formsLibrary:category"), type: "text", sortable: true, value: (row) => row.category.name },
    { id: "state", header: t("formsLibrary:state"), type: "custom", sortable: true, sortAs: "status", cell: status },
    { id: "usedByCount", header: t("formsLibrary:usedBy"), type: "custom", sortable: true, sortAs: "number", cell: used },
    { id: "lastPublishedAtUtc", header: t("formsLibrary:lastPublished"), type: "dateTime", sortable: true, value: (row) => row.lastPublishedAtUtc },
  ];
  const summary = counts.data && !result.error && !result.isPending && !empty ? <>
    <span>{t("formsLibrary:total", countOf(format, counts.data.all))}</span><SublineSeparator />
    <span>{t("formsLibrary:published", countOf(format, counts.data.published))}</span>
  </> : undefined;

  return <Page title={title} summary={summary} phoneBody="flush" actions={phone ? undefined :
    <Button type="button" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden="true" />{t("formsLibrary:create")}</Button>}>
    <div className="flex flex-col gap-3">
      {empty && !phone ? null : <FilterBar label={title} screen={title}
        searchLabel={t("formsLibrary:search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
        sort={empty ? undefined : { columns, value: pagination.sort, onChange: pagination.setSort }}
        clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} filters={[
          { key: "state", label: t("formsLibrary:state"), menuLabel: t("formsLibrary:stateFilter"), value: query.state ?? "",
            active: Boolean(query.state), onChange: (value) => filters.setFilter("state", value === all ? undefined : value),
            options: [{ value: all, label: t("formsLibrary:allStates") }, ...states.map((value) => ({ value, label: t(`formsLibrary:stateFilters.${value}`) }))] },
          { key: "categoryId", label: t("formsLibrary:category"), menuLabel: t("formsLibrary:categoryFilter"),
            value: query.CategoryId ?? "", active: Boolean(query.CategoryId), onOpenChange: setCategoryOpen, remote: categoryOptions.remote,
            selectedLabel: categoryOptions.knownItems.find(({ id }) => id === query.CategoryId)?.name ?? rows.find(({ category }) => category.id === query.CategoryId)?.category.name,
            onChange: (value) => filters.setFilter("categoryId", value === all ? undefined : value),
            options: [{ value: all, label: t("formsLibrary:allCategories") }, ...categoryOptions.items.map(({ id, name }) => ({ value: id, label: name }))] },
        ]} />}
      <Surface phoneFlush>
        <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} sort={pagination.sort} onSortChange={pagination.setSort}
          mobileRow={(row) => <ListCard title={row.name} to={platformTemplatePath(row.id)} fields={[
            { label: t("formsLibrary:category"), value: row.category.name }, { label: t("formsLibrary:state"), value: status(row) },
            { label: t("formsLibrary:usedBy"), value: used(row) },
            { label: t("formsLibrary:lastPublished"), value: <DateText value={row.lastPublishedAtUtc} kind="dateTime" /> },
          ]} />}
          isLoading={result.isPending} isFetching={result.isFetching}
          error={result.error ? t("formsLibrary:loadError") : undefined} errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
          failure={result.error} onRetry={() => void result.refetch()} emptyTitle={t(filtered ? "formsLibrary:noMatches" : "formsLibrary:empty")}
          emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
        {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </div>
    {creating && !phone ? <NewTemplateDialog onClose={() => setCreating(false)} /> : null}
  </Page>;
}
