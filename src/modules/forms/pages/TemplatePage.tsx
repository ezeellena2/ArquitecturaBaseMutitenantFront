import { useQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type { ModuleContentProps } from "@/shared/modules/types";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page, SublineSeparator, type PageTab } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { sortRows } from "@/shared/ui/tableSort";
import { fetchTemplate, templateQueryKey, type FormLibraryDetail } from "../api/templates";
import type { FormRulesResponse } from "../api/types";
import { FormPreviewPhone } from "../components/FormPreviewPhone";
import { RuleSummary } from "../components/rules/RuleSummary";
import { TemplateUsage } from "../components/templates/TemplateUsage";
import { UseTemplateDialog } from "../components/templates/UseTemplateDialog";
import { DocumentReadingSection } from "../documents/components/DocumentReadingSection";
import { draftFromFormDetail } from "../lib/formDraft";
import { templateLibraryPath } from "../registration";

type TemplateQuestion = FormLibraryDetail["questions"][number];
type TemplateCatalog = FormLibraryDetail["catalogs"][number];

function TemplateQuestions({ questions }: { readonly questions: FormLibraryDetail["questions"] }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const narrow = useMediaQuery("(max-width: 1023px)", { ignorePrint: true });
  const rows = questions.map((question, index) => ({ ...question, position: index + 1 }));
  type Row = TemplateQuestion & { position: number };
  const type = (question: TemplateQuestion) => question.catalogRef ? t("templateLibrary.catalogQuestion")
    : question.type === "Photo" && question.maxFiles ? t("templateLibrary.photoLimit", { n: format.formatInteger(question.maxFiles) })
      : format.formatEnum("FormQuestionType", question.type);
  const typeLabel = t("templateLibrary.questionType");
  const required = t("templateLibrary.required");
  const columns: Column<Row>[] = [
    { id: "position", header: "#", type: "integer", className: "w-12", value: (row) => row.position },
    { id: "label", header: t("templateLibrary.question"), type: "text", mobile: "primary", value: (row) => row.label },
    { id: "type", header: typeLabel, type: "text", value: type },
    { id: "required", header: required, type: "boolean", value: (row) => row.required },
  ];
  return <Section title={t("templateLibrary.questions")} headingIcon={<FileText className="size-4" />}>
    <PagedTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.fieldId} emptyTitle={t("formEditor.questions.empty")}
      mobileRow={(row) => <ListCard title={row.label} leading={<span>{format.formatInteger(row.position)}</span>}
        fields={[{ label: typeLabel, value: type(row) }, { label: required, value: format.formatBoolean(row.required) }]} />} />
  </Section>;
}

function TemplateCatalogs({ catalogs }: { readonly catalogs: FormLibraryDetail["catalogs"] }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  // Con los dos menús abiertos, una pantalla mediana no da para las cuatro columnas.
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [sort, setSort] = useState("name");
  const sourceLabel = t("templateLibrary.source");
  const typeLabel = t("templateLibrary.valueType");
  const optionsLabel = t("templateLibrary.options");
  const source = (row: TemplateCatalog) => format.formatEnum("FormCatalogSource", row.source);
  const valueType = (row: TemplateCatalog) => row.source === "Manual" ? format.formatEnum("FormCatalogValueType", row.valueType) : null;
  const options = (row: TemplateCatalog) => row.source === "Manual" ? row.items.length : null;
  const columns: Column<TemplateCatalog>[] = [
    { id: "name", header: t("templateLibrary.catalog"), type: "text", mobile: "primary", value: (row) => row.name, sortable: true },
    { id: "source", header: sourceLabel, type: "text", value: source },
    { id: "type", header: typeLabel, type: "text", value: valueType },
    { id: "options", header: optionsLabel, type: "integer", value: options, sortable: true },
  ];
  return <Section title={t("templateLibrary.includedCatalogs")} headingIcon={<FileText className="size-4" />}>
    {narrow && catalogs.length > 1 ? <FilterBar label={t("templateLibrary.includedCatalogs")} filters={[]} phoneTools="none" onClear={() => setSort("name")}
      className="rounded-none border-0 md:p-4" sort={{ columns, value: sort, onChange: setSort }} /> : null}
    <PagedTable preferList={narrow} columns={columns} rows={sortRows(catalogs, columns, sort)} rowKey={(row) => row.catalogRef} sort={sort} onSortChange={setSort}
      emptyTitle={t("templateLibrary.noCatalogs")} mobileRow={(row) => <ListCard title={row.name} fields={[
        { label: sourceLabel, value: source(row) },
        { label: typeLabel, value: valueType(row) ?? <EmptyValue /> },
        { label: optionsLabel, value: row.source === "Manual" ? format.formatInteger(row.items.length) : <EmptyValue /> },
      ]} />} />
  </Section>;
}

function TemplateExamples({ template }: { readonly template: FormLibraryDetail }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const references: Pick<FormRulesResponse, "questions" | "selectedOptions"> = {
    questions: template.questions.map(({ fieldId, label, type, options, rowsOf }) => ({ fieldId, label, type, choices: options, rowsOf })),
    selectedOptions: { roles: [], templates: [], members: [], questionOptions: template.questions.flatMap(({ fieldId, catalogRef }) =>
      template.catalogs.find((catalog) => catalog.catalogRef === catalogRef)?.items.map(({ code, text }) => ({ fieldId, id: code, label: text, available: true })) ?? []) },
  };
  return <Section title={t("templateLibrary.exampleRules")} headingIcon={<FileText className="size-4" />}><SectionFields>
    {template.rules.length === 0 ? <p>{t("rules.empty")}</p> : <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {template.rules.map((rule, index) => <li key={index} className="flex min-w-0 items-start gap-2">
        <span className="rounded bg-[var(--s2)] px-2 py-0.5 text-sm font-semibold">{format.formatInteger(index + 1)}</span>
        <div className="min-w-0 flex-1"><RuleSummary rule={rule} example={rule} data={references} /></div>
      </li>)}
    </ol>}
  </SectionFields></Section>;
}

function TemplateContent({ template, canManageCatalogs }: {
  readonly template: FormLibraryDetail;
  readonly canManageCatalogs: boolean;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [params] = useSearchParams();
  const updateQuery = useQueryUpdate();
  const back = useListReturn(templateLibraryPath);
  const [copy, setCopy] = useState(false);
  const preview = useMemo(() => draftFromFormDetail({ name: template.name, prefix: template.suggestedPrefix, audience: template.audience,
    submitLabel: template.submitLabel, titles: template.titles,
    questions: template.questions.map((question) => {
      const catalog = template.catalogs.find(({ catalogRef }) => catalogRef === question.catalogRef);
      return { ...question, catalogId: question.catalogRef, options: question.options ?? [],
        calculation: question.calculation ?? undefined, rows: question.rows ?? undefined, rowsOf: question.rowsOf ?? undefined,
        visibleIf: question.visibleIf ?? undefined, recipientFilters: question.recipientFilters?.map((filter) => ({
          ...filter, fieldName: catalog?.fields.find(({ id }) => id === filter.fieldId)?.name ?? "",
        })),
      };
    }),
  }), [template]);
  const items: PageTab[] = [
    { value: "summary", label: t("templateLibrary.tabs.summary"), className: "flex flex-col gap-4 max-md:p-3", content: <>
      <Section title={t("templateLibrary.details")} headingIcon={<FileText className="size-4" />}>
        <DetailGrid flush items={[
          { key: "description", label: t("templateLibrary.description"), value: template.description || <EmptyValue /> },
          { key: "category", label: t("templateLibrary.category"), value: template.category.name },
          { key: "audience", label: t("formEditor.fields.audience"), value: format.formatEnum("FormAudience", template.audience) },
          { key: "prefix", label: t("templateLibrary.suggestedPrefix"), value: template.suggestedPrefix },
          { key: "questions", label: t("templateLibrary.questions"), value: format.formatInteger(template.questions.length) },
          { key: "used", label: t("templateLibrary.usedLabel"), value: <TemplateUsage usedIn={template.usedIn} /> },
        ]} />
      </Section>
      <TemplateCatalogs catalogs={template.catalogs} />
    </> },
    { value: "questions", label: t("templateLibrary.tabs.questions"), className: "flex flex-col gap-4 max-md:p-3", content: <>
      <TemplateQuestions questions={template.questions} />
      <DocumentReadingSection reading={template.reading} lockAll
        questions={template.questions.map(({ fieldId, label, type, required }) => ({ id: fieldId, label, type, required }))}
        attachments={template.questions.filter(({ type }) => type === "Document" || type === "Photo")
          .map(({ fieldId, label }) => ({ id: fieldId, label }))} />
    </> },
    { value: "rules", label: t("templateLibrary.tabs.rules"), className: "max-md:p-3", content: <TemplateExamples template={template} /> },
    { value: "preview", label: t("templateLibrary.tabs.preview"), className: "max-md:p-3", content: <FormPreviewPhone draft={preview} /> },
  ];
  const tab = items.find(({ value }) => value === params.get("tab"))?.value ?? "summary";
  const version = t("recordDetail.version", { n: format.formatInteger(template.versionNumber) });
  return <>
    <Page title={template.name} backTo={{ ...back, label: t("templateLibrary.back") }} footerActions phoneBody="gray"
      cover={{ leading: <FileText className="size-5" /> }}
      summary={<><span>{template.category.name}</span><SublineSeparator /><span>{version}</span></>}
      actions={<Button type="button"
        disabledReason={!canManageCatalogs && template.catalogs.length > 0 ? t("templateLibrary.catalogPermission") : undefined}
        onClick={() => setCopy(true)}>{t("templateLibrary.use")}</Button>}
      tabs={{ label: t("templateLibrary.tabsLabel"), value: tab, items,
        onValueChange: (value) => updateQuery({ tab: value === "summary" ? undefined : value }) }} />
    {copy ? <UseTemplateDialog template={template} onClose={() => setCopy(false)} /> : null}
  </>;
}

/** Una plantilla de la biblioteca antes de usarla: qué pregunta, qué catálogos trae y cómo se ve. Usarla crea un formulario propio. */
export function TemplatePage({ me }: ModuleContentProps) {
  const { t } = useTranslation("forms");
  const { id = "" } = useParams();
  const origin = useListReturn(templateLibraryPath);
  const query = useQuery({ queryKey: templateQueryKey(id), queryFn: ({ signal }) => fetchTemplate(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(query.isSuccess ? query.data.name : undefined);
  const title = t("templateLibrary.details");
  const back = { ...origin, label: t("templateLibrary.back") };
  if (!id || isNotFoundError(query.error)) return <Page title={title} backTo={back}>
    <EmptyState title={t("templateLibrary.retired")} action={<Button variant="outline" asChild><Link to={back.to} state={back.state}>{back.label}</Link></Button>} />
  </Page>;
  if (query.isError) return <LoadErrorPage screen={title} back={back} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Page title={title} backTo={back}><FormSkeleton zones={1} /></Page>;
  return <TemplateContent key={query.data.id} template={query.data}
    canManageCatalogs={me.effectivePermissions.organization.includes("formcatalogs.manage")} />;
}
