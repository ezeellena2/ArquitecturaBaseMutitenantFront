import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import {
  fetchPlatformTemplate, fetchPlatformTemplateCounts, fetchPlatformTemplates, platformTemplateCategoryOptions, platformTemplateCountsQueryKey,
  platformTemplateQueryKey, platformTemplatesQueryKey, platformTemplatesQueryRoot,
  type PlatformTemplateRow, type PlatformTemplatesQuery,
} from "../api/platformTemplates";
import { FormsIcon } from "../components/icons";
import { useLibraryTabs } from "../components/templates/libraryTabs";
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
  const client = useQueryClient();
  const navigate = useNavigate();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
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

  const origin = useListOrigin(result.isSuccess && !result.isPlaceholderData && !result.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["form-templates", query]), result.isFetching);
  const visible = rows.some(({ id }) => id === selection?.id);
  if (selection && !visible) close();

  const title = t("formsLibrary:title");
  const status = ({ state }: Pick<PlatformTemplateRow, "state">) =>
    <StatusDot tone={state === "Published" ? "success" : "neutral"} label={t(`formsLibrary:states.${state}`)} />;
  const show = (row: PlatformTemplateRow, trigger: HTMLElement | null) => open(row.id, trigger, rows.indexOf(row));
  const identity = (row: PlatformTemplateRow) => <CompactIdentity id={row.id} title={row.name} onOpen={(trigger) => show(row, trigger)}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-[0.5rem] bg-[var(--marca-t)] text-[var(--marca-tx)]"><FormsIcon className="size-4" /></span>} />;
  const actions = (row: PlatformTemplateRow) => <RowActions label={t("formsLibrary:catalogActions", { name: row.name })} title={row.name} actions={[
    { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Eye, onSelect: (trigger) => show(row, trigger) },
    { label: t("formsLibrary:open"), accessibleName: t("formsLibrary:open"), icon: ArrowRight,
      onSelect: () => { void navigate(platformTemplatePath(row.id), { state: origin(row.id) }); } },
  ]} />;
  const columns: Column<PlatformTemplateRow>[] = [
    { id: "name", header: t("formsLibrary:template"), type: "custom", sortable: true, mobile: "primary", cell: identity },
    { id: "state", header: t("formsLibrary:state"), type: "custom", sortable: true, sortAs: "status", cell: status },
    { id: "actions", header: t("formsLibrary:actions"), type: "actions", cell: actions },
  ];
  // Lo que salió de la fila se ve en la consulta y sigue ordenando la lista.
  const sortColumns = [...columns,
    { id: "category", header: t("formsLibrary:category"), type: "text" as const, sortable: true },
    { id: "usedByCount", header: t("formsLibrary:usedBy"), type: "integer" as const, sortable: true },
    { id: "lastPublishedAtUtc", header: t("formsLibrary:lastPublished"), type: "dateTime" as const, sortable: true },
  ];
  const summary = counts.data && !result.error && !result.isPending && !empty
    ? `${t("formsLibrary:total", countOf(format, counts.data.all))} · ${t("formsLibrary:published", countOf(format, counts.data.published))}` : t("formsLibrary:official");
  const create = phone ? undefined : <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)]"
    onClick={() => setCreating(true)}><Plus aria-hidden="true" className="size-3.5" />{t("formsLibrary:create")}</Button>;

  const list = <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
    {empty ? null : <FilterBar label={title} screen={title} phoneTools="compact" className="rounded-none border-0 md:p-4"
      searchLabel={t("formsLibrary:search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      sort={{ columns: sortColumns, value: pagination.sort, onChange: pagination.setSort }}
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
    <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id} sort={pagination.sort} onSortChange={pagination.setSort}
      openRowKey={selection?.id ?? null}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={status(row)} trailing={actions(row)} />}
      isLoading={result.isPending} isFetching={result.isFetching}
      error={result.error ? t("formsLibrary:loadError") : undefined} errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
      failure={result.error} onRetry={() => void result.refetch()} emptyTitle={t(filtered ? "formsLibrary:noMatches" : "formsLibrary:empty")}
      emptyAction={filtered ? <Button variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
    {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
  </Surface>;
  const tabs = useLibraryTabs("templates", list);

  return <>
    <Page title={title} summary={summary} phoneBody="gray" cover={{ leading: <FormsIcon className="size-5" /> }} actions={create} tabs={tabs} />
    {selection && visible ? <QuickDetail selection={selection} onClose={close} title={t("formsLibrary:templateDetail")}
      queryKey={platformTemplateQueryKey(selection.id)} fullRecord
      load={(signal) => fetchPlatformTemplate(selection.id, signal)} matches={(template) => template.id === selection.id}
      onMissing={() => client.invalidateQueries({ queryKey: platformTemplatesQueryRoot })}
      footer={(template) => <Button asChild variant="outline" className="min-h-11"><Link to={platformTemplatePath(template.id)} state={origin(template.id)}>{t("formsLibrary:open")}</Link></Button>}>
      {(template) => {
        const publishedAt = template.lastPublishedAtUtc ?? template.publishedVersion?.publishedAtUtc;
        return <DetailGrid layout="summary" items={[
        { key: "name", label: t("formsLibrary:template"), value: template.draft.name },
        { key: "category", label: t("formsLibrary:category"), value: template.category.name },
        { key: "state", label: t("formsLibrary:state"), value: status(template) },
        { key: "used", label: t("formsLibrary:usedBy"), value: format.formatInteger(template.usedByCount) },
        { key: "published", label: t("formsLibrary:lastPublished"), value: publishedAt
          ? <DateText value={publishedAt} kind="dateTime" /> : t("formsLibrary:noPublication") },
        ]} />;
      }}
    </QuickDetail> : null}
    {creating && !phone ? <NewTemplateDialog onClose={() => setCreating(false)} /> : null}
  </>;
}
