import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { validationConstraints } from "@/shared/api/generated/validation";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import type { FormPdfDesign } from "../../api/types";

type Structure = Pick<FormPdfDesign, "sections" | "includePhotos" | "includeApprover" | "signatures">;
const maxSignatures = validationConstraints.FormPdfDesign.signatures.maxItems;

function swap<T>(list: readonly T[], index: number, offset: -1 | 1): T[] {
  const moved = [...list];
  const next = index + offset;
  if (next >= 0 && next < moved.length) [moved[index], moved[next]] = [moved[next], moved[index]];
  return moved;
}

export function PdfDocumentStructure({ draft, change, fieldOptions, disabled, maxSections }: {
  draft: Structure;
  change: (next: Partial<Structure>) => void;
  fieldOptions: readonly PickerOption[];
  disabled: boolean;
  maxSections?: number;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return <>
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">{t("forms:pdf.sections")}</h3>
      {draft.sections.map((section, index) => {
        const n = format.formatInteger(index + 1);
        const update = (next: typeof section) => change({ sections: draft.sections.map((item, position) => position === index ? next : item) });
        return <div key={index} className="flex min-w-0 flex-col gap-3 rounded-lg border border-[var(--borde)] p-3">
          <div className="flex items-end gap-1.5">
            <div className="min-w-0 flex-1"><FormField label={t("forms:pdf.sectionName", { n })}>
              <Input value={section.title ?? ""} disabled={disabled} onChange={(event) => update({ ...section, title: event.target.value })} />
            </FormField></div>
            <IconButton label={t("forms:pdf.upSection", { n })} disabled={disabled || index === 0}
              onClick={() => change({ sections: swap(draft.sections, index, -1) })}><ArrowUp aria-hidden="true" /></IconButton>
            <IconButton label={t("forms:pdf.downSection", { n })} disabled={disabled || index === draft.sections.length - 1}
              onClick={() => change({ sections: swap(draft.sections, index, 1) })}><ArrowDown aria-hidden="true" /></IconButton>
            <IconButton label={t("forms:pdf.removeSection", { n })} disabled={disabled}
              onClick={() => change({ sections: draft.sections.filter((_, position) => index !== position) })}><TrashIcon /></IconButton>
          </div>
          <FormField label={t("forms:pdf.questions")}><Picker multiple options={fieldOptions} value={section.fieldIds}
            disabled={disabled} onChange={(fieldIds) => update({ ...section, fieldIds })} /></FormField>
        </div>;
      })}
      <Button type="button" size="sm" variant="outline" className="self-start" disabled={disabled || (maxSections != null && draft.sections.length >= maxSections)}
        onClick={() => change({ sections: [...draft.sections, { title: null, fieldIds: [] }] })}>{t("forms:pdf.addSection")}</Button>
    </div>
    <div className="flex flex-col gap-1">
      <CheckboxField label={t("forms:pdf.includePhotos")} checked={draft.includePhotos} disabled={disabled}
        onCheckedChange={(includePhotos) => change({ includePhotos })} />
      <CheckboxField label={t("forms:pdf.includeApprover")} checked={draft.includeApprover} disabled={disabled}
        onCheckedChange={(includeApprover) => change({ includeApprover })} />
    </div>
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold">{t("forms:pdf.signatures")}</h3>
      {draft.signatures.map((signature, index) => {
        const n = format.formatInteger(index + 1);
        return <div key={index} className="flex items-end gap-2">
          <div className="min-w-0 flex-1"><FormField label={t("forms:pdf.signature", { n })}>
            <Input value={signature} disabled={disabled} onChange={(event) => change({ signatures: draft.signatures.map((item, position) => position === index ? event.target.value : item) })} />
          </FormField></div>
          <IconButton label={t("forms:pdf.removeSignature", { n })} disabled={disabled}
            onClick={() => change({ signatures: draft.signatures.filter((_, position) => index !== position) })}><TrashIcon /></IconButton>
        </div>;
      })}
      <Button type="button" size="sm" variant="outline" className="self-start" disabled={disabled}
        disabledReason={draft.signatures.length >= maxSignatures ? t("forms:rules.limit", { n: format.formatInteger(maxSignatures) }) : undefined}
        onClick={() => change({ signatures: [...draft.signatures, ""] })}>{t("forms:pdf.addSignature")}</Button>
    </div>
  </>;
}
