import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LockKeyhole } from "lucide-react";
import { validationConstraints } from "@/shared/api/generated/validation";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { FormField } from "@/shared/ui/FormField";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Textarea } from "@/shared/ui/textarea";
import type { FormTemplatePdfDesign, FormTemplateQuestion } from "../../api/platformTemplates";
import { PdfDocumentStructure } from "../pdf/PdfDocumentStructure";

const styles = ["Classic", "Modern", "Compact"] as const;
const limits = validationConstraints.FormTemplatePdfDesign;

export function TemplatePdfEditor({ design, title, questions, editable, onChange }: {
  design?: FormTemplatePdfDesign | null;
  title: string;
  questions: readonly FormTemplateQuestion[];
  editable: boolean;
  onChange: (design: FormTemplatePdfDesign) => void;
}) {
  const { t } = useTranslation(["forms", "formsLibrary"]);
  const [sample, setSample] = useState<FormTemplatePdfDesign | null>(null);
  const questionsById = new Map(questions.filter(({ rowsOf }) => !rowsOf).map((question) => [question.fieldId, question]));
  const fieldOptions = [...questionsById.values()].map(({ fieldId, label }) => ({ value: fieldId, label }));
  const draft = design ?? { name: title, style: "Classic", includeOrganizationHeader: true, sections: [],
    includePhotos: false, includeApprover: false, signatures: [], footer: null };

  function change(value: Partial<FormTemplatePdfDesign>) {
    setSample(null);
    onChange({ ...draft, ...value });
  }

  return <div className="grid min-w-0 grid-cols-1 gap-4 max-md:m-3 lg:grid-cols-[minmax(20rem,2fr)_minmax(15rem,3fr)]">
    <Section title={t("forms:pdf.document")} phone="inset">
      <SectionFields className="flex flex-col gap-4">
        <FormField label={t("forms:pdf.name")} required><Input value={draft.name} disabled={!editable}
          onChange={(event) => change({ name: event.target.value })} /></FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={t("forms:pdf.style")}>
            <Picker options={styles.map((value) => ({ value, label: t(`forms:pdf.styles.${value}`) }))} value={draft.style}
              disabled={!editable} onChange={(value) => { const style = styles.find((option) => option === value); if (style) change({ style }); }} />
          </FormField>
          <ReadOnlyField label={t("forms:pdf.color")} prefix={<LockKeyhole className="size-4" aria-hidden="true" />}>
            {t("formsLibrary:orgChooses")}
          </ReadOnlyField>
        </div>
        <CheckboxField label={t("forms:pdf.header")} checked={draft.includeOrganizationHeader} disabled={!editable}
          onCheckedChange={(includeOrganizationHeader) => change({ includeOrganizationHeader })} />
        {draft.includeOrganizationHeader ? <OrganizationHeader /> : null}
        <PdfDocumentStructure draft={draft} change={change} fieldOptions={fieldOptions} disabled={!editable} maxSections={limits.sections.maxItems} />
        <FormField label={t("forms:pdf.footer")}><Textarea value={draft.footer ?? ""} disabled={!editable}
          onChange={(event) => change({ footer: event.target.value || null })} /></FormField>
      </SectionFields>
    </Section>
    <Section title={t("forms:pdf.preview")} phone="inset">
      <SectionFields className="flex min-w-0 flex-col gap-3">
        <Button type="button" variant="outline" className="self-start" disabled={!draft.name.trim()}
          onClick={() => setSample(draft)}>{t("forms:pdf.preview")}</Button>
        {sample ? <article className={cn("aspect-[210/297] min-w-0 break-words rounded border border-[var(--borde)] bg-[var(--superficie)] p-5",
          sample.style === "Modern" && "border-t-4 border-t-[var(--pdf-verde)]", sample.style === "Compact" && "p-3 text-sm")}
          aria-label={t("forms:pdf.previewTitle")}>
          {sample.includeOrganizationHeader ? <OrganizationHeader /> : null}
          <h3 className="my-3 text-xl font-semibold">{sample.name}</h3>
          {sample.sections.length ? sample.sections.map(({ fieldIds, title: group }, index) => <section key={index} className="my-2">
            {group ? <h4 className="font-semibold">{group}</h4> : null}
            <DetailGrid flush items={fieldIds.map((id) => ({
              key: id, label: questionsById.get(id)?.label ?? t("forms:rules.missingQuestion"), value: <EmptyValue />,
            }))} />
          </section>) : <p className="text-sm text-[var(--t2)]">{t("formsLibrary:pdfNoFields")}</p>}
          {sample.includePhotos ? <div className="my-3 rounded border border-dashed border-[var(--borde)] p-3">{t("formsLibrary:pdfPhotoPlaceholder")}</div> : null}
          {sample.includeApprover ? <p className="my-2">{t("forms:pdf.includeApprover")} <EmptyValue /></p> : null}
          {sample.signatures.length ? <div className="my-5 grid grid-cols-2 gap-3">
            {sample.signatures.map((name, index) => <p className="border-t border-[var(--borde)] py-1 text-center" key={index}>{name}</p>)}
          </div> : null}
          {sample.footer ? <footer className="my-2 text-sm">{sample.footer}</footer> : null}
        </article> : null}
      </SectionFields>
    </Section>
  </div>;
}

function OrganizationHeader() {
  const { t } = useTranslation("formsLibrary");
  return <div className="flex items-center gap-2 rounded bg-[var(--s2)] px-3 py-2">
    <span className="rounded border border-dashed border-[var(--borde)] px-2 py-1 text-sm">{t("pdfLogo")}</span>
    <span className="font-semibold">{t("pdfOrganization")}</span>
  </div>;
}
