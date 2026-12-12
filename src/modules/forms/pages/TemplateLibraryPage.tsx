import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { fetchTemplates, templatesQueryKey, type FormLibraryItem, type TemplateListQuery } from "../api/templates";
import { TemplateUsage } from "../components/templates/TemplateUsage";
import { templateLibraryDetailPath } from "../registration";

const noFilters = [] as const;

function LibraryCard({ item }: { readonly item: FormLibraryItem }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return <Surface className="relative flex min-w-0 flex-col gap-2 p-4">
    <h3 className="text-sm font-semibold [overflow-wrap:anywhere]">
      <Link to={templateLibraryDetailPath(item.id)} className="after:absolute after:inset-0 hover:underline">{item.name}</Link>
    </h3>
    <DetailGrid flush className="-mx-4 -mb-4 border-t border-[var(--borde)]" items={[
      { key: "description", label: t("templateLibrary.description"), value: item.description || <EmptyValue /> },
      { key: "audience", label: t("formEditor.fields.audience"), value: format.formatEnum("FormAudience", item.audience) },
      { key: "questions", label: t("templateLibrary.questions"), value: format.formatInteger(item.questionCount) },
      { key: "catalogs", label: t("nav.catalogs"), value: format.formatInteger(item.catalogCount) },
      { key: "used", label: t("templateLibrary.usedLabel"), value: <TemplateUsage usedIn={item.usedIn} /> },
    ]} />
  </Surface>;
}

export function TemplateLibraryPage() {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const { pagination, result, paginationProps } = usePagedQuery({
    filterKeys: noFilters, toQuery: ({ page, pageSize, search }): TemplateListQuery => ({ page, pageSize, search }),
    queryKey: templatesQueryKey, queryFn: fetchTemplates, meta: { silent: true, blocksView: true },
  });
  const groups = new Map<string, { name: string; items: FormLibraryItem[] }>();
  for (const item of result.data?.items ?? []) {
    const category = groups.get(item.category.id) ?? { name: item.category.name, items: [] };
    category.items.push(item);
    groups.set(item.category.id, category);
  }
  const total = !result.isPlaceholderData && !result.isError ? result.data?.totalCount : undefined;
  const title = t(phone ? "forms:nav.templateLibrary" : "forms:templateLibrary.title");
  const wait = useRetryAfterOf(result.error);
  return <Page title={title} phoneSubtitle={t("forms:nav.management")} summary={total === undefined ? undefined
    : total === 0 && !pagination.search ? t("forms:templateLibrary.noTemplates") : t("forms:templateLibrary.count", countOf(format, total))}>
    <FilterBar label={title} searchLabel={t("forms:templateLibrary.search")} searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch} filters={noFilters} onClear={() => pagination.setSearch("")} />
    {result.isError ? <EmptyState title={t("forms:templateLibrary.loadError")} description={apiErrorMessage(result.error, t)}
      action={<Button type="button" variant="outline" disabled={wait.isRunning} onClick={() => void result.refetch()}>
        {wait.label ?? t("common:actions.retry")}</Button>} />
      : result.isPending ? <FormSkeleton zones={2} />
        : groups.size > 0 ? [...groups].map(([id, category]) => <section className="flex flex-col gap-3" key={id}>
          <h2 className="font-semibold [overflow-wrap:anywhere]">{category.name}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {category.items.map((item) => <LibraryCard key={item.id} item={item} />)}
          </div>
        </section>) : <EmptyState title={pagination.search ? t("forms:templateLibrary.noMatches", { search: pagination.search }) : t("forms:templateLibrary.empty")}
          action={pagination.search ? <Button type="button" variant="outline" onClick={() => pagination.setSearch("")}>{t("forms:templateLibrary.clear")}</Button> : undefined} />}
    {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
  </Page>;
}
