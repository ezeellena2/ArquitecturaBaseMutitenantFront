import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { EntryDependentSummaries } from "../../hooks/useEntryDependentOptions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { ChevronDownIcon } from "@/shared/ui/icons";
import { FormatLoading } from "@/shared/ui/format/EmptyValue";
import { loadingBlock } from "@/shared/ui/PageLoading";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/ui/tooltip";
import type { FormEntry, FormEntryQuestion, FormEntrySubmitted, FormRecordDetailResponse } from "../../api/types";
import type { FormEntryOptionSource } from "../../api/entry";
import { changeEntryValue } from "../../lib/entryDraft";
import { entryProjection, entryRowValues, type EntryRowDrafts } from "../../lib/entryProjection";
import { formatRecordValue, isFileQuestion } from "../../lib/values";
import {
  buildEntryRecordZones, buildRecordZones, columnsForZoneWidth, packZoneRows, selectedEntryOptions,
  withRetainedEntryFiles, type EntryFiles, type EntryQuestionErrors, type EntryValue, type EntryValues, type RecordFormZone, type RecordZoneColumns,
} from "../../lib/recordForm";
import { EntryField } from "../entry/EntryField";
import { EntryFiles as EntryFilesField } from "../entry/EntryFiles";
import { EntryLocation, ReadLocation } from "../entry/EntryLocation";
import { EntryRows } from "../entry/EntryRows";
import { RecordValueField } from "./RecordValues";
import { RecordRowsCards } from "./RecordRowsCards";
import { RecordRowsTable } from "./RecordRowsTable";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";

/** Mientras carga (tableros FRM-Respuesta y FRM-Respuesta-Completa, .esq): renglones de carga en lugar de las zonas. */
const loadingBars = ["w-[60%]", "w-[85%]", "w-[72%]", "w-[90%]", "w-[66%]"] as const;

export function RecordLoadingBars({ className }: { readonly className?: string }) {
  const { t } = useTranslation("common");
  return (
    <div role="status" aria-label={t("common:states.loading")} className={cn("flex flex-col gap-3.5", className)}>
      {loadingBars.map((width) => <span key={width} className={cn(loadingBlock, "h-3", width)} />)}
    </div>
  );
}

/**
 * Las columnas salen del ancho de la zona y no del de la pantalla (87), medido con `ResizeObserver`: la misma respuesta
 * va en dos columnas en la vista rápida, en tres a todo el ancho y en una en el teléfono. Se mide antes de pintar, para que
 * la lectura no salte de una grilla a otra; sin medida (jsdom), una columna.
 */
function useZoneColumns(ref: RefObject<HTMLElement | null>): RecordZoneColumns {
  const [columns, setColumns] = useState<RecordZoneColumns>(1);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = (width: number) => {
      if (width > 0) setColumns(columnsForZoneWidth(width, Number.parseFloat(getComputedStyle(document.documentElement).fontSize)));
    };
    measure(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => measure(entries[0]?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return columns;
}

/**
 * Una zona (88, tablero FRM-Respuesta, .e15-z): el título en su banda arena y la flecha que la pliega; plegada, la banda
 * dice cuántas se respondieron («4 de 5 respondidas»). Arranca abierta. Los renglones se arman con las columnas en uso,
 * con una línea entre renglones.
 */
function RecordZone<Item extends { readonly key: string; readonly fullRow: boolean }>({ zone, renderItem, summary, errorRequest }: {
  readonly zone: RecordFormZone<Item>;
  readonly renderItem: (item: Item, columns: RecordZoneColumns) => ReactNode;
  readonly summary?: string;
  readonly errorRequest?: object;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState({ open: true, request: errorRequest });
  const { open } = expanded;
  // Una validación nueva abre la zona, conservando después la decisión de quien la pliega.
  if (expanded.request !== errorRequest) {
    setExpanded({ open: errorRequest ? true : open, request: errorRequest });
  }
  const columns = useZoneColumns(sectionRef);
  const rows = useMemo(() => packZoneRows(zone.groups, columns), [zone.groups, columns]);
  const toggleLabel = t(open ? "forms:recordDetail.collapseZone" : "forms:recordDetail.expandZone", { zone: zone.title });

  return (
    <section ref={sectionRef} aria-labelledby={headingId}
      className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
      <header className={cn("flex min-h-11 items-center gap-2 bg-[var(--cab)] pr-2 pl-4", open && "border-b border-[var(--borde-cab)]")}>
        <h2 id={headingId} className="min-w-0 flex-1 py-2 text-[0.8125rem] font-semibold text-[var(--t1)] wrap-break-word">{zone.title}</h2>
        {open ? null : (
          <span className="shrink-0 text-[0.8125rem] whitespace-nowrap text-[var(--t2)]">
            {summary ?? t("forms:recordDetail.answeredSummary", { answered: format.formatInteger(zone.answeredCount), total: format.formatInteger(zone.totalCount) })}
          </span>
        )}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-expanded={open} aria-label={toggleLabel} onClick={() => setExpanded({ ...expanded, open: !open })}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] text-[var(--t2)] hover:bg-[var(--s3)] hover:text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
                {/* Abierta, la flecha mira para arriba; plegada, para abajo (.e15-zc .ib). */}
                <ChevronDownIcon strokeWidth={2} className={cn("size-4", open && "rotate-180")} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{toggleLabel}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </header>
      {open ? rows.map((row, index) => (
        <div key={row[0]?.key} data-zone-row="" data-columns={columns}
          className={cn("grid items-start gap-4 px-4 py-3", index > 0 && "border-t border-[var(--borde)]",
            columns === 3 ? "grid-cols-3" : columns === 2 ? "grid-cols-2" : "grid-cols-1")}>
          {row.map((item) => (
            <div key={item.key} className={cn("min-w-0", item.fullRow && "col-span-full")}>
              {renderItem(item, columns)}
            </div>
          ))}
        </div>
      )) : null}
    </section>
  );
}

/**
 * La respuesta leída como el formulario (263, 266 y 269), en la versión con que se cargó: sus zonas, las preguntas en el
 * orden del autor y cada una su control de solo lectura. La usan la vista rápida y la pantalla completa.
 */
interface ReadRecordFormProps {
  readonly mode?: "read";
  readonly detail: Pick<FormRecordDetailResponse, "id" | "questions" | "titles" | "values" | "submittedAtUtc">;
  readonly formId: string;
  readonly scopeKey: string;
  readonly compact?: boolean;
}

export interface EntryRecordFormProps {
  readonly mode: "entry" | "correction";
  readonly formId: string;
  readonly entry: Pick<FormEntry, "versionId" | "questions" | "titles"> & Partial<Pick<FormEntry, "maxFileBytes">>;
  readonly values: EntryValues;
  readonly files?: EntryFiles;
  readonly rowDrafts?: EntryRowDrafts;
  readonly errors?: EntryQuestionErrors;
  /**
   * Cambia solo con una validación nueva (un intento de enviar o un error del servidor): abre las zonas con errores y lleva
   * el foco al ítem con error. Sin él vale `errors`, que entonces tiene que cambiar solo con esa validación.
   */
  readonly errorRequest?: object;
  readonly compact?: boolean;
  readonly disabled?: boolean;
  readonly upload?: { readonly progress: number | null };
  readonly receipt?: FormEntrySubmitted["calculations"];
  readonly dependentOptions?: EntryDependentSummaries;
  readonly optionSource?: FormEntryOptionSource;
  readonly retained?: EntryFiles<{ id: string; name: string; size: number }>;
  readonly onRemoveRetained?: (id: string) => void;
  readonly before?: (question: FormEntryQuestion, value: EntryValue | undefined) => ReactNode;
  readonly onChange: (values: EntryValues) => void;
  readonly onFilesChange?: (files: EntryFiles) => void;
  readonly onRowsChange?: (rows: EntryRowDrafts) => void;
  readonly onValidityChange?: (fieldId: string, valid: boolean) => void;
  readonly renderSpecial?: (question: FormEntryQuestion, error: string | undefined, compact: boolean) => ReactNode;
}

function ReadRecordForm({ detail, formId, scopeKey, compact = false }: ReadRecordFormProps) {
  const { t } = useTranslation("forms");
  const firstZoneTitle = t("forms:recordDetail.defaultZone");
  const filesZoneTitle = t("forms:recordDetail.filesZone");
  const zones = useMemo(() => buildRecordZones(detail, firstZoneTitle, filesZoneTitle), [detail, firstZoneTitle, filesZoneTitle]);
  const location = { scopeKey, formId, recordId: detail.id, submittedAtUtc: detail.submittedAtUtc };

  return (
    <div className="flex flex-col gap-2.5">
      {zones.map((zone) => <RecordZone key={`${detail.id}:${zone.id}`} zone={zone} renderItem={(item, columns) => {
        if (item.kind !== "rows") return <RecordValueField item={item} location={location} definition={detail.questions} />;
        if (!item.value?.rows?.length) return <ReadOnlyField label={item.label}>{t("forms:records.unanswered")}</ReadOnlyField>;
        const Block = compact || columns === 1 ? RecordRowsCards : RecordRowsTable;
        return <Block label={item.label} rows={item.value.rows} questions={item.questions} definition={detail.questions} />;
      }} />)}
    </div>
  );
}

function EntryRecordForm({ formId, entry, values, files, rowDrafts, errors, errorRequest = errors, compact = false, disabled, upload, receipt, dependentOptions,
  optionSource, retained, onRemoveRetained, before,
  onChange, onFilesChange, onRowsChange, onValidityChange, renderSpecial }: EntryRecordFormProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [cleared, setCleared] = useState<ReadonlySet<string>>(new Set());
  const firstZoneTitle = t("forms:recordDetail.defaultZone");
  const filesZoneTitle = t("forms:recordDetail.filesZone");
  const rows = useMemo(() => entryRowValues(rowDrafts ?? {}), [rowDrafts]);
  const attachments = useMemo(() => withRetainedEntryFiles(files ?? {}, retained), [files, retained]);
  const projection = useMemo(() => entryProjection(entry.questions, values, attachments, rows), [entry.questions, values, attachments, rows]);
  const questions = useMemo(() => new Map(entry.questions.map((question) => [question.fieldId, question])), [entry.questions]);
  const zones = useMemo(() => buildEntryRecordZones(entry, projection.visible, projection.answeredFields, firstZoneTitle, filesZoneTitle),
    [entry, projection.visible, projection.answeredFields, firstZoneTitle, filesZoneTitle]);

  function change(fieldId: string, value: EntryValue | undefined) {
    const update = changeEntryValue(entry.questions, projection.draft, fieldId, value);
    setCleared((previous) => previous.has(fieldId) || update.cleared.length > 0
      ? new Set([...previous].filter((id) => id !== fieldId).concat(update.cleared)) : previous);
    onChange(update.next);
  }

  function errorFor(fieldId: string) {
    return errors?.[fieldId] ?? errors?.[`questions.${fieldId}`] ?? errors?.[`answers.${fieldId}`];
  }

  return <div className="flex flex-col gap-2.5">
    {upload && <progress className="h-1 w-full accent-[var(--marca)]" max={1} value={upload.progress ?? undefined}
      aria-label={t("forms:recordEntry.files.uploading")} />}
    {zones.map((zone) => {
      const fields = zone.groups.flatMap((group) => group.items);
      const zoneRequest = fields.some(({ key, question }) => errorFor(key) || (question.type === "Rows" &&
        Object.keys(errors ?? {}).some((path) => path.replace(/^(?:answers|questions)\./, "").startsWith(`${key}.`))))
        ? errorRequest : undefined;
      const photos = fields.reduce((count, { question }) => count + (question.type === "Photo" ? attachments[question.fieldId]?.length ?? 0 : 0), 0);
      const documents = fields.reduce((count, { question }) => count + (question.type === "Document" ? attachments[question.fieldId]?.length ?? 0 : 0), 0);
      const fileSummary = [
        photos > 0 ? t("forms:records.files.photos", countOf(format, photos)) : null,
        documents > 0 ? t("forms:recordDetail.attachedFiles", countOf(format, documents)) : null,
      ].filter(Boolean).join(" · ");
      return <RecordZone key={`${entry.versionId}:${zone.id}`} zone={zone} errorRequest={zoneRequest}
        summary={fileSummary || undefined} renderItem={({ question, key }, columns) => {
          const error = errorFor(key);
          if (question.type === "Location") {
            const selected = projection.values[key];
            const point = selected && typeof selected === "object" && "latitude" in selected ? selected : undefined;
            return receipt ? <ReadLocation label={question.label} point={point} />
              : <><EntryLocation question={question} value={point} error={error} disabled={disabled} onChange={(value) => change(key, value)} />
                {before?.(question, selected)}</>;
          }
          const source = question.dependsOnFieldId;
          const dependsOn = source ? {
            label: questions.get(source)?.label ?? "",
            selected: selectedEntryOptions(projection.values[source])[0]?.id,
            changed: cleared.has(key) && !projection.answeredFields.has(key),
            missingData: dependentOptions?.get(key)?.missingData,
            total: dependentOptions?.get(key)?.total,
          } : undefined;
          if (question.type === "Calculation") {
            if (receipt) return <ReadOnlyField label={question.label} narrow>
              {formatRecordValue(receipt.find((item) => item.rowIndex == null && item.fieldId === key)?.value ?? null, question, format, t)}
            </ReadOnlyField>;
            const number = projection.numbers.get(key);
            const currency = question.calculation?.currency;
            return <ReadOnlyField label={question.label} narrow>
              {number == null ? t("forms:records.unanswered") : format.isLoading ? <FormatLoading /> : currency
                ? format.formatMoneyDecimalText(number, currency, question.calculation?.decimals ?? 0)
                : format.formatDecimalText(number)}
            </ReadOnlyField>;
          }
          if (isFileQuestion(question.type) && (onFilesChange || receipt) && entry.maxFileBytes !== undefined) {
            const otherFiles = projection.shown.flatMap((other) => other.fieldId === key ? [] : attachments[other.fieldId] ?? []);
            return <EntryFilesField question={question} files={files?.[key] ?? []} otherFiles={otherFiles}
              retained={retained?.[key]} onRemoveRetained={onRemoveRetained}
              maxFileBytes={entry.maxFileBytes} error={error} disabled={disabled} readOnly={!!receipt}
              onChange={(next) => onFilesChange?.({ ...files, [key]: next })} />;
          }
          const block = projection.blocks.get(key);
          if (block && (onRowsChange || receipt)) {
            return <EntryRows question={question} formId={formId} versionId={entry.versionId} optionSource={optionSource} compact={compact || columns === 1}
              fields={block.fields} items={block.items} draft={rowDrafts?.[key] ?? []} disabled={disabled} errors={errors} errorRequest={errorRequest} receipt={receipt}
              onChange={(next) => onRowsChange?.({ ...rowDrafts, [key]: next })} onValidityChange={onValidityChange} />;
          }
          return renderSpecial?.(question, error, compact || columns === 1) ?? <>
            <EntryField question={question} formId={formId} versionId={entry.versionId} dependsOn={dependsOn} optionSource={optionSource}
              value={projection.values[key]} error={error} disabled={disabled}
              onChange={(value) => change(key, value)} onValidityChange={(valid) => onValidityChange?.(key, valid)} />
            {before?.(question, projection.values[key])}
          </>;
        }} />;
    })}
  </div>;
}

export function RecordForm(props: ReadRecordFormProps | EntryRecordFormProps) {
  return "detail" in props ? <ReadRecordForm {...props} /> : <EntryRecordForm key={props.entry.versionId} {...props} />;
}
