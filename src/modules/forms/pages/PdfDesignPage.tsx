import { useMutation, useQuery } from "@tanstack/react-query";
import { Eye, FileText, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Input } from "@/shared/ui/input";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import { toastSuccess } from "@/shared/ui/sonner";
import { homeOf } from "@/tenancy/access";
import type { FormPdfDesign, FormPdfDesignResponse, FormRuleQuestion } from "../api/types";
import { fetchFormPdfDesign, fetchFormRules, formPdfDesignQueryKey, formRulesQueryKey, previewFormPdf, updateFormPdfDesign } from "../api/workflow";
import { PdfPage } from "../components/pdf/PdfPage";
import { PdfDocumentStructure } from "../components/pdf/PdfDocumentStructure";
import { formCover } from "../lib/formTabs";
import { formRulesPath } from "../registration";

const styles = ["Classic", "Modern", "Compact"] as const satisfies readonly FormPdfDesign["style"][];
// El contrato del PDF guarda el RGB, independiente del tema que pinta las muestras del selector.
const colorOptions = [
  { key: "green", value: "default", swatch: "var(--pdf-verde)" },
  ...[
    { key: "blue", rgb: 0x255b9c, swatch: "var(--pdf-azul)" },
    { key: "teal", rgb: 0x016869, swatch: "var(--pdf-petroleo)" },
    { key: "burgundy", rgb: 0x8f2e3d, swatch: "var(--pdf-bordo)" },
    { key: "gray", rgb: 0x61666e, swatch: "var(--pdf-gris)" },
  ].map(({ key, rgb, swatch }) => ({ key, value: `#${rgb.toString(16).padStart(6, "0").toUpperCase()}`, swatch })),
];

interface PdfEditorProps {
  readonly id: string;
  readonly formName: string;
  readonly canEditPublicPage: boolean;
  readonly current: FormPdfDesignResponse;
  readonly questions: readonly FormRuleQuestion[];
  readonly reload: () => Promise<FormPdfDesignResponse | undefined>;
}

function PdfEditor({ id, formName, current, questions, canEditPublicPage, reload }: PdfEditorProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const { phone } = useAppChrome();
  // En el teléfono se ve de a uno; los dos siguen montados y en la compu van lado a lado.
  const [view, setView] = useState<"edit" | "preview">("edit");
  const read = { ...current, version: current.revision };
  const editor = useEditForm({ read, toValues: (value) => ({ design: value.design }) });
  const { isDirty } = editor.form.formState;
  const draft = editor.form.watch("design");
  const [attempted, setAttempted] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const requestNumber = useRef(0);
  const [sample, setSample] = useState<{ id: number; design: FormPdfDesign } | null>(null);
  const validName = draft.name.trim().length > 0;
  const queryKey = formPdfDesignQueryKey(id);
  const preview = useQuery({
    queryKey: [...queryKey, "preview", sample?.id], enabled: sample !== null, gcTime: 0, retry: false, staleTime: Infinity,
    queryFn: async ({ signal }) => (await previewFormPdf(id, sample?.design ?? draft, signal)).blob(), meta: { silent: true },
  });
  const save = useMutation({ mutationFn: (design: FormPdfDesign) => updateFormPdfDesign(id, { design, revision: editor.version }), meta: { silent: true } });
  const reset = () => { void reload().then((value) => {
    if (!value) return;
    editor.resetTo({ ...value, version: value.revision });
    save.reset();
    setAttempted(false);
    setSample(null);
    setView("edit");
  }); };
  const edit = useEditPage({ isDirty, error: save.error, onSeeNew: reset, onContinueEditing: save.reset });
  const logo = current.organization.logoDataUri;
  const safeLogo = logo != null && /^data:image\/(?:png|jpeg|webp);base64,/iu.test(logo) ? logo : null;
  const fieldOptions = questions.filter(({ rowsOf }) => !rowsOf).map(({ fieldId, label }) => ({ value: fieldId, label }));
  const canDiscard = isDirty && !save.isPending;

  function change(next: Partial<FormPdfDesign>) {
    editor.form.setValue("design", { ...draft, ...next }, { shouldDirty: true });
    setSample(null);
    if (save.error) save.reset();
  }
  function validDesign() {
    if (!validName) {
      // El campo tiene que estar a la vista antes de recibir el foco.
      flushSync(() => { setAttempted(true); setView("edit"); });
      nameField.current?.focus();
      return null;
    }
    setAttempted(true);
    return { ...draft, name: draft.name.trim() };
  }
  function requestPreview() {
    const design = validDesign();
    if (design) setSample({ id: ++requestNumber.current, design });
    return design !== null;
  }
  function toggleView() {
    if (view === "preview") setView("edit");
    else if ((sample && !preview.isError) || requestPreview()) setView("preview");
  }
  function persist() {
    const design = validDesign();
    if (!design) return;
    save.mutate(design, { onSuccess: ({ revision }) => {
      editor.resetTo({ ...current, design, revision, version: revision });
      setAttempted(false);
      toastSuccess(t("forms:pdf.saved"));
      void reload();
    }, onError: (error) => { if (error instanceof ApiError && error.errors) setView("edit"); } });
  }

  return <>
    <Page title={draft.name || t("forms:pdf.title")} summary={t("forms:pdf.subtitle", { name: formName })} cover={formCover}
      backTo={{ to: formRulesPath(id), label: t("forms:rules.title") }} banner={edit.banner} phoneBody="gray" footerActions
      moreActions={phone ? { label: t("forms:form.moreActions", { name: formName }), items: [{
        label: t("forms:pdf.discard"), disabledReason: canDiscard ? undefined : t("forms:pdf.nothingToDiscard"), onSelect: reset,
      }] } : undefined}
      actions={<>
        {phone
          ? <Button type="button" variant="outline" onClick={toggleView}>
            {view === "edit" ? <><Eye aria-hidden="true" />{t("forms:pdf.preview")}</> : <><Pencil aria-hidden="true" />{t("forms:pdf.edit")}</>}
          </Button>
          : <Button type="button" variant="outline" disabled={!canDiscard} onClick={reset}>{t("forms:pdf.discard")}</Button>}
        <Button type="button" disabled={!isDirty} pending={save.isPending} onClick={persist}>{t("forms:pdf.save")}</Button>
      </>}>
      {edit.formError}
      <div className="grid min-w-0 gap-4 max-md:mx-3 max-md:mt-3 lg:grid-cols-[minmax(20rem,2fr)_minmax(15rem,3fr)]">
        <div className="min-w-0" hidden={phone && view !== "edit"}><Section title={t("forms:pdf.document")} help={t("forms:pdf.help")} headingIcon={<FileText className="size-4" />}>
          <SectionFields className="flex flex-col gap-4">
            <FormField label={t("forms:pdf.name")} required error={attempted && !validName ? t("forms:pdf.nameRequired") : undefined}>
              <Input ref={nameField} value={draft.name} disabled={save.isPending} onChange={(event) => change({ name: event.target.value })} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label={t("forms:pdf.style")}>
                <Picker options={styles.map((value) => ({ value, label: t(`forms:pdf.styles.${value}`) }))} value={draft.style}
                  disabled={save.isPending} onChange={(value) => {
                    const style = styles.find((option) => option === value);
                    if (style) change({ style });
                  }} />
              </FormField>
              <FormField label={t("forms:pdf.color")}>
                <Picker value={draft.color?.toUpperCase() ?? "default"} options={colorOptions.map(({ key, value, swatch }) => ({ value,
                  label: t(`forms:pdf.colors.${key}`), icon: <span aria-hidden="true" className="size-3 rounded-full border border-[var(--borde)]" style={{ backgroundColor: swatch }} />,
                }))} disabled={save.isPending} onChange={(value) => change({ color: value === "default" ? null : value })} />
              </FormField>
            </div>
            <div className="flex flex-col gap-2">
              <CheckboxField label={t("forms:pdf.header")} checked={draft.includeOrganizationHeader} disabled={save.isPending}
                onCheckedChange={(includeOrganizationHeader) => change({ includeOrganizationHeader })} />
              {draft.includeOrganizationHeader && <div className="flex flex-wrap items-center gap-2 rounded bg-[var(--s2)] px-3 py-2">
                {safeLogo ? <img className="size-8 object-contain" alt="" src={safeLogo} /> : null}
                <span className="font-semibold">{current.organization.name}</span>
                {current.organization.contact ? <span className="text-[var(--t2)]">{current.organization.contact}</span> : null}
                {canEditPublicPage ? <Link className="text-[var(--marca-tx)] hover:underline" to="/org/pagina">{t("forms:pdf.publicPage")}</Link> : null}
              </div>}
            </div>
            <PdfDocumentStructure draft={draft} change={change} fieldOptions={fieldOptions} disabled={save.isPending} />
            <FormField label={t("forms:pdf.footer")}><Textarea value={draft.footer ?? ""} disabled={save.isPending}
              onChange={(event) => change({ footer: event.target.value })} /></FormField>
          </SectionFields>
        </Section></div>
        <div className="min-w-0" hidden={phone && view !== "preview"}><Section title={t("forms:pdf.preview")} headingIcon={<Eye className="size-4" />}>
          <SectionFields className="flex min-w-0 flex-col gap-3">
            {phone && preview.isFetching ? <p role="status" className="text-[var(--t2)]">{t("common:states.loading")}</p>
              : phone && preview.data ? null
                : <Button type="button" variant="outline" className="self-start" pending={preview.isFetching} onClick={requestPreview}>{t("forms:pdf.preview")}</Button>}
            {preview.isError ? <FormError message={apiErrorMessage(preview.error, t)} /> : null}
            {preview.data ? <PdfPage blob={preview.data} name={sample?.design.name ?? draft.name} /> : null}
          </SectionFields>
        </Section></div>
      </div>
    </Page>
    {edit.leaveDialog}
  </>;
}

/// El diseño del PDF que arma una regla. Espera el diseño guardado y las preguntas, y recién con los dos monta el editor, que así no
/// empieza a medias.
export function PdfDesignPage({ me }: ModuleContentProps) {
  const { id = "" } = useParams();
  const { t } = useTranslation("forms");
  const saved = useQuery({ queryKey: formPdfDesignQueryKey(id), queryFn: ({ signal }) => fetchFormPdfDesign(id, signal), enabled: id !== "",
    meta: { silent: true, blocksView: true } });
  const rules = useQuery({ queryKey: formRulesQueryKey(id), queryFn: ({ signal }) => fetchFormRules(id, signal), enabled: id !== "",
    meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(saved.isSuccess ? saved.data.design.name : undefined);
  const title = t("pdf.title");
  const back = { to: formRulesPath(id), label: t("rules.title") };
  if (!id || isNotFoundError(saved.error ?? rules.error)) return <NotFoundPage homePath={homeOf("business")} back={back} />;
  // Si falla una relectura, el diseño que se estaba editando sigue a la vista.
  if (!saved.data || !rules.data) return saved.isError || rules.isError
    ? <LoadErrorPage screen={title} back={back} onRetry={() => { void saved.refetch(); void rules.refetch(); }} />
    : <Page title={title} backTo={back}><FormSkeleton zones={2} /></Page>;
  return <PdfEditor key={id} id={id} formName={rules.data.name} questions={rules.data.questions} current={saved.data}
    canEditPublicPage={me.effectivePermissions.organization.includes("publicpage.manage")}
    reload={async () => { const next = await saved.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
