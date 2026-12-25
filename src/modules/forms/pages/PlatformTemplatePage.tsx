import { DocumentReadingSection } from "../documents/components/DocumentReadingSection";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormField } from "@/shared/ui/FormField";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Textarea } from "@/shared/ui/textarea";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  fetchPlatformTemplate, platformTemplateQueryKey, platformTemplatesQueryRoot, retirePlatformTemplate,
  savePlatformTemplateDraft, type FormTemplateCatalog, type PlatformTemplate,
} from "../api/platformTemplates";
import { FormsIcon } from "../components/icons";
import { FormPreviewPhone } from "../components/FormPreviewPhone";
import { QuestionEditor } from "../components/QuestionEditor";
import { TemplateCatalogEditor, TemplateCatalogTable } from "../components/templates/TemplateCatalogEditor";
import { TemplateCatalogQuestion } from "../components/templates/TemplateCatalogQuestion";
import { TemplateCategoryPicker } from "../components/templates/TemplateCategoryPicker";
import { TemplatePdfEditor } from "../components/templates/TemplatePdfEditor";
import { TemplatePublication, TemplatePublishDialog } from "../components/templates/TemplatePublication";
import { TemplateRulesEditor } from "../components/templates/TemplateRulesEditor";
import { formFieldErrors } from "../errors";
import { normalizePrefixInput } from "../lib/formDraft";
import { fillTemplateIds, hasIncompleteTemplateFilters, templateDraftBody, templateEditorValues, type TemplateEditorValues } from "../lib/templateDraft";
import { platformTemplateListPath, platformTemplatePath, platformTemplatePdfPath } from "../platformTemplateRegistration";

const cover = { leading: <FormsIcon className="size-5" /> };

export function PlatformTemplatePage() {
  const { id = "", catalogRef } = useParams();
  const { pathname } = useLocation();
  const { t } = useTranslation("formsLibrary");
  const query = useQuery({ queryKey: platformTemplateQueryKey(id), queryFn: ({ signal }) => fetchPlatformTemplate(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  const back = { ...useListReturn(platformTemplateListPath), label: t("library") };
  useBreadcrumbLeaf(query.data?.draft.name ?? undefined);
  if (!id || isNotFoundError(query.error)) return <NotFoundPage homePath="/plataforma" back={back} />;
  if (query.error && !query.data) return <LoadErrorPage screen={t("template")} back={back} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Page title={t("template")} backTo={back} cover={cover} phoneBody="gray"><FormSkeleton zones={2} /></Page>;
  return <TemplateEditor key={id} read={query.data} catalogRef={catalogRef} pdf={pathname.endsWith("/pdf")}
    reload={async () => {
      const reloaded = await query.refetch();
      return reloaded.isSuccess ? reloaded.data : undefined;
    }} />;
}

const audiences = ["Employees", "Customers", "Both"] as const;

function TemplateEditor({ read, catalogRef, pdf, reload }: {
  read: PlatformTemplate;
  catalogRef?: string;
  pdf: boolean;
  reload: () => Promise<PlatformTemplate | undefined>;
}) {
  const { t } = useTranslation(["formsLibrary", "forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const { phone } = useAppChrome();
  const { state: listState } = useLocation();
  const library = { ...useListReturn(platformTemplateListPath), label: t("formsLibrary:library") };
  const [tab, setTab] = useState("template");
  const [localCatalog, setLocalCatalog] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: "publish" } | { kind: "retire"; trigger: HTMLElement | null } | null>(null);
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const form = useEditForm({ read, toValues: templateEditorValues });
  const values = form.form.watch();
  const { draft, items, categoryId, categoryName } = values;
  const dirty = form.form.formState.isDirty;
  const save = useMutation({ mutationFn: (body: TemplateEditorValues) => savePlatformTemplateDraft(read.id,
    { draft: templateDraftBody(body), categoryId: body.categoryId, version: form.version }), meta: { silent: true } });
  useRecentAuthenticationPurpose(t(dialog?.kind === "retire" ? "formsLibrary:reauth.retire" : "formsLibrary:reauth.saveDraft"));

  async function reset() {
    const latest = await reload();
    if (latest) {
      form.resetTo(latest);
      save.reset();
      setLocalCatalog(null);
      setAttemptedSave(false);
    }
  }
  const edit = useEditPage({ isDirty: dirty, error: save.error, onSeeNew: () => void reset(), onContinueEditing: save.reset });
  function update(change: Partial<typeof draft>) {
    form.form.setValue("draft", { ...draft, ...change }, { shouldDirty: true });
    if (save.error) save.reset();
  }
  function saveDraft() {
    setAttemptedSave(true);
    if (hasIncompleteTemplateFilters(values)) { setTab("template"); return; }
    save.mutate(values, { onSuccess: ({ version }) => {
      form.resetTo({ ...read, version, draft: templateDraftBody(values), category: { id: categoryId, name: categoryName } });
      setAttemptedSave(false);
      toastSuccess(t("formsLibrary:draftSaved"));
      void client.invalidateQueries({ queryKey: platformTemplatesQueryRoot });
    } });
  }

  const finishPublication = async (notice: string) => {
    await client.invalidateQueries({ queryKey: platformTemplatesQueryRoot });
    await reset();
    toastSuccess(notice);
  };
  const closePublication = (conflicted: boolean) => {
    setDialog(null);
    if (conflicted) void reset();
  };

  const activeCatalog = catalogRef ?? localCatalog;
  const catalog = draft.catalogs.find((item) => item.catalogRef === activeCatalog);
  const back = catalogRef || pdf ? { to: platformTemplatePath(read.id), state: listState, label: t("formsLibrary:closeEditor") } : library;
  if (catalogRef && !catalog) return <NotFoundPage homePath="/plataforma" back={back} />;

  function addCatalog() {
    const id = createRequestUuid();
    update({ catalogs: [...draft.catalogs, { catalogRef: id, name: "", source: "Manual", valueType: "Text", fields: [], items: [] }] });
    setLocalCatalog(id);
  }
  function updateCatalog(next: FormTemplateCatalog) {
    update({ catalogs: draft.catalogs.map((item) => item.catalogRef === next.catalogRef ? next : item) });
    form.form.setValue("items", items.map((item) => item.itemKind === "question" && item.question.catalogId === next.catalogRef
      ? { ...item, question: { ...item.question, catalogName: next.name } } : item), { shouldDirty: true });
  }

  // En el teléfono el borrador se consulta. Publicar y retirar no lo editan, así que siguen disponibles.
  const readonly = phone || save.isPending;
  const questions = templateDraftBody(values).questions;
  const pendingFilters = attemptedSave && hasIncompleteTemplateFilters(values);
  const preview = { name: draft.name ?? "", prefix: draft.suggestedPrefix ?? "", audience: draft.audience, submitLabel: draft.submitLabel ?? "", items };
  const template = <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
    <div className="flex min-w-0 flex-col gap-4">
      <Section title={t("formsLibrary:template")}>
        <SectionFields className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FormField label={t("formsLibrary:name")} required><Input value={draft.name ?? ""} disabled={readonly}
            maxLength={validationConstraints.FormTemplateDraft.name.maxLength} onChange={(event) => update({ name: event.target.value })} /></FormField>
          <FormField label={t("formsLibrary:category")} required><TemplateCategoryPicker value={categoryId} label={categoryName}
            disabled={readonly} onChange={(id, name) => {
              form.form.setValue("categoryId", id, { shouldDirty: true });
              form.form.setValue("categoryName", name);
            }} /></FormField>
          <FormField label={t("formsLibrary:suggestedPrefix")} required><Input value={draft.suggestedPrefix ?? ""} disabled={readonly}
            maxLength={validationConstraints.FormTemplateDraft.suggestedPrefix.maxLength}
            onChange={(event) => update({ suggestedPrefix: normalizePrefixInput(event.target.value) })} /></FormField>
          <FormField label={t("forms:formEditor.fields.audience")} required><Picker value={draft.audience} disabled={readonly}
            options={audiences.map((value) => ({ value, label: format.formatEnum("FormAudience", value) }))}
            onChange={(value) => { const audience = audiences.find((option) => option === value); if (audience) update({ audience }); }} /></FormField>
          <FormField label={t("forms:formEditor.fields.submitLabel")} required><Input value={draft.submitLabel ?? ""} disabled={readonly}
            maxLength={validationConstraints.FormTemplateDraft.submitLabel.maxLength} onChange={(event) => update({ submitLabel: event.target.value })} /></FormField>
          <FormField label={t("formsLibrary:description")}><Textarea value={draft.description ?? ""} disabled={readonly}
            maxLength={validationConstraints.FormTemplateDraft.description.maxLength} onChange={(event) => update({ description: event.target.value })} /></FormField>
        </SectionFields>
      </Section>
      {pendingFilters ? <FormError message={t("formsLibrary:finishFilters")} /> : null}
      {/* En el teléfono, el margen de las demás tarjetas de la página. */}
      <div className="max-md:mx-4">
        <QuestionEditor items={items} editable={!readonly} includeCatalogKind filesAvailable dependentListsAllowed withoutAnswers
          serverErrors={formFieldErrors(save.error)}
          onChange={(next) => form.form.setValue("items", fillTemplateIds(next), { shouldDirty: true })}
          renderCatalogFields={(slot) => <TemplateCatalogQuestion {...slot} catalogs={draft.catalogs} />} />
      </div>
      <DocumentReadingSection reading={draft.reading} lockAll={readonly}
        questions={questions.filter((question) => !question.rowsOf && !question.visibleIf?.length
          && !["Calculation", "Rows", "Document", "Photo", "Location", "MultiChoice"].includes(question.type)).map((question) => {
          const catalog = draft.catalogs.find(({ catalogRef }) => catalogRef === question.catalogRef);
          return { id: question.fieldId, label: question.label, type: question.type, required: question.required,
            catalog: catalog ? { id: catalog.catalogRef, label: catalog.name,
              fields: catalog.fields.map(({ id, name }) => ({ id, label: name })) } : undefined };
        })}
        attachments={questions.filter((question) => !question.rowsOf && !question.visibleIf?.length
          && (question.type === "Document" || question.type === "Photo")).map(({ fieldId, label }) => ({ id: fieldId, label }))}
        onChange={readonly ? undefined : (reading) => update({ reading })} />
      <Section title={t("formsLibrary:rules")}>
        <SectionFields className="flex flex-col gap-3">
          <Button variant="outline" className="self-start" asChild><Link to={platformTemplatePdfPath(read.id)} state={listState}>{t("formsLibrary:viewPdfDesign")}</Link></Button>
          <TemplateRulesEditor rules={draft.rules} questions={questions} catalogs={draft.catalogs}
            editable={!readonly} onChange={(rules) => update({ rules })} />
        </SectionFields>
      </Section>
    </div>
    <div className="hidden xl:block"><FormPreviewPhone draft={preview} /></div>
  </div>;

  const subpage = Boolean(catalog || pdf);
  const view = catalog ? <TemplateCatalogEditor catalog={catalog} catalogs={draft.catalogs}
    editable={!readonly} onChange={updateCatalog} onClose={localCatalog ? () => { setLocalCatalog(null); setTab("catalogs"); } : undefined} />
    : pdf ? <TemplatePdfEditor design={draft.pdfDesign} title={draft.name ?? ""}
      questions={questions} editable={!readonly} onChange={(pdfDesign) => update({ pdfDesign })} />
    : undefined;
  const pendingPublication = read.hasUnpublishedChanges || read.state !== "Published";
  const publish = subpage || (phone && !pendingPublication) ? null : <Button type="button" disabled={!dirty && !pendingPublication}
    disabledReason={dirty ? t("formsLibrary:publishUnsaved") : undefined} onClick={() => { setTab("publication"); setDialog({ kind: "publish" }); }}>
    {t(read.state === "Retired" ? "formsLibrary:republish" : "formsLibrary:publish")}
  </Button>;
  const summary = [categoryName, read.publishedVersion
    ? t("formsLibrary:versionNumber", { number: format.formatInteger(read.publishedVersion.number) }) : null].filter(Boolean).join(" · ");
  return <>
    <Page title={catalog?.name || (pdf ? t("formsLibrary:templatePdf") : draft.name) || t("formsLibrary:template")}
      backTo={back} banner={edit.banner} cover={cover} summary={summary} footerActions phoneBody="gray"
      status={<StatusDot className={phone ? undefined : "text-inherit"} tone={read.state === "Published" ? "success" : "neutral"} label={t(`formsLibrary:states.${read.state}`)} />}
      actions={phone ? publish ?? undefined : <>
        <Button type="button" variant="outline" disabled={!dirty || save.isPending} onClick={() => setDiscardOpen(true)}>{t("formsLibrary:discard")}</Button>
        <Button type="button" variant={subpage ? "default" : "outline"} disabled={!dirty} pending={save.isPending} pendingLabel={t("formsLibrary:saving")}
          onClick={saveDraft}>{t("formsLibrary:saveDraft")}</Button>
        {publish}
      </>}
      moreActions={!subpage && read.state === "Published" ? { label: t("forms:correction.more"), items: [
        { label: t("formsLibrary:retire"), destructive: true, icon: TrashIcon, disabledReason: dirty ? t("formsLibrary:retireUnsaved") : undefined, onSelect: (trigger) => { setTab("publication"); setDialog({ kind: "retire", trigger }); } },
      ] } : undefined}
      tabs={view ? undefined : { label: t("formsLibrary:template"), value: tab, onValueChange: setTab, items: [
        { value: "template", label: t("formsLibrary:template"), content: <>{edit.formError}{template}</> },
        { value: "catalogs", label: t("formsLibrary:catalogs"), content: <>{edit.formError}<TemplateCatalogTable templateId={read.id}
          catalogs={draft.catalogs} questions={questions} editable={!readonly} onAdd={addCatalog}
          onRemove={(id) => update({ catalogs: draft.catalogs.filter(({ catalogRef }) => catalogRef !== id) })} /></> },
        { value: "publication", label: t("formsLibrary:publication"), content: <TemplatePublication template={read} /> },
      ] }}>
      {view ? <>{edit.formError}{pendingFilters ? <FormError message={t("formsLibrary:finishFilters")} /> : null}{view}</> : null}
    </Page>
    {edit.leaveDialog}
    <ConfirmDialog open={discardOpen} onOpenChange={setDiscardOpen} destructive
      title={t("forms:formEditor.discardDialog.title")} description={t("forms:formEditor.discardDialog.description")}
      confirmLabel={t("forms:formEditor.discardDialog.confirm")}
      onConfirm={() => { setDiscardOpen(false); void reset(); }} />
    {dialog?.kind === "publish" ? <TemplatePublishDialog template={read} onClose={closePublication}
      onPublished={() => finishPublication(t("formsLibrary:publishedToast"))} /> : null}
    {dialog?.kind === "retire" ? <ReasonDialog title={t("formsLibrary:retireQuestion", { name: read.draft.name })}
      description={t("formsLibrary:retireExplanation")} confirmLabel={t("formsLibrary:retire")} pendingLabel={t("formsLibrary:saving")} destructive
      queryRoot={platformTemplatesQueryRoot} onClose={closePublication} returnFocusTo={dialog.trigger}
      mutationFn={({ reason }) => retirePlatformTemplate(read.id, { reason, version: read.version })}
      onSuccess={() => finishPublication(t("formsLibrary:retired"))} /> : null}
  </>;
}
