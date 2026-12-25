import type { TFunction } from "i18next";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/ui/table";
import type { FormDocumentField } from "../documents/types";
import { formatRecordValue } from "../lib/values";
import type { ProposalPreview } from "./proposalPreview";

// Las columnas toman el ancho de lo que llevan y ninguna baja de su palabra más larga; una palabra se parte solo si pasa el
// tope de la celda. Si no entran todas, se desplaza la tabla adentro de su caja, no la página.
const cellClass = "max-w-60 px-1.5 whitespace-normal wrap-break-word";
// Con la tarjeta angosta (el teléfono, o la tableta con las conversaciones a la vista), Obligatoria no va como columna: va con
// su asterisco al lado de la pregunta, como en el editor.
const wideCell = `${cellClass} hidden @lg:table-cell`;
// Lo mismo para los rótulos: su columna no baja de su palabra más larga.
const labelsClass = "[&>dt]:wrap-break-word";

type Question = NonNullable<ProposalPreview["questions"]>[number];

/** De dónde salen las opciones de la pregunta: su catálogo, o las que trae la propuesta. */
function optionsOf(question: Question, t: TFunction<"forms">): string | undefined {
  return question.catalogName ? t("authoring.existingNamedCatalog", { name: question.catalogName })
    : question.catalogId ? t("authoring.existingCatalog") : question.options?.map((option) => option.label).join(", ");
}

export function ProposalPreviewBody({ preview, changedQuestionIds }: {
  preview: ProposalPreview;
  changedQuestionIds?: readonly string[];
}) {
  return <div className="@container grid min-w-0 gap-2">
    {preview.description ? <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{preview.description}</p> : null}
    {preview.questions || preview.prefix ? <FormPreview preview={preview} changedQuestionIds={changedQuestionIds} />
      : <CatalogPreview preview={preview} />}
  </div>;
}

function FormPreview({ preview, changedQuestionIds }: {
  preview: ProposalPreview;
  changedQuestionIds?: readonly string[];
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const questions = preview.questions ?? [];
  const samples = new Map(preview.samples?.flatMap((sample) => sample ? [[sample.fieldId, sample.proposed] as const] : []));
  const showSamples = !!preview.reading && questions.some((question) => samples.has(question.fieldId));
  const showOptions = questions.some((question) => optionsOf(question, t));
  const changed = new Set(changedQuestionIds);
  const count = t("authoring.questionsCount", { count: questions.length, number: format.formatInteger(questions.length) });
  return <>
    {preview.prefix || preview.reading ? <DetailGrid className={labelsClass} items={[
      ...(preview.prefix ? [{ key: "prefix", label: t("formEditor.fields.prefix"), value: preview.prefix }] : []),
      ...(preview.reading ? [{ key: "reading", label: t("authoring.readsDocuments"), value: <BooleanText value /> }] : []),
    ]} /> : null}
    {questions.length > 0 && <>
      <Table tabIndex={0} aria-label={count}>
        <TableHeader><TableRow>
          <TableHead className={cellClass}>{t("authoring.number")}</TableHead>
          <TableHead className={cellClass}>{t("authoring.question")}</TableHead>
          <TableHead className={cellClass}>{t("authoring.type")}</TableHead>
          {showOptions && <TableHead className={cellClass}>{t("authoring.options")}</TableHead>}
          {showSamples && <TableHead className={cellClass}>{t("authoring.documentSample")}</TableHead>}
          <TableHead className={wideCell}>{t("authoring.required")}</TableHead>
        </TableRow></TableHeader>
        <TableBody>{questions.filter((question) => !question.rowsOf).map((question, index) => <Fragment key={question.fieldId}>
          <QuestionRow question={question} number={format.formatInteger(index + 1)} changed={changed.has(question.fieldId)} showOptions={showOptions}
            sample={showSamples ? samples.get(question.fieldId) ?? null : undefined} />
          {question.type === "Rows" && questions.filter((child) => child.rowsOf === question.fieldId).map((child, childIndex) =>
            <QuestionRow key={child.fieldId} question={child} changed={changed.has(child.fieldId)} showOptions={showOptions} nested
              number={`${format.formatInteger(index + 1)}.${format.formatInteger(childIndex + 1)}`}
              sample={showSamples ? samples.get(child.fieldId) ?? null : undefined} />)}
        </Fragment>)}</TableBody>
      </Table>
      <p className="text-xs text-[var(--t2)]">{count}</p>
    </>}
  </>;
}

function QuestionRow({ question, number, changed, showOptions, nested, sample }: {
  question: Question;
  number: string;
  changed: boolean;
  /** Alguna pregunta de la propuesta tiene opciones: la tabla lleva su columna. */
  showOptions: boolean;
  nested?: boolean;
  sample?: FormDocumentField["proposed"];
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const cell = `${cellClass} align-top`;
  return <TableRow>
    <TableCell className={cell}>{number}</TableCell>
    <TableCell className={cell}>
      <span className={nested ? "block ps-2" : undefined}>{question.label}{question.required ? <span className="@lg:hidden">
        <span aria-hidden="true" className="whitespace-nowrap text-[var(--t2)]">{" *"}</span><span className="sr-only">{`, ${t("authoring.required")}`}</span>
      </span> : null}</span>
      {changed ? <> <span className="block text-xs text-[var(--t2)]">{t("authoring.new")}</span></> : null}
    </TableCell>
    <TableCell className={cell}>{format.formatEnum("FormQuestionType", question.type)}</TableCell>
    {showOptions && <TableCell className={cell}>{optionsOf(question, t) || <EmptyValue />}</TableCell>}
    {sample !== undefined && <TableCell className={cell}>{sample ? formatRecordValue(sample, question, format, t) : <EmptyValue />}</TableCell>}
    <TableCell className={`${wideCell} align-top`}><BooleanText value={question.required} /></TableCell>
  </TableRow>;
}

function sheetColumnName(index: number): string {
  let label = "";
  while (index > 0) {
    index -= 1;
    label = String.fromCharCode(65 + index % 26) + label;
    index = Math.floor(index / 26);
  }
  return label;
}

function CatalogPreview({ preview }: { preview: ProposalPreview }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const fields = preview.fields ?? [];
  const rows = preview.rows?.slice(0, 3) ?? [];
  const columns = new Map(preview.columns?.flatMap((column) => typeof column === "string" ? [] : [[column.key, column] as const]) ?? []);
  const combinedCode = columns.has("code") && columns.get("code")?.column === columns.get("text")?.column;
  const code = combinedCode ? t("authoring.codeAndOption") : t("catalog.columns.code");
  const fieldTotal = t("authoring.fieldsCount", { count: fields.length, number: format.formatInteger(fields.length) });
  const rowTotal = preview.total === undefined ? undefined
    : t("authoring.rowsCount", { count: preview.total, number: format.formatInteger(preview.total) });
  const summary = [preview.valueType && format.formatEnum("FormCatalogValueType", preview.valueType), fieldTotal, rowTotal].filter(Boolean).join(" · ");
  const remainder = Math.max(0, (preview.total ?? rows.length) - rows.length);
  const names = [
    { key: "code", label: code },
    ...(!combinedCode ? [{ key: "text", label: t("catalog.columns.text") }] : []),
    ...(columns.has("detail") || rows.some((row) => row.detail) ? [{ key: "detail", label: t("catalog.columns.detail") }] : []),
    ...(columns.has("value") || rows.some((row) => row.value) ? [{ key: "value", label: t("catalog.columns.value") }] : []),
    ...fields.map((field) => ({ key: field.key, label: field.name })),
  ];
  return <>
    <p className="text-sm">{summary}</p>
    {columns.size > 0 ? <DetailGrid className={labelsClass} items={names.flatMap(({ key, label }) => {
      const column = columns.get(key);
      if (!column) return [];
      const value = t("authoring.column", { letter: sheetColumnName(column.column) });
      return [{ key, label, value: [value, column.header].filter(Boolean).join(" · ") }];
    })} /> : fields.length > 0 ? <DetailGrid className={labelsClass} items={[{ key: "fields", label: t("authoring.fields"), value: fields.map((field) => field.name).join(", ") }]} /> : null}
    {rows.length > 0 && <Table tabIndex={0} aria-label={t("authoring.sampleRows")}>
      <TableHeader><TableRow>{names.map(({ key, label }) => <TableHead key={key} className={cellClass}>{label}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map((row, index) => {
        const values = new Map(Object.entries(row.fields ?? {}));
        values.set("code", (combinedCode ? row.code ?? row.text : row.code) ?? null);
        values.set("text", row.text);
        values.set("detail", row.detail ?? null);
        values.set("value", row.value ?? null);
        return <TableRow key={index}>{names.map(({ key }) =>
          <TableCell key={key} className={cellClass}>{values.get(key) || <EmptyValue />}</TableCell>)}
        </TableRow>;
      })}</TableBody>
    </Table>}
    {rows.length > 0 && remainder > 0 && <p className="text-xs text-[var(--t2)]">
      {t("authoring.moreRows", { count: remainder, number: format.formatInteger(remainder) })}
    </p>}
  </>;
}
