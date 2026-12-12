import { useTranslation } from "react-i18next";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import type { FormTemplateCatalog } from "../../api/platformTemplates";
import { defaultPresentation } from "../../lib/catalogPresentation";
import { MultiChoiceRangeFields } from "../MultiChoiceRangeFields";
import type { CatalogQuestionSlotProps } from "../QuestionEditor";
import { PresentationEditor } from "../catalog/PresentationEditor";

export function TemplateCatalogQuestion({ question, editable, inRows, answerSources = [], onChange, catalogs }: CatalogQuestionSlotProps & {
  catalogs: readonly FormTemplateCatalog[];
}) {
  const { t } = useTranslation(["formsLibrary", "forms"]);
  const catalog = catalogs.find(({ catalogRef }) => catalogRef === question.catalogId);
  const fields = catalog?.fields.filter(({ role }) => role === "Filter") ?? [];
  const filters = question.recipientFilters ?? [];
  return <div className="space-y-3">
    <FormField label={t("formsLibrary:availableCatalog")} required>
      <Picker disabled={!editable} value={question.catalogId} options={catalogs.map(({ catalogRef, name }) => ({ value: catalogRef, label: name }))}
        onChange={(id) => {
          if (id !== question.catalogId) onChange({ ...question, catalogId: id, catalogName: catalogs.find(({ catalogRef }) => catalogRef === id)?.name ?? null,
            recipientFilters: [], presentation: null });
        }} />
    </FormField>
    <CheckboxField label={t("forms:formEditor.catalogQuestion.allowMultiple")} help={t("forms:formEditor.catalogQuestion.allowMultipleHelp")}
      disabled={!editable || Boolean(inRows)} checked={question.catalogMultiple && !inRows}
      disabledReason={inRows ? t("forms:formEditor.rows.singleOnly") : undefined}
      onCheckedChange={(catalogMultiple) => onChange({ ...question, catalogMultiple, required: catalogMultiple || question.required,
        minSelections: "1", maxSelections: "3" })} />
    {question.catalogMultiple && !inRows ? <MultiChoiceRangeFields question={question} editable={editable} onChange={onChange} /> : null}
    {catalog?.source === "Manual" ? <PresentationEditor bare value={question.presentation ?? catalog.presentation ?? defaultPresentation}
      fields={catalog.fields} valueType={catalog.valueType} editable={editable} example={null} issues={{ count: 0, examples: [] }}
      onChange={(presentation) => onChange({ ...question, presentation })} /> : null}
    {filters.map((filter) => {
      const update = (change: Partial<typeof filter>) => onChange({ ...question,
        recipientFilters: filters.map((item) => item.localKey === filter.localKey ? { ...item, ...change } : item) });
      const field = fields.find(({ id }) => id === filter.fieldId);
      const sources = answerSources.filter((item) => item.catalogId === field?.sourceCatalogRef && item.catalogId != null && !item.catalogMultiple);
      return <div key={filter.localKey} className="grid gap-2 rounded border border-[var(--borde)] p-3 md:grid-cols-2">
        <FormField label={t("formsLibrary:selectFilterField")} required>
          <Picker value={filter.fieldId} disabled={!editable} options={fields.map(({ id, name }) => ({ value: id, label: name }))}
            onChange={(fieldId) => { if (fieldId !== filter.fieldId) update({ fieldId, sourceFieldId: null }); }} />
        </FormField>
        <FormField label={t("formsLibrary:answerSource")} required>
          <Picker value={filter.sourceFieldId ?? null} disabled={!editable} options={sources.flatMap((candidate) => {
            const id = candidate.fieldId ?? candidate.clientFieldId;
            return id ? [{ value: id, label: candidate.label }] : [];
          })} onChange={(sourceFieldId) => update({ sourceFieldId })} />
        </FormField>
        {editable ? <Button type="button" variant="outline" size="sm" className="justify-self-start"
          onClick={() => onChange({ ...question, recipientFilters: filters.filter((item) => item.localKey !== filter.localKey) })}>
          {t("formsLibrary:removeFilter")}
        </Button> : null}
      </div>;
    })}
    {editable && fields.length ? <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...question, recipientFilters: [...filters,
      { localKey: createRequestUuid(), fieldId: null, fieldName: null, mode: "answer", personDataId: null, personDataName: null, value: "", valueLabel: null }],
    })}>{t("formsLibrary:addAnswerFilter")}</Button> : null}
  </div>;
}
