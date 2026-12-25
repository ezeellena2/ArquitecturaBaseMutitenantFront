import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CopyPlus, Eye, FileText, FolderOpen } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage, isNotFoundError, toastActionError } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FilterBar } from "@/shared/ui/FilterBar";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { EnumText } from "@/shared/ui/format/EnumText";
import { NumberText } from "@/shared/ui/format/NumberText";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { toastError } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { fetchTemplate, fetchTemplates, templateCategoryOptions, templateQueryKey, templatesQueryKey, templatesQueryRoot, type FormLibraryDetail,
  type FormLibraryItem, type TemplateListQuery } from "../api/templates";
import { compactRow, createTemplateColumns, templateIdentity } from "../columns";
import { TemplateUsage } from "../components/templates/TemplateUsage";
import { UseTemplateDialog } from "../components/templates/UseTemplateDialog";
import { templateLibraryDetailPath } from "../registration";

const filterKeys = ["category"] as const;
const all = "all";

interface TemplateToUse { readonly id: string; readonly trigger: HTMLElement | null }

/**
 * La biblioteca de la organización (LC4-V4A-Biblioteca): cada plantilla con su categoría, la ficha breve en el nombre y
 * «Usar esta plantilla» en el ⋮, que lee la plantilla antes de abrir su diálogo.
 */
export function TemplateLibraryPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const client = useQueryClient();
  const navigate = useNavigate();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const canManageCatalogs = me.effectivePermissions.organization.includes("formcatalogs.manage");
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys, toQuery: ({ page, pageSize, search }, { category }): TemplateListQuery => ({ page, pageSize, search, CategoryId: category }),
    queryKey: templatesQueryKey, queryFn: fetchTemplates, meta: { silent: true, blocksView: true },
  });
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const categories = useResourceOptions(templateCategoryOptions, categoriesOpen);
  const rows = result.data?.items ?? [];
  const origin = useListOrigin(result.isSuccess && !result.isPlaceholderData && !result.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["templates", query]), result.isFetching);
  const [using, setUsing] = useState<{ template: FormLibraryDetail; trigger: HTMLElement | null } | null>(null);
  const reload = () => client.invalidateQueries({ queryKey: templatesQueryRoot });
  const prepare = useMutation({
    mutationFn: ({ id }: TemplateToUse) => client.fetchQuery({ queryKey: templateQueryKey(id), queryFn: ({ signal }) => fetchTemplate(id, signal), meta: { silent: true } }),
    onSuccess: (template, { trigger }) => setUsing({ template, trigger }),
    onError: (error) => {
      if (!isNotFoundError(error)) return toastActionError(error, t);
      toastError(t("forms:templateLibrary.retired"));
      void reload();
    },
  });

  const openDetail = (item: FormLibraryItem, trigger: HTMLElement | null) => open(item.id, trigger, rows.indexOf(item));
  const identity = (item: FormLibraryItem) => templateIdentity(item, (trigger) => openDetail(item, trigger));
  const rowActions = (item: FormLibraryItem) => {
    const viewDetail = t("common:actions.viewDetail");
    const view = t("forms:templateLibrary.view");
    const use = t("forms:templateLibrary.use");
    return <RowActions label={t("forms:form.moreActions", { name: item.name })} title={item.name}
      pending={prepare.isPending && prepare.variables.id === item.id} actions={[
        { label: viewDetail, accessibleName: viewDetail, icon: Eye, onSelect: (trigger) => openDetail(item, trigger) },
        { label: view, accessibleName: view, icon: FolderOpen, onSelect: () => { void navigate(templateLibraryDetailPath(item.id), { state: origin(item.id) }); } },
        { label: use, accessibleName: use, icon: CopyPlus,
          disabledReason: item.catalogCount > 0 && !canManageCatalogs ? t("forms:templateLibrary.catalogPermission") : undefined,
          onSelect: (trigger) => { if (!prepare.isPending) prepare.mutate({ id: item.id, trigger }); } },
      ]} />;
  };
  const columns: Column<FormLibraryItem>[] = [
    ...createTemplateColumns(t, identity),
    { id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions },
  ];

  const category = query.CategoryId;
  const search = pagination.search;
  const total = result.isPlaceholderData ? undefined : result.data?.totalCount;
  const title = t(phone ? "forms:nav.templateLibrary" : "forms:templateLibrary.title");
  return <>
    <Page title={title} phoneBody="gray" cover={{ leading: <FileText className="size-5" /> }}
      summary={result.isError ? null : total === undefined ? undefined
        : total === 0 && !search && !category ? t("forms:templateLibrary.noTemplates") : t("forms:templateLibrary.count", countOf(format, total))}>
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={title} label={title}
          searchLabel={t("forms:templateLibrary.search")} searchValue={search ?? ""} onSearchChange={pagination.setSearch}
          filters={[{ key: "category", label: t("forms:templateLibrary.category"), menuLabel: t("forms:templateLibrary.categoryMenu"),
            value: category ?? "", active: category !== undefined, remote: categories.remote, onOpenChange: setCategoriesOpen,
            selectedLabel: categories.knownItems.find(({ id }) => id === category)?.name ?? rows.find((item) => item.category.id === category)?.category.name,
            onChange: (value) => filters.setFilter("category", value === all ? undefined : value),
            options: [{ value: all, label: t("forms:templateLibrary.allCategories") }, ...categories.items.map(({ id, name }) => ({ value: id, label: name }))] }]}
          clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} />
        <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(item) => item.id}
          mobileRow={(item) => compactRow(identity(item), item.category.name, rowActions(item))}
          isLoading={result.isPending} isFetching={result.isFetching}
          error={result.error ? t("forms:templateLibrary.loadError") : undefined} errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
          failure={result.error} onRetry={() => { void result.refetch(); }}
          emptyTitle={category ? t("forms:templateLibrary.noFiltered") : search ? t("forms:templateLibrary.noMatches", { search }) : t("forms:templateLibrary.empty")}
          emptyAction={category || search ? <Button type="button" variant="outline" onClick={filters.clear}>
            {t(category ? "common:actions.clearFilters" : "forms:templateLibrary.clear")}</Button> : undefined} />
        {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </Page>
    {selection && !using && rows.some((item) => item.id === selection.id) ? <QuickDetail selection={selection} onClose={close} fullRecord
      title={t("forms:templateLibrary.details")} queryKey={templateQueryKey(selection.id)} load={(signal) => fetchTemplate(selection.id, signal)}
      matches={(template) => template.id === selection.id} onMissing={reload}
      footer={(template) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={templateLibraryDetailPath(template.id)} state={origin(template.id)}>{t("forms:templateLibrary.view")}</Link>
      </Button>}>
      {(template) => <>
        <p className="pb-3 font-semibold wrap-anywhere">{template.name}</p>
        <DetailGrid layout="summary" items={[
          { key: "description", label: t("forms:templateLibrary.description"), value: template.description || <EmptyValue /> },
          { key: "category", label: t("forms:templateLibrary.category"), value: template.category.name },
          { key: "audience", label: t("forms:formEditor.fields.audience"), value: <EnumText enum="FormAudience" value={template.audience} /> },
          { key: "questions", label: t("forms:templateLibrary.questions"), value: <NumberText value={template.questions.length} /> },
          { key: "catalogs", label: t("forms:nav.catalogs"), value: <NumberText value={template.catalogs.length} /> },
          { key: "used", label: t("forms:templateLibrary.usedLabel"), value: <TemplateUsage usedIn={template.usedIn} /> },
        ]} />
      </>}
    </QuickDetail> : null}
    {using ? <UseTemplateDialog template={using.template} returnFocusTo={using.trigger} onClose={() => setUsing(null)} /> : null}
  </>;
}
