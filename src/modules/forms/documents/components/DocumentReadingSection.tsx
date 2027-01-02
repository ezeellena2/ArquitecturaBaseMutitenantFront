import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { PagedTable } from "@/shared/ui/PagedTable";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Switch } from "@/shared/ui/switch";
import { sortRows } from "@/shared/ui/tableSort";
import { Textarea } from "@/shared/ui/textarea";
import { Pagination } from "@/shared/ui/Pagination";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { DateText } from "@/shared/ui/format/DateText";
import { emptyDocumentReading } from "../lib/documentReading";
import { fetchReadingExamples, fetchReadingStats, readingQueryRoot } from "../api";
import type { FormReading, FormReadingExample, FormReadingStats } from "../types";
import { ReadingFields, type ReadingQuestion } from "./ReadingFields";
import { formatRecordValue } from "../../lib/values";

type FormReference = { id: string; scope: string; canReadExamples: boolean };
type Props = {
  reading: FormReading | null | undefined;
  questions: readonly ReadingQuestion[];
  attachments?: readonly { id: string; label: string }[];
  onChange?: (value: FormReading | null) => void;
  autoLoad?: { enabled: boolean; blockedReason?: string; onChange?: (next: boolean) => void };
  source?: { name?: string | null; version: number } | null;
  form?: FormReference;
  lockAll?: boolean;
  allowCatalogLookup?: boolean;
};

/**
 * Cómo lee la IA los documentos de un formulario: qué se le dice, qué dato encuentra repetidos y si carga sola. Muestra también cómo
 * viene leyendo, para decidir si puede cargar sin revisión.
 */
export function DocumentReadingSection({ reading, questions, attachments = [], onChange, autoLoad, source, form, lockAll, allowCatalogLookup }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const locked = reading?.fields.some((field) => field.lockedValidations?.length);
  if (!reading && !onChange) return null;
  const update = (next: Partial<FormReading>) => { if (reading) onChange?.({ ...reading, ...next }); };
  const attachmentLabel = attachments.find(({ id }) => id === reading?.attachmentFieldId)?.label;
  return <Section title={t("documents.readingTitle")} help={t("documents.readingHelp")}>
    <SectionFields className="flex flex-col gap-4">
      {source && <ReadOnlyField label={t("documents.templateSource")}>{source.name
        ? t("documents.templateSourceNamed", { name: source.name, version: format.formatInteger(source.version) })
        : t("documents.templateSourceUnnamed", { version: format.formatInteger(source.version) })}</ReadOnlyField>}
      {onChange && <div className="flex items-center gap-2">
        <Switch checked={!!reading} aria-label={t("documents.readingTitle")} disabled={locked} onCheckedChange={(checked) => {
          if (locked) return;
          onChange(checked ? emptyDocumentReading() : null);
        }} />
        {locked ? t("documents.locked") : t(reading ? "documents.readingEnabled" : "documents.readingDisabled")}
      </div>}
      {reading && <>
        {onChange ? <FormField label={t("documents.recognition")} required>
          <Textarea value={reading.recognition} onChange={(event) => update({
            recognition: event.target.value, writtenByAi: false,
          })} />
        </FormField> : <ReadOnlyField label={t("documents.recognition")}>{reading.recognition}</ReadOnlyField>}
        {reading.writtenByAi && <p className="text-sm text-[var(--t2)]">{t("documents.aiWritten")}</p>}
        <ReadingFields fields={reading.fields} questions={questions} lockAll={lockAll} allowCatalogLookup={allowCatalogLookup} onChange={onChange
          ? (fields) => update({ fields, duplicateFieldIds: reading.duplicateFieldIds.filter((id) => fields.some(({ fieldId }) => fieldId === id)) })
          : undefined} />
        {onChange ? <>
          <FormField label={t("documents.duplicateFields")} help={t("documents.duplicateHelp")}>
            <Picker multiple value={reading.duplicateFieldIds} options={questions.filter(({ id }) => reading.fields.some(({ fieldId }) => fieldId === id))
              .map(({ id, label }) => ({ value: id, label }))} onChange={(duplicateFieldIds) => update({ duplicateFieldIds })} />
          </FormField>
          <FormField label={t("documents.attachmentField")}>
            <Picker value={reading.attachmentFieldId ?? "off"} options={[{ value: "off", label: t("documents.noAttachment") },
              ...attachments.map(({ id, label }) => ({ value: id, label }))]}
              onChange={(id) => update({ attachmentFieldId: id === "off" ? null : id })} />
          </FormField>
        </> : attachmentLabel && <ReadOnlyField label={t("documents.attachmentField")}>{attachmentLabel}</ReadOnlyField>}
        {autoLoad && <FormField label={t("documents.autoLoad")} help={autoLoad.blockedReason ?? t("documents.autoLoadHelp")}>
          <Switch checked={autoLoad.enabled && !autoLoad.blockedReason} disabled={!!autoLoad.blockedReason || !autoLoad.onChange}
            onCheckedChange={autoLoad.onChange} />
        </FormField>}
        {form && <ReadingPrecision form={form} questions={questions} />}
      </>}
    </SectionFields>
  </Section>;
}

function ReadingPrecision({ form, questions }: { form: FormReference; questions: readonly ReadingQuestion[] }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const [examples, setExamples] = useState(false);
  const [sort, setSort] = useState("-precision");
  const narrow = useMediaQuery("(max-width: 1023px)", { ignorePrint: true });
  const query = useQuery({
    queryKey: [...readingQueryRoot(form.scope, form.id), "stats"],
    queryFn: ({ signal }) => fetchReadingStats(form.id, signal), meta: { silent: true },
  });
  type Row = FormReadingStats["precision"][number];
  const percent = (row: Row) => row.read > 0 ? row.confirmed / row.read : null;
  const columns: Column<Row>[] = [
    { id: "label", header: t("forms:documents.data"), type: "text", mobile: "primary", sortable: true, value: (row) => row.label },
    { id: "read", header: t("forms:documents.readCount"), type: "integer", sortable: true, value: (row) => row.read },
    { id: "confirmed", header: t("forms:documents.confirmed"), type: "integer", sortable: true, value: (row) => row.confirmed },
    { id: "corrected", header: t("forms:documents.corrected"), type: "integer", sortable: true, value: (row) => row.corrected },
    { id: "precision", header: t("forms:documents.precision"), type: "percent", sortable: true, value: percent },
  ];
  return <div className="grid gap-2">
    <h3 className="text-sm font-bold">{t("forms:documents.performance")}</h3>
    {query.data && <p>{t("forms:documents.confirmedRun", { n: format.formatInteger(query.data.confirmedRun) })}</p>}
    {narrow && query.data && query.data.precision.length > 1 ? <FilterBar label={t("forms:documents.performance")} filters={[]} phoneTools="none"
      onClear={() => setSort("-precision")} className="border-0 md:p-0" sort={{ columns, value: sort, onChange: setSort }} /> : null}
    <PagedTable columns={columns} rows={sortRows(query.data?.precision ?? [], columns, sort)} rowKey={(row) => row.fieldId}
      preferList={narrow} mobileRow={(row) => <ListCard title={row.label} fields={[
        { label: t("forms:documents.readCount"), value: format.formatInteger(row.read) },
        { label: t("forms:documents.confirmed"), value: format.formatInteger(row.confirmed) },
        { label: t("forms:documents.corrected"), value: format.formatInteger(row.corrected) },
        { label: t("forms:documents.precision"), value: row.read > 0 ? format.formatPercent(row.confirmed / row.read) : <EmptyValue /> },
      ]} />}
      isLoading={query.isPending} error={query.isError ? apiErrorMessage(query.error, t) : undefined}
      failure={query.error} onRetry={() => void query.refetch()} sort={sort} onSortChange={setSort} emptyTitle={t("forms:documents.noExamples")} />
    {form.canReadExamples && <Button type="button" variant="outline" onClick={() => setExamples(true)} className="justify-self-start">
      {t("forms:documents.examples")}</Button>}
    {form.canReadExamples && examples && <ReadingExamples form={form} questions={questions} onClose={() => setExamples(false)} />}
  </div>;
}

function ReadingExamples({ form, questions, onClose }: { form: FormReference; questions: readonly ReadingQuestion[]; onClose: () => void }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const query = useQuery({
    queryKey: [...readingQueryRoot(form.scope, form.id), "examples", page, size],
    queryFn: ({ signal }) => fetchReadingExamples(form.id, page, size, signal),
    gcTime: 0, meta: { silent: true },
  });
  const byId = new Map(questions.map((question) => [question.id, question]));
  const value = (row: FormReadingExample, data: FormReadingExample["proposed"]) => formatRecordValue(
    data ?? null, { type: byId.get(row.fieldId)?.type ?? "ShortText", decimals: undefined }, format, t);
  const columns: Column<FormReadingExample>[] = [
    { id: "field", header: t("forms:documents.data"), type: "text", mobile: "primary", value: (row) => byId.get(row.fieldId)?.label },
    { id: "proposed", header: t("forms:documents.beforeCorrection"), type: "custom", cell: (row) => value(row, row.proposed) },
    { id: "confirmed", header: t("forms:documents.afterCorrection"), type: "custom", cell: (row) => value(row, row.confirmed) },
    { id: "by", header: t("forms:documents.correctedBy"), type: "text", value: (row) => row.correctedBy },
    { id: "at", header: t("forms:documents.correctedAt"), type: "dateTime", value: (row) => row.correctedAtUtc },
  ];
  const data = query.isError ? undefined : query.data;
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="sm:max-w-4xl">
      <DialogHeader><DialogTitle>{t("forms:documents.examples")}</DialogTitle></DialogHeader>
      <DialogBody>
        {query.error ? <FormError message={apiErrorMessage(query.error, t)} /> : null}
        {phone && data ? <ol className="flex flex-col gap-3">{data.items.map((row) => <li
          key={row.documentId + ":" + row.fieldId + ":" + row.correctedAtUtc} className="rounded-lg border border-[var(--borde)] p-3">
          <ReadOnlyField label={t("forms:documents.data")}>{byId.get(row.fieldId)?.label}</ReadOnlyField>
          <ReadOnlyField label={t("forms:documents.beforeCorrection")}>{value(row, row.proposed)}</ReadOnlyField>
          <ReadOnlyField label={t("forms:documents.afterCorrection")}>{value(row, row.confirmed)}</ReadOnlyField>
          <ReadOnlyField label={t("forms:documents.correctedBy")}>{row.correctedBy}</ReadOnlyField>
          <ReadOnlyField label={t("forms:documents.correctedAt")}><DateText value={row.correctedAtUtc} kind="dateTime" /></ReadOnlyField>
        </li>)}</ol> : <DataTable columns={columns} rows={data?.items ?? []} isLoading={query.isPending}
          rowKey={(row) => row.documentId + ":" + row.fieldId + ":" + row.correctedAtUtc} emptyTitle={t("forms:documents.noExamples")} />}
        {data && data.totalCount > 0 && data.totalPages !== undefined && data.hasPrevious !== undefined && data.hasNext !== undefined &&
          <Pagination page={page} pageSize={size} totalCount={data.totalCount} totalPages={data.totalPages}
            hasPrevious={data.hasPrevious} hasNext={data.hasNext} onPageChange={setPage}
            onPageSizeChange={(next) => { setSize(next); setPage(1); }} />}
      </DialogBody>
    </DialogContent>
  </Dialog>;
}
