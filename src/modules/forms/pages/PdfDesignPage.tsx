import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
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
import { formRulesPath } from "../registration";

const styles = ["Classic", "Modern", "Compact"] as const satisfies readonly FormPdfDesign["style"][];
// El contrato del PDF guarda el RGB, independiente del tema que pinta las muestras del selector.
const colorOptions = [
  { key: "green", value: "default", swatch: "var(--marca)" },
  ...[
    { key: "blue", rgb: 0x255b9c, swatch: "var(--pdf-azul)" },
    { key: "teal", rgb: 0x016869, swatch: "var(--pdf-petroleo)" },
    { key: "burgundy", rgb: 0x8f2e3d, swatch: "var(--pdf-bordo)" },
    { key: "gray", rgb: 0x61666e, swatch: "var(--pdf-gris)" },
  ].map(({ key, rgb, swatch }) => ({ key, value: `#${rgb.toString(16).padStart(6, "0").toUpperCase()}`, swatch })),
];
const maxSignatures = validationConstraints.FormPdfDesign.signatures.maxItems;

interface PdfEditorProps {
  readonly id: string;
  readonly formName: string;
  readonly canEditPublicPage: boolean;
  readonly current: FormPdfDesignResponse;
  readonly questions: readonly FormRuleQuestion[];
  readonly reload: () => Promise<FormPdfDesignResponse | undefined>;
}

function swap<T>(list: readonly T[], index: number, offset: -1 | 1): T[] {
  const moved = [...list];
  const next = index + offset;
  if (next >= 0 && next < moved.length) [moved[index], moved[next]] = [moved[next], moved[index]];
  return moved;
}

function PdfEditor({ id, formName, current, questions, canEditPublicPage, reload }: PdfEditorProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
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
    setAttempted(true);
    if (!validName) { nameField.current?.focus(); return null; }
    return { ...draft, name: draft.name.trim() };
  }
  function requestPreview() {
    const design = validDesign();
    if (design) setSample({ id: ++requestNumber.current, design });
  }
  function persist() {
    const design = validDesign();
    if (!design) return;
    save.mutate(design, { onSuccess: ({ revision }) => {
      editor.resetTo({ ...current, design, revision, version: revision });
      setAttempted(false);
      toastSuccess(t("forms:pdf.saved"));
      void reload();
    } });
  }

  return <>
    <Page title={draft.name || t("forms:pdf.title")} status={t("forms:pdf.subtitle", { name: formName })}
      backTo={{ to: formRulesPath(id), label: t("forms:rules.title") }} banner={edit.banner} actions={<>
        <Button type="button" variant="outline" disabled={!canDiscard} onClick={reset}>{t("forms:pdf.discard")}</Button>
        <Button type="button" disabled={!isDirty} pending={save.isPending} onClick={persist}>{t("forms:pdf.save")}</Button>
      </>}>
      {edit.formError}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(20rem,2fr)_minmax(15rem,3fr)]">
        <Section title={t("forms:pdf.document")} help={t("forms:pdf.help")} phone="inset">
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
            <div className="flex flex-col gap-3">
              <h3 className="font-semibold">{t("forms:pdf.sections")}</h3>
              {draft.sections.map((section, index) => {
                const n = format.formatInteger(index + 1);
                const update = (next: typeof section) => change({ sections: draft.sections.map((item, position) => position === index ? next : item) });
                return <div key={index} className="flex min-w-0 flex-col gap-3 rounded-lg border border-[var(--borde)] p-3">
                  <div className="flex items-end gap-1.5">
                    <div className="min-w-0 flex-1"><FormField label={t("forms:pdf.sectionName", { n })}>
                      <Input value={section.title ?? ""} disabled={save.isPending} onChange={(event) => update({ ...section, title: event.target.value })} />
                    </FormField></div>
                    <IconButton label={t("forms:pdf.upSection", { n })} disabled={save.isPending || index === 0}
                      onClick={() => change({ sections: swap(draft.sections, index, -1) })}><ArrowUp aria-hidden="true" /></IconButton>
                    <IconButton label={t("forms:pdf.downSection", { n })} disabled={save.isPending || index === draft.sections.length - 1}
                      onClick={() => change({ sections: swap(draft.sections, index, 1) })}><ArrowDown aria-hidden="true" /></IconButton>
                    <IconButton label={t("forms:pdf.removeSection", { n })} disabled={save.isPending}
                      onClick={() => change({ sections: draft.sections.filter((_, position) => index !== position) })}><TrashIcon /></IconButton>
                  </div>
                  <FormField label={t("forms:pdf.questions")}><Picker multiple options={fieldOptions} value={section.fieldIds}
                    disabled={save.isPending} onChange={(fieldIds) => update({ ...section, fieldIds })} /></FormField>
                </div>;
              })}
              <Button type="button" size="sm" variant="outline" className="self-start" disabled={save.isPending}
                onClick={() => change({ sections: [...draft.sections, { title: null, fieldIds: [] }] })}>{t("forms:pdf.addSection")}</Button>
            </div>
            <div className="flex flex-col gap-1">
              <CheckboxField label={t("forms:pdf.includePhotos")} checked={draft.includePhotos} disabled={save.isPending}
                onCheckedChange={(includePhotos) => change({ includePhotos })} />
              <CheckboxField label={t("forms:pdf.includeApprover")} checked={draft.includeApprover} disabled={save.isPending}
                onCheckedChange={(includeApprover) => change({ includeApprover })} />
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold">{t("forms:pdf.signatures")}</h3>
              {draft.signatures.map((signature, index) => {
                const n = format.formatInteger(index + 1);
                return <div key={index} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1"><FormField label={t("forms:pdf.signature", { n })}>
                    <Input value={signature} disabled={save.isPending} onChange={(event) => change({ signatures: draft.signatures.map((item, position) => position === index ? event.target.value : item) })} />
                  </FormField></div>
                  <IconButton label={t("forms:pdf.removeSignature", { n })} disabled={save.isPending}
                    onClick={() => change({ signatures: draft.signatures.filter((_, position) => index !== position) })}><TrashIcon /></IconButton>
                </div>;
              })}
              <Button type="button" size="sm" variant="outline" className="self-start" disabled={save.isPending}
                disabledReason={draft.signatures.length >= maxSignatures ? t("forms:rules.limit", { n: format.formatInteger(maxSignatures) }) : undefined}
                onClick={() => change({ signatures: [...draft.signatures, ""] })}>{t("forms:pdf.addSignature")}</Button>
            </div>
            <FormField label={t("forms:pdf.footer")}><Textarea value={draft.footer ?? ""} disabled={save.isPending}
              onChange={(event) => change({ footer: event.target.value })} /></FormField>
          </SectionFields>
        </Section>
        <Section title={t("forms:pdf.preview")} phone="inset">
          <SectionFields className="flex min-w-0 flex-col gap-3">
            <Button type="button" variant="outline" className="self-start" pending={preview.isFetching} onClick={requestPreview}>{t("forms:pdf.preview")}</Button>
            {preview.isError ? <FormError message={apiErrorMessage(preview.error, t)} /> : null}
            {preview.data ? <PdfPage blob={preview.data} name={sample?.design.name ?? draft.name} /> : null}
          </SectionFields>
        </Section>
      </div>
    </Page>
    {edit.leaveDialog}
  </>;
}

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
  if (!id || isNotFoundError(saved.error ?? rules.error)) return <NotFoundPage homePath={homeOf("business")} screen={title} back={back} />;
  if (saved.isError || rules.isError) return <LoadErrorPage screen={title} back={back} onRetry={() => { void saved.refetch(); void rules.refetch(); }} />;
  if (!saved.data || !rules.data) return <Page title={title} backTo={back}><FormSkeleton zones={2} /></Page>;
  return <PdfEditor key={id} id={id} formName={rules.data.name} questions={rules.data.questions} current={saved.data}
    canEditPublicPage={me.effectivePermissions.organization.includes("publicpage.manage")}
    reload={async () => { const next = await saved.refetch(); return next.isSuccess ? next.data : undefined; }} />;
}
