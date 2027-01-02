import { useQuery } from "@tanstack/react-query";
import { LockKeyhole, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ListCard } from "@/shared/ui/app/ListRow";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { Picker } from "@/shared/ui/Picker";
import { catalogQueryKey, fetchCatalog } from "../../api/catalogs";
import type { FormQuestionType } from "../../api/types";
import type { FormReadingField, FormReadingValidation } from "../types";
import { acceptsReadingData, isChatPrefillData, readingData, validationsFor } from "../lib/documentReading";

export type ReadingQuestion = {
  id: string; label: string; type: FormQuestionType; required: boolean;
  catalog?: { id: string; label: string; fields?: readonly { id: string; label: string }[] };
};
export type ReadingFieldsProps = {
  readonly fields: readonly FormReadingField[];
  readonly questions: readonly ReadingQuestion[];
  readonly onChange?: (fields: FormReadingField[]) => void;
  readonly lockAll?: boolean;
  readonly allowCatalogLookup?: boolean;
};

export function ReadingFields({ fields, questions, onChange, lockAll = false, allowCatalogLookup = false }: ReadingFieldsProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [choice, setChoice] = useState<string | null>(null);
  const byId = new Map(questions.map((question) => [question.id, question]));
  const fieldIds = new Set(fields.map(({ fieldId }) => fieldId));
  const available = questions.filter(({ id }) => !fieldIds.has(id));
  const dataLabel = (value: string) => readingData.some((key) => key === value) ? t(`documents.readingData.${value}`) : value;
  const validationNames = (values: readonly FormReadingValidation[]) => values.map((code) => t(`documents.validations.${code}`)).join(", ");
  const update = (field: FormReadingField) => onChange?.(fields.map((row) => row.fieldId === field.fieldId ? field : row));

  if (!onChange) {
    const columns: Column<FormReadingField>[] = [
      { id: "data", header: t("documents.data"), type: "text", value: (row) => dataLabel(row.data), mobile: "primary" },
      { id: "question", header: t("documents.question"), type: "text", value: (row) => byId.get(row.fieldId)?.label },
      { id: "type", header: t("templateLibrary.questionType"), type: "text",
        value: (row) => { const question = byId.get(row.fieldId); return question ? format.formatEnum("FormQuestionType", question.type) : null; } },
      { id: "required", header: t("templateLibrary.required"), type: "boolean", value: (row) => byId.get(row.fieldId)?.required },
      { id: "validations", header: t("documents.validationsTitle"), type: "custom", cell: (row) => <span className="flex gap-1">
        {(lockAll && row.validations.length > 0 || row.lockedValidations?.length) ? <LockKeyhole aria-label={t("documents.locked")} className="size-4" /> : null}
        {row.validations.length ? validationNames(row.validations) : <EmptyValue />}</span> },
    ];
    return <PagedTable rows={fields} columns={columns} rowKey={(row) => row.fieldId} emptyTitle={t("documents.noReadingFields")}
      mobileRow={(row) => <ListCard title={dataLabel(row.data)} fields={[
        { label: t("documents.question"), value: byId.get(row.fieldId)?.label ?? <EmptyValue /> },
        { label: t("documents.validationsTitle"), value: row.validations.length ? validationNames(row.validations) : <EmptyValue /> },
      ]} />} />;
  }

  return <div className="flex flex-col gap-3">
    {fields.map((field) => {
      const question = byId.get(field.fieldId);
      if (!question) return null;
      const locked = field.lockedValidations ?? [];
      const selectedData = field.data ? [{ value: field.data, label: dataLabel(field.data) }] : undefined;
      const validations = isChatPrefillData(field.data) ? [] : validationsFor(question.type);
      const catalog = question.catalog;
      return <fieldset key={field.fieldId} className="relative grid min-w-0 grid-cols-1 gap-3 rounded-lg border border-[var(--borde)] px-3 py-2 max-md:pt-3.5 lg:grid-cols-2">
        <legend className="px-1 text-sm font-semibold">{question.label}</legend>
        <FormField label={t("documents.data")} required>
          <Picker value={field.data || null} selectedOptions={selectedData}
            options={readingData.filter((data) => acceptsReadingData(data, question.type) && (!locked.length || !isChatPrefillData(data)))
              .map((value) => ({ value, label: dataLabel(value) }))}
            onChange={(data) => update({ ...field, data, validations: isChatPrefillData(data) ? [] : field.validations })} />
        </FormField>
        <FormField label={t("documents.validationsTitle")} help={locked.length ? t("documents.locked") : undefined}>
          <Picker multiple value={field.validations} placeholder={t("documents.noValidations")}
            options={validations.map((value) => ({ value, label: t(`documents.validations.${value}`),
              disabledReason: locked.includes(value) ? t("documents.locked") : undefined }))}
            onChange={(values) => update({ ...field, validations: validations.filter((rule) => values.includes(rule) || locked.includes(rule)) })} />
        </FormField>
        {catalog && <ReadingCatalogMatch catalog={catalog} value={field.catalogMatch}
          allowLookup={allowCatalogLookup} onChange={(catalogMatch) => update({ ...field, catalogMatch })} />}
        <div className="absolute top-0 right-1 max-md:-top-2">
          <IconButton className="max-md:size-11" label={t("documents.removeReadingField", { name: question.label })}
            disabled={locked.length > 0} onClick={() => onChange(fields.filter(({ fieldId }) => fieldId !== field.fieldId))}><Trash2 /></IconButton>
        </div>
      </fieldset>;
    })}
    {available.length !== 0 && <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <FormField label={t("documents.question")}>
        <Picker value={choice} options={available.map(({ id, label }) => ({ value: id, label }))} onChange={setChoice}
          placeholder={t("documents.pickQuestion")} />
      </FormField>
      <Button type="button" variant="outline" disabled={!choice || !available.some(({ id }) => id === choice)}
        onClick={() => {
          if (!choice || !available.some(({ id }) => id === choice)) return;
          onChange([...fields, { fieldId: choice, data: "", validations: [] }]);
          setChoice(null);
        }}>{t("documents.addReadingField")}</Button>
    </div>}
  </div>;
}

function ReadingCatalogMatch({ catalog, value, allowLookup, onChange }: {
  catalog: NonNullable<ReadingQuestion["catalog"]>; value: FormReadingField["catalogMatch"]; allowLookup: boolean;
  onChange: (value: FormReadingField["catalogMatch"]) => void;
}) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: catalogQueryKey(catalog.id), queryFn: ({ signal }) => fetchCatalog(catalog.id, signal),
    enabled: open && allowLookup && catalog.fields === undefined, meta: { silent: true } });
  const fields = catalog.fields ?? query.data?.fields?.filter(({ isActive }) => isActive).map(({ id, name }) => ({ id, label: name })) ?? [];
  const options = [{ value: "off", label: t("documents.noCatalogMatch") }, { value: "option", label: t("documents.catalogOption") },
    ...fields.map(({ id, label }) => ({ value: id, label }))];
  const selected = value?.catalogFieldId;
  return <FormField label={t("documents.catalogMatch")} help={catalog.label}>
    <Picker value={value ? selected ?? "option" : "off"} options={options} onOpenChange={setOpen}
      selectedOptions={selected && !fields.some(({ id }) => id === selected) ? [{ value: selected, label: t("documents.selectedCatalogField") }] : undefined}
      onChange={(picked) => onChange(picked === "off" ? null : { catalogId: catalog.id, catalogFieldId: picked === "option" ? null : picked })} />
  </FormField>;
}
