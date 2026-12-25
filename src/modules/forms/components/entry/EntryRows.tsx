import { useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/IconButton";
import type { FormEntryOptionSource } from "../../api/entry";
import type { FormEntryQuestion, FormEntrySubmitted } from "../../api/types";
import { newEntryRow, type EntryRowDraft } from "../../lib/entryProjection";
import { isEntryAnswered, selectedEntryOptions, type EntryQuestionErrors, type EntryValue, type EntryValues } from "../../lib/recordForm";
import { RecordRowsCards } from "../records/RecordRowsCards";
import { RecordRowsTable } from "../records/RecordRowsTable";
import { EntryField } from "./EntryField";
import { formatRecordValue } from "../../lib/values";

interface Props {
  readonly question: FormEntryQuestion;
  readonly fields: readonly FormEntryQuestion[];
  readonly draft: readonly EntryRowDraft[];
  readonly items: readonly { values: EntryValues; numbers: ReadonlyMap<string, string | null> }[];
  readonly formId: string;
  readonly versionId: string;
  readonly optionSource?: FormEntryOptionSource;
  readonly compact: boolean;
  readonly disabled?: boolean;
  readonly receipt?: FormEntrySubmitted["calculations"];
  readonly errors?: EntryQuestionErrors;
  /** Cambia solo con una validación nueva; sin él vale `errors`. */
  readonly errorRequest?: object;
  readonly onChange: (rows: readonly EntryRowDraft[]) => void;
  readonly onValidityChange?: (key: string, valid: boolean) => void;
}

type Action = "up" | "down" | "remove";
interface FocusTarget {
  readonly rowId: string;
  readonly action?: Action;
  readonly fieldId?: string;
}

const focusControl = "input:not(:disabled),textarea:not(:disabled),button:not(:disabled):not([data-slot=info-tip]):not([data-entry-action])";

function fieldError(errors: EntryQuestionErrors | undefined, block: string, position: number, field: string) {
  const path = `${block}.${position}.${field}`;
  return errors?.[path] ?? errors?.[`questions.${path}`] ?? errors?.[`answers.${path}`];
}

function receiptCell(value: EntryValue | undefined, question: FormEntryQuestion, format: FormatState, t: TFunction) {
  if (!isEntryAnswered(value)) return formatRecordValue(null, question, format, t);
  if (typeof value === "boolean") return formatRecordValue({ kind: "bool", bool: value }, question, format, t);
  if (typeof value === "string") return question.type === "Date"
    ? formatRecordValue({ kind: "date", date: value }, question, format, t) : value;
  if (value && "kind" in value && value.canonical !== null) {
    return formatRecordValue({ kind: "number", number: value.canonical }, question, format, t);
  }
  return selectedEntryOptions(value).map((option) => option.text).join(", ");
}

/** Los IDs locales identifican el control que viaja con el ítem al cambiarlo de lugar. */
export function EntryRows({ question, fields, draft, items, formId, versionId, optionSource, compact, disabled, errors, errorRequest = errors, receipt, onChange, onValidityChange }: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const labelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const pending = useRef<FocusTarget | "add" | null>(null);
  const previous = useRef<{ request?: object; compact: boolean }>({ compact });
  const [announcement, setAnnouncement] = useState("");
  const minimum = question.rows?.minRows ?? 0;
  const maximum = question.rows?.maxRows ?? minimum;
  const blockId = question.fieldId;
  const blockError = errors?.[blockId] ?? errors?.[`questions.${blockId}`] ?? errors?.[`answers.${blockId}`];
  const issues = draft.map((_, index) => fields.flatMap(({ fieldId, label }, slot) => {
    const error = fieldError(errors, blockId, index, fieldId);
    return error ? [{ fieldId, label, error, id: `${labelId}-${index}-${slot}` }] : [];
  }));
  const firstIssue = issues.findIndex((row) => row.length > 0);
  const errorRowId = draft[firstIssue]?.id;
  const errorField = issues[firstIssue]?.[0]?.fieldId;

  useLayoutEffect(() => {
    const showError = errorRequest !== previous.current.request || (compact !== previous.current.compact && document.activeElement === document.body);
    previous.current = { request: errorRequest, compact };
    const target = pending.current ?? (showError && errorRowId && errorField ? { rowId: errorRowId, fieldId: errorField } : null);
    pending.current = null;
    if (target === "add" || (target === null && showError && blockError)) {
      addButton.current?.focus();
    } else if (target) {
      const row = Array.from(container.current?.querySelectorAll<HTMLElement>("[data-entry-row]") ?? [])
        .find((element) => element.dataset.entryRow === target.rowId);
      const cell = target.fieldId ? Array.from(row?.querySelectorAll<HTMLElement>("[data-entry-cell]") ?? [])
        .find((element) => element.dataset.entryCell === target.fieldId) : row;
      cell?.querySelector<HTMLElement>(target.action ? `[data-entry-action=${target.action}]` : focusControl)?.focus();
    }
  }, [draft, errorRequest, errorRowId, errorField, blockError, compact]);

  function add() {
    if (disabled || draft.length >= maximum) return;
    const next = newEntryRow();
    pending.current = { rowId: next.id };
    onChange([...draft, next]);
  }

  function move(position: number, offset: -1 | 1) {
    const destination = position + offset;
    if (disabled || destination < 0 || destination >= draft.length) return;
    const updated = [...draft];
    [updated[position], updated[destination]] = [updated[destination], updated[position]];
    pending.current = { rowId: draft[position].id, action: offset < 0 ? "up" : "down" };
    setAnnouncement(t("forms:recordEntry.rows.moved", {
      position: format.formatInteger(destination + 1), total: format.formatInteger(draft.length),
    }));
    onChange(updated);
  }

  function remove(position: number) {
    if (disabled || draft.length <= minimum) return;
    const next = draft[position + 1];
    pending.current = next ? { rowId: next.id, action: "remove" } : "add";
    onChange(draft.filter((_, index) => index !== position));
  }

  function change(position: number, fieldId: string, value: EntryValue | undefined) {
    const { id } = draft[position];
    // La opción única del catálogo también pertenece al ítem cuando se toca uno de sus campos.
    const values = { ...items[position]?.values, [fieldId]: value };
    onChange(draft.map((row, index) => index === position ? { id, values } : row));
  }

  const Block = compact ? RecordRowsCards : RecordRowsTable;
  const columns = fields.map((field) => ({
    key: field.fieldId, label: field.label, numeric: field.type === "Number" || field.type === "Calculation",
    calculated: field.type === "Calculation",
  }));

  return <div ref={container} className="flex min-w-0 flex-col gap-2">
    <Block mode="entry" readOnly={!!receipt} label={question.label} columns={columns} rows={draft.map(({ id }, position) => {
      const n = format.formatInteger(position + 1);
      const item = items[position];
      const cells = fields.map((field) => {
        if (field.type === "Calculation") {
          if (receipt) return formatRecordValue(receipt.find((calculation) => calculation.rowIndex === position && calculation.fieldId === field.fieldId)?.value ?? null, field, format, t);
          const value = item?.numbers.get(field.fieldId);
          const currency = field.calculation?.currency;
          return <div key={field.fieldId} className="flex flex-col gap-1 text-[var(--t2)]">
            {compact && <span className="text-[0.84375rem] font-semibold">{field.label}</span>}
            <span className={cn("rounded bg-[var(--s2)]", compact && "px-2 py-1.5")}>{value == null ? t("forms:records.unanswered")
              : currency ? format.formatMoneyDecimalText(value, currency, field.calculation?.decimals ?? 0) : format.formatDecimalText(value)}</span>
          </div>;
        }
        if (receipt) return receiptCell(item?.values[field.fieldId], field, format, t);
        const describedBy = issues[position].find((issue) => issue.fieldId === field.fieldId)?.id;
        // En la tabla, la caja de un número ocupa toda su columna y queda debajo de su rótulo, que va a la derecha.
        return <div key={field.fieldId} data-entry-cell={field.fieldId}
          className={cn("min-w-0", !compact && "[&_[data-slot=label]]:sr-only", !compact && field.type === "Number" && "[&>div]:w-full")}>
          <EntryField question={field} formId={formId} versionId={versionId} disabled={disabled}
            label={compact ? field.label : t("forms:recordEntry.rows.cell", { n, label: field.label })}
            describedBy={describedBy} value={item?.values[field.fieldId]} optionSource={optionSource}
            onChange={(value) => change(position, field.fieldId, value)}
            onValidityChange={(valid) => onValidityChange?.(`${blockId}.${id}.${field.fieldId}`, valid)} />
        </div>;
      });

      return {
        id, position, cells,
        actions: receipt ? undefined : <div className="flex shrink-0 items-center gap-1">
          <IconButton label={t("forms:recordEntry.rows.up", { n })} data-entry-action="up" disabled={disabled}
            aria-disabled={position === 0 || undefined} className="aria-disabled:opacity-50" onClick={() => move(position, -1)}>
            <ArrowUp aria-hidden="true" />
          </IconButton>
          <IconButton label={t("forms:recordEntry.rows.down", { n })} data-entry-action="down" disabled={disabled}
            aria-disabled={position === draft.length - 1 || undefined} className="aria-disabled:opacity-50" onClick={() => move(position, 1)}>
            <ArrowDown aria-hidden="true" />
          </IconButton>
          <IconButton label={t("forms:recordEntry.rows.remove", { n })} data-entry-action="remove" disabled={disabled}
            disabledReason={draft.length <= minimum ? t("forms:recordEntry.rows.minimum", countOf(format, minimum)) : undefined}
            className="text-[var(--peligro)] hover:text-[var(--peligro-tx)]" onClick={() => remove(position)}>
            <Trash2 aria-hidden="true" />
          </IconButton>
        </div>,
        errors: issues[position].length > 0 ? <div role="alert" className="text-sm text-[var(--peligro)]">
          {issues[position].map((issue) => <p id={issue.id} key={issue.fieldId}>
            {t("forms:recordEntry.rows.error", { label: issue.label, error: issue.error })}
          </p>)}
        </div> : undefined,
      };
    })} />
    {blockError && <p role="alert" className="text-sm text-[var(--peligro)]">{blockError}</p>}
    {!receipt && <Button ref={addButton} type="button" variant="outline" disabled={disabled}
      disabledReason={draft.length >= maximum ? t("forms:recordEntry.rows.maximum", countOf(format, maximum)) : undefined}
      onClick={add} className="self-start">{t("forms:recordEntry.rows.add")}</Button>}
    <p role="status" className="sr-only">{announcement}</p>
  </div>;
}
