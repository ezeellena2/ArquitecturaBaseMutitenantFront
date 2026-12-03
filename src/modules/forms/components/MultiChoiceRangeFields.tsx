import { useTranslation } from "react-i18next";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { FormQuestionDraft } from "../lib/formDraft";

/** Rango «Mínimo» y «Máximo» compartido por «Elegir varias» y «Permitir elegir varias» de catálogo (`FRM-Editor` s13 y s16). */
export function MultiChoiceRangeFields({
  question,
  editable,
  minError,
  maxError,
  onChange,
}: {
  readonly question: FormQuestionDraft;
  readonly editable: boolean;
  readonly minError?: string;
  readonly maxError?: string;
  readonly onChange: (next: FormQuestionDraft) => void;
}) {
  const { t } = useTranslation("forms");
  return (
    <div className="grid grid-cols-2 gap-3.5 md:max-w-xs">
      {editable ? (
        <>
          <FormField label={t("forms:formEditor.questions.fields.min")} error={minError}>
            <Input
              inputMode="numeric"
              value={question.minSelections}
              className="tabular-nums"
              onChange={(event) => {
                const raw = event.target.value;
                const parsed = /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : null;
                onChange({
                  ...question,
                  minSelections: raw,
                  required: parsed !== null ? parsed > 0 : question.required,
                });
              }}
            />
          </FormField>
          <FormField label={t("forms:formEditor.questions.fields.max")} error={maxError}>
            <Input
              inputMode="numeric"
              value={question.maxSelections}
              className="tabular-nums"
              onChange={(event) => onChange({ ...question, maxSelections: event.target.value })}
            />
          </FormField>
        </>
      ) : (
        <>
          <ReadOnlyField label={t("forms:formEditor.questions.fields.min")}>{question.minSelections}</ReadOnlyField>
          <ReadOnlyField label={t("forms:formEditor.questions.fields.max")}>{question.maxSelections}</ReadOnlyField>
        </>
      )}
    </div>
  );
}
