/**
 * Los catálogos de una plantilla oficial: la lista y el editor de cada uno. No son los de una organización: viajan dentro de la
 * plantilla y se copian al usarla, así que se editan en su borrador.
 */
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { createRequestUuid } from "@/shared/api/requestUuid";
import type { ApiSchemas } from "@/shared/api/types";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import type { Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { FormTemplateCatalog, FormTemplateQuestion } from "../../api/platformTemplates";
import { catalogFieldLimits, catalogFieldTypes } from "../../lib/catalogFields";
import { defaultPresentation, fieldIdOfPlace } from "../../lib/catalogPresentation";
import { codeFromText, displayValue, editableValue, fieldDraftValue, fieldValueText, readFieldValue, readValue, uniqueCode, type FieldValue } from "../../lib/catalogValues";
import { platformTemplateCatalogPath } from "../../platformTemplateRegistration";
import { PresentationEditor } from "../catalog/PresentationEditor";

type CatalogField = ApiSchemas["FormTemplateCatalogField"];
type CatalogItem = ApiSchemas["FormTemplateCatalogItem"];
const sources = ["Manual", "Members", "Contacts"] as const;
const valueTypes = ["Text", "WholeNumber", "DecimalNumber", "Date"] as const;
const roles = ["Data", "Filter"] as const;
const constraints = validationConstraints.FormTemplateCatalog;
const itemLimits = validationConstraints.FormTemplateCatalogItem;

export function TemplateCatalogTable({ templateId, catalogs, questions, editable, onAdd, onRemove }: {
  templateId: string;
  catalogs: readonly FormTemplateCatalog[];
  questions: readonly FormTemplateQuestion[];
  editable: boolean;
  onAdd: () => void;
  onRemove: (catalogRef: string) => void;
}) {
  const { t } = useTranslation("formsLibrary");
  const format = useFormat();
  // Con el menú abierto, una pantalla mediana no da para las cinco columnas.
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [sort, setSort] = useState("name");
  const { state: listState } = useLocation();
  const labels = new Map<string, string[]>();
  for (const question of questions) {
    if (!question.catalogRef) continue;
    labels.set(question.catalogRef, [...(labels.get(question.catalogRef) ?? []), question.label]);
  }
  const used = (catalog: FormTemplateCatalog) => labels.get(catalog.catalogRef)?.join(", ");
  const optionsCount = (catalog: FormTemplateCatalog) => catalog.source === "Manual" ? catalog.items.length : null;
  const removeReason = (catalog: FormTemplateCatalog) => {
    const question = labels.get(catalog.catalogRef)?.[0];
    if (question) return t("catalogUsedByQuestion", { question });
    const other = catalogs.find(({ fields }) => fields.some(({ sourceCatalogRef }) => sourceCatalogRef === catalog.catalogRef));
    if (other) return t("catalogUsedByCatalog", { name: other.name });
  };
  const rowActions = (catalog: FormTemplateCatalog) => <RowActions label={t("catalogActions", { name: catalog.name })} title={catalog.name} actions={[{
    label: t("removeCatalog"), accessibleName: t("removeCatalog"), icon: TrashIcon, destructive: true, disabledReason: removeReason(catalog),
    onSelect: () => onRemove(catalog.catalogRef),
  }]} />;
  const columns: Column<FormTemplateCatalog>[] = [
    { type: "custom", id: "name", header: t("name"), sortable: true, sortValue: (catalog) => catalog.name, mobile: "primary",
      cell: (catalog) => <Link className="font-semibold text-[var(--marca-tx)] hover:underline"
        to={platformTemplateCatalogPath(templateId, catalog.catalogRef)} state={listState}>{catalog.name || t("editCatalog")}</Link> },
    { type: "text", id: "source", header: t("catalogOrigin"), sortable: true, value: (catalog) => format.formatEnum("FormCatalogSource", catalog.source) },
    { type: "text", id: "question", header: t("usedQuestion"), sortable: true, value: used },
    { type: "integer", id: "options", header: t("catalogOptions"), sortable: true, value: optionsCount },
    ...(editable ? [{ type: "actions", id: "actions", header: t("actions"), cell: rowActions } satisfies Column<FormTemplateCatalog>] : []),
  ];
  const descending = sort.startsWith("-");
  const sortField = sort.replace(/^-/, "");
  const value = sortField === "source" ? (catalog: FormTemplateCatalog) => format.formatEnum("FormCatalogSource", catalog.source)
    : sortField === "question" ? (catalog: FormTemplateCatalog) => used(catalog) ?? "" : (catalog: FormTemplateCatalog) => catalog.name;
  const rows = [...catalogs].sort((a, b) => {
    const left = sortField === "options" ? optionsCount(a) : value(a);
    const right = sortField === "options" ? optionsCount(b) : value(b);
    if (left == null || right == null) return left === right ? 0 : left == null ? 1 : -1;
    return (typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right))) * (descending ? -1 : 1);
  });
  return <Section title={t("catalogsOfTemplate")}>
    <SectionFields className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 empty:hidden">
        {editable ? <Button type="button" variant="outline" onClick={onAdd}
          disabledReason={catalogs.length >= validationConstraints.FormTemplateDraft.catalogs.maxItems
            ? t("catalogLimit", { n: format.formatInteger(validationConstraints.FormTemplateDraft.catalogs.maxItems) }) : undefined}>{t("addCatalog")}</Button> : null}
        {narrow && catalogs.length > 1 ? <div className="w-full md:ml-auto md:w-auto"><FilterBar label={t("catalogsOfTemplate")} filters={[]} phoneTools="none" onClear={() => setSort("name")}
          className="border-0 md:p-0" sort={{ columns, value: sort, onChange: setSort }} /></div> : null}
      </div>
      <PagedTable preferList={narrow} rows={rows} columns={columns} rowKey={(catalog) => catalog.catalogRef} emptyTitle={t("noCatalogs")}
        mobileRow={(catalog) => <ListCard title={catalog.name || t("editCatalog")} to={platformTemplateCatalogPath(templateId, catalog.catalogRef)} state={listState}
          trailing={editable ? rowActions(catalog) : undefined} fields={[
            { label: t("catalogOrigin"), value: format.formatEnum("FormCatalogSource", catalog.source) },
            { label: t("usedQuestion"), value: used(catalog) ?? <EmptyValue /> },
            { label: t("catalogOptions"), value: catalog.source === "Manual" ? format.formatInteger(catalog.items.length) : <EmptyValue /> },
          ]} />}
        sort={sort} onSortChange={setSort} />
    </SectionFields>
  </Section>;
}

export function TemplateCatalogEditor({ catalog, catalogs, editable, onChange, onClose }: {
  catalog: FormTemplateCatalog;
  catalogs: readonly FormTemplateCatalog[];
  editable: boolean;
  onChange: (catalog: FormTemplateCatalog) => void;
  onClose?: () => void;
}) {
  const { t } = useTranslation(["formsLibrary", "forms", "common"]);
  const format = useFormat();
  const update = (change: Partial<FormTemplateCatalog>) => onChange({ ...catalog, ...change });
  const sourcesForField = catalogs.filter(({ catalogRef, source }) => catalogRef !== catalog.catalogRef && source === "Manual");
  const first = catalog.items[0];
  function incomingField(field: CatalogField) {
    update({ fields: catalog.fields.map((value) => value.id === field.id ? field : value) });
  }
  function removeField(id: string) {
    update({ fields: catalog.fields.filter((field) => field.id !== id),
      items: catalog.items.map((item) => ({ ...item, fields: Object.fromEntries(Object.entries(item.fields ?? {}).filter(([key]) => key !== id)) })) });
  }
  function setItem(index: number, item: CatalogItem) {
    update({ items: catalog.items.map((value, at) => index === at ? item : value) });
  }
  const example = first ? (place: string) => {
    if (place === "code") return first.code;
    if (place === "detail") return first.detail ?? "";
    if (place === "value") return displayValue(first.value, catalog.valueType, format);
    const field = catalog.fields.find(({ id }) => id === fieldIdOfPlace(place));
    if (!field) return first.text;
    const stored = first.fields?.[field.id];
    const sourceText = sourcesForField.find(({ catalogRef }) => catalogRef === field.sourceCatalogRef)?.items.find(({ code }) => code === stored)?.text;
    return fieldValueText(stored, field.type, format, sourceText);
  } : null;
  return <div className="flex flex-col gap-4">
    <Section title={t("formsLibrary:catalogs")}>
      <SectionFields className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <FormField label={t("formsLibrary:name")} required><Input value={catalog.name} disabled={!editable}
          onChange={(event) => update({ name: event.target.value })} /></FormField>
        <FormField label={t("formsLibrary:catalogOrigin")} required>
          <Picker value={catalog.source} disabled={!editable || catalog.items.length > 0 || catalog.fields.length > 0}
            options={sources.map((value) => ({ value, label: format.formatEnum("FormCatalogSource", value) }))}
            onChange={(value) => { const source = sources.find((item) => item === value); if (source) update({ source }); }} />
        </FormField>
        {catalog.source === "Manual" ? <FormField label={t("forms:catalogs.columns.valueType")}>
          <Picker value={catalog.valueType} disabled={!editable} options={valueTypes.map((value) => ({ value, label: format.formatEnum("FormCatalogValueType", value) }))}
            onChange={(value) => { const valueType = valueTypes.find((item) => item === value); if (valueType) update({ valueType }); }} />
        </FormField> : <p className="text-sm text-[var(--t2)]">{t("formsLibrary:orgChooses")}</p>}
        {onClose ? <Button type="button" variant="outline" className="justify-self-start" onClick={onClose}>{t("formsLibrary:closeEditor")}</Button> : null}
      </SectionFields>
    </Section>
    {catalog.source === "Manual" ? <>
      <Section title={t("forms:catalog.fieldsDialog.list")}>
        <SectionFields className="flex flex-col gap-3">
          {catalog.fields.length ? catalog.fields.map((field) => <CatalogFieldEditor key={field.id} field={field} sources={sourcesForField}
            editable={editable} onChange={incomingField} onRemove={() => removeField(field.id)} />) : <p>{t("formsLibrary:noFields")}</p>}
          {editable ? <Button type="button" variant="outline" className="self-start" disabled={catalog.fields.length >= constraints.fields.maxItems}
            onClick={() => update({ fields: [...catalog.fields, { id: createRequestUuid(), key: "", name: "", type: "Text", role: "Data", required: false, unique: false }] })}>
            {t("formsLibrary:addField")}</Button> : null}
        </SectionFields>
      </Section>
      <Section title={t("forms:catalog.options")}>
        <SectionFields className="flex flex-col gap-3">
          {catalog.items.length ? catalog.items.map((item, index) => <CatalogOptionEditor key={index} item={item} catalog={catalog} sources={sourcesForField}
            duplicate={catalog.items.some((candidate, at) => at !== index && candidate.code.toUpperCase() === item.code.toUpperCase())}
            editable={editable} onChange={(next) => setItem(index, next)}
            onRemove={() => update({ items: catalog.items.filter((_, at) => at !== index) })} />) : <p>{t("formsLibrary:noItems")}</p>}
          {editable ? <Button type="button" variant="outline" className="self-start" disabled={catalog.items.length >= constraints.items.maxItems}
            onClick={() => update({ items: [...catalog.items, { text: "", code: uniqueCode(codeFromText("option"), new Set(catalog.items.map(({ code }) => code))) }] })}>
            {t("formsLibrary:addItem")}</Button> : null}
        </SectionFields>
      </Section>
      <div className="max-md:mx-4"><PresentationEditor value={catalog.presentation ?? defaultPresentation} onChange={(presentation) => update({ presentation })} fields={catalog.fields}
        valueType={catalog.valueType} example={example} issues={{ count: 0, examples: [] }} editable={editable} /></div>
    </> : null}
  </div>;
}

function CatalogFieldEditor({ field, sources: catalogs, editable, onChange, onRemove }: {
  field: CatalogField;
  sources: readonly FormTemplateCatalog[];
  editable: boolean;
  onChange: (field: CatalogField) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation(["formsLibrary", "forms"]);
  const format = useFormat();
  const change = (value: Partial<CatalogField>) => onChange({ ...field, ...value });
  return <div className="grid gap-3 rounded border border-[var(--borde)] p-3 md:grid-cols-2">
    <FormField label={t("formsLibrary:fieldName")} required><Input value={field.name} disabled={!editable} maxLength={catalogFieldLimits.name}
      onChange={(event) => change({ name: event.target.value })} /></FormField>
    <FormField label={t("formsLibrary:fieldKey")} required><Input value={field.key} disabled={!editable} maxLength={catalogFieldLimits.key}
      onChange={(event) => change({ key: event.target.value })} /></FormField>
    <FormField label={t("forms:catalog.fieldsDialog.labels.type")}><Picker value={field.type} disabled={!editable}
      options={catalogFieldTypes.map((value) => ({ value, label: format.formatEnum("FormCatalogFieldType", value) }))}
      onChange={(value) => {
        const type = catalogFieldTypes.find((option) => option === value);
        if (type && type !== field.type) change({ type, role: "Data", sourceCatalogRef: null, maxLength: null, min: null, max: null });
      }} /></FormField>
    {field.type === "Catalog" ? <>
      <FormField label={t("formsLibrary:catalogFieldSource")} required><Picker value={field.sourceCatalogRef ?? null} disabled={!editable}
        options={catalogs.map(({ catalogRef, name }) => ({ value: catalogRef, label: name }))}
        onChange={(sourceCatalogRef) => change({ sourceCatalogRef })} /></FormField>
      <FormField label={t("forms:catalog.fieldsDialog.labels.role")}><Picker value={field.role} disabled={!editable}
        options={roles.map((value) => ({ value, label: format.formatEnum("FormCatalogFieldRole", value) }))}
        onChange={(value) => { const role = roles.find((option) => option === value); if (role) change({ role }); }} /></FormField>
    </> : null}
    {field.type === "Text" ? <FormField label={t("forms:catalog.fieldsDialog.labels.length")}><Input type="number" value={field.maxLength ?? ""} min={1}
      max={catalogFieldLimits.maxLength} disabled={!editable} onChange={(event) => change({ maxLength: event.target.valueAsNumber || null })} /></FormField> : null}
    {field.type === "WholeNumber" || field.type === "DecimalNumber" || field.type === "Date" ? <>
      <FormField label={t("forms:catalog.fieldsDialog.min")}>
        <CatalogValueInput value={editableValue(field.min ?? null, field.type, format)} disabled={!editable}
          onChange={(input) => {
            const value = readFieldValue(input, field.type, format, t);
            change({ min: value.error ? input : typeof value.canonical === "string" ? value.canonical : null });
          }} />
      </FormField>
      <FormField label={t("forms:catalog.fieldsDialog.max")}>
        <CatalogValueInput value={editableValue(field.max ?? null, field.type, format)} disabled={!editable}
          onChange={(input) => {
            const value = readFieldValue(input, field.type, format, t);
            change({ max: value.error ? input : typeof value.canonical === "string" ? value.canonical : null });
          }} />
      </FormField>
    </> : null}
    <CheckboxField label={t("forms:catalog.fieldsDialog.required")} checked={field.required} disabled={!editable}
      onCheckedChange={(required) => change({ required })} />
    <CheckboxField label={t("forms:catalog.fieldsDialog.unique")} checked={field.unique} disabled={!editable}
      onCheckedChange={(unique) => change({ unique })} />
    {editable ? <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={onRemove}>{t("formsLibrary:removeField")}</Button> : null}
  </div>;
}

function CatalogOptionEditor({ item, catalog, sources: catalogs, duplicate, editable, onChange, onRemove }: {
  item: CatalogItem;
  catalog: FormTemplateCatalog;
  sources: readonly FormTemplateCatalog[];
  duplicate: boolean;
  editable: boolean;
  onChange: (item: CatalogItem) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation(["formsLibrary", "forms"]);
  const format = useFormat();
  const change = (value: Partial<CatalogItem>) => onChange({ ...item, ...value });
  const setField = (id: string, value: FieldValue) => change({ fields: { ...item.fields, [id]: value } });
  return <div className="grid gap-3 rounded border border-[var(--borde)] p-3 md:grid-cols-2">
    <FormField label={t("formsLibrary:itemText")} required><Input value={item.text} maxLength={itemLimits.text.maxLength}
      disabled={!editable} onChange={(event) => change({ text: event.target.value })} /></FormField>
    <FormField label={t("formsLibrary:catalogCode")} required error={duplicate ? t("formsLibrary:duplicateCode") : undefined}>
      <Input value={item.code} maxLength={itemLimits.code.maxLength} disabled={!editable} onChange={(event) => change({ code: event.target.value })} />
    </FormField>
    <FormField label={t("formsLibrary:optionDetail")}><Input value={item.detail ?? ""} maxLength={itemLimits.detail.maxLength}
      disabled={!editable} onChange={(event) => change({ detail: event.target.value || null })} /></FormField>
    {catalog.valueType === "Text" ? null : <FormField label={t("formsLibrary:optionValue")}><CatalogValueInput value={editableValue(item.value ?? null, catalog.valueType, format)}
      disabled={!editable} onChange={(raw) => { const read = readValue(raw, catalog.valueType, format, t); change({ value: read.error ? raw : read.canonical }); }} /></FormField>}
    {catalog.fields.map((field) => {
      const value = item.fields?.[field.id] ?? null;
      const local = fieldDraftValue(value, field.type, format);
      const source = catalogs.find(({ catalogRef }) => catalogRef === field.sourceCatalogRef);
      return <FormField key={field.id} label={field.name || t("formsLibrary:fieldName")} required={field.required}>
        {field.type === "Catalog" ? <Picker value={typeof value === "string" ? value : null} disabled={!editable}
          options={source?.items.map(({ code, text }) => ({ value: code, label: text })) ?? []}
          onChange={(code) => setField(field.id, code)} /> : field.type === "YesNo"
          ? <Picker value={typeof value === "boolean" ? String(value) : null} disabled={!editable}
            options={[true, false].map((value) => ({ value: String(value), label: format.formatBoolean(value) }))}
            onChange={(choice) => setField(field.id, choice === "true" ? true : choice === "false" ? false : null)} />
          : <CatalogValueInput value={typeof local === "string" ? local : null} disabled={!editable} maxLength={field.maxLength ?? undefined}
            onChange={(raw) => { const read = readFieldValue(raw, field.type, format, t); setField(field.id, read.error ? raw : read.canonical); }} />}
      </FormField>;
    })}
    {editable ? <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={onRemove}>{t("formsLibrary:removeItem")}</Button> : null}
  </div>;
}

function CatalogValueInput({ value, onChange, ...field }: {
  value: string | null;
  onChange: (value: string) => void;
} & Pick<ComponentProps<typeof Input>, "id" | "className" | "aria-invalid" | "aria-describedby" | "aria-required" | "disabled" | "maxLength">) {
  const [editing, setEditing] = useState<string | null>(null);
  return <Input {...field} value={editing ?? value ?? ""} onChange={(event) => setEditing(event.target.value)}
    onBlur={() => { if (editing !== null) { onChange(editing); setEditing(null); } }} />;
}
