import { createElement, type ReactNode } from "react";
import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue, FormatLoading } from "@/shared/ui/format/EmptyValue";
import type { SortKind } from "@/shared/ui/tableSort";
import type {
  FormRecordChoiceFieldResponse,
  FormRecordColumnResponse,
  FormRecordCompanyResponse,
  FormRecordRespondentResponse,
  FormRecordRowResponse,
  FormRespondentKind,
} from "../api/types";

/** Completa con ceros la parte fraccionaria de un decimal canónico según `decimals`, sin pasar por `Number`. */
export function padCanonicalDecimal(canonical: string, decimals: number | null | undefined): string {
  if (decimals == null || decimals <= 0) return canonical;
  const match = /^([+-]?\d+)(?:\.(\d+))?$/.exec(canonical);
  if (!match || !match[1]) return canonical;
  const integer = match[1];
  const fraction = match[2] ?? "";
  const padded = fraction.length >= decimals ? fraction : fraction.padEnd(decimals, "0");
  return `${integer}.${padded}`;
}

/** Encabezado visible de una columna dinámica («Proveedor» o «Proveedor · CUIT», decisión 263). */
export function columnHeaderLabel(column: FormRecordColumnResponse): string {
  if (!column.catalogField) return column.label;
  const suffix = ` · ${column.catalogField.name}`;
  return column.label.endsWith(suffix) ? column.label : `${column.label}${suffix}`;
}

/** Sentido útil de orden de una columna dinámica (decisión 264). */
export function columnSortKind(column: FormRecordColumnResponse): SortKind {
  if (column.catalogField) {
    return "text";
  }
  switch (column.type) {
    case "Number":
      return "number";
    case "Date":
      return "date";
    case "YesNo":
      return "boolean";
    default:
      return "text";
  }
}

/** Celda «Cargó» (precisión 6 y decisión 206): sin insignia pegada al nombre. */
export function formatRespondentCell(respondent: FormRecordRespondentResponse, t: TFunction): ReactNode {
  const trimmed = respondent.name?.trim();
  if (trimmed) return trimmed;
  if (respondent.kind === "Contact") {
    return t("forms:records.respondent.customerFallback");
  }
  return createElement("span", { className: "text-[var(--t3)]" }, t("forms:records.respondent.unknownPerson"));
}

/** Celda «Es cliente» (decisión 206): «Sí» si respondió un cliente y «—» si respondió un miembro. */
export function formatCustomerCell(kind: FormRespondentKind): ReactNode {
  return kind === "Contact" ? createElement(BooleanText, { value: true }) : createElement(EmptyValue);
}

/** Celda «Empresas»: nombres separados por coma o «—» si no había empresas asociadas. */
export function formatCompaniesCell(companies: readonly FormRecordCompanyResponse[]): ReactNode {
  if (companies.length === 0) return createElement(EmptyValue);
  return companies.map((company) => company.name).join(", ");
}

function formatSealedChoiceFieldText(field: FormRecordChoiceFieldResponse, format: FormatState): string {
  switch (field.type) {
    case "Catalog":
      return field.text ?? String(field.value);
    case "YesNo": {
      const boolValue = typeof field.value === "boolean" ? field.value : field.value === "true";
      return format.formatBoolean(boolValue);
    }
    case "Date":
      return format.formatDate(String(field.value));
    case "WholeNumber":
    case "DecimalNumber":
      return format.formatDecimalText(String(field.value));
    case "Text":
      return String(field.value);
  }
}

function formatSubcolumnCell(
  row: FormRecordRowResponse,
  column: FormRecordColumnResponse,
  format: FormatState,
): ReactNode {
  const catalogField = column.catalogField;
  if (!catalogField) return createElement(EmptyValue);
  const raw = row.values[column.fieldId];
  if (!raw || !("choices" in raw) || raw.choices.length === 0) {
    return createElement(EmptyValue);
  }

  const matched: FormRecordChoiceFieldResponse[] = [];
  for (const choice of raw.choices) {
    const found = choice.fields.find((item) => item.key === catalogField.key);
    if (found && found.value !== "") {
      matched.push(found);
    }
  }

  if (matched.length === 0) {
    return createElement(EmptyValue);
  }

  if (matched.length === 1 && matched[0]?.type === "Date") {
    return createElement(DateText, { value: String(matched[0].value), kind: "date" });
  }

  if (format.isLoading) {
    return createElement(FormatLoading);
  }

  return matched.map((item) => formatSealedChoiceFieldText(item, format)).join(", ");
}

/**
 * Formatea una celda de pregunta o subcolumna sellada (decisión 263 y precisión 5):
 * - clave ausente en `row.values` -> «—» (`EmptyValue`, no existía en esa versión);
 * - `null` en `row.values` -> «Sin respuesta»;
 * - `0` y `false` se distinguen de vacío;
 * - «elegir varias» va en su orden, separado con coma.
 */
export function formatRecordCell(
  row: FormRecordRowResponse,
  column: FormRecordColumnResponse,
  format: FormatState,
  t: TFunction,
): ReactNode {
  if (!Object.hasOwn(row.values, column.fieldId)) {
    return createElement(EmptyValue);
  }

  // Una subcolumna «pregunta · campo» de una pregunta que quedó vacía dice lo mismo que su pregunta.
  const value = row.values[column.fieldId];
  if (value == null) {
    return createElement("span", { className: "text-[var(--t3)]" }, t("forms:records.unanswered"));
  }

  if (column.catalogField) {
    return formatSubcolumnCell(row, column, format);
  }

  if ("text" in value) {
    return value.text;
  }

  if ("number" in value) {
    if (format.isLoading) {
      return createElement(FormatLoading, { className: "inline-block text-right tabular-nums" });
    }
    const text = format.formatDecimalText(padCanonicalDecimal(value.number, column.decimals));
    return createElement("span", { className: "inline-block text-right tabular-nums" }, text);
  }

  if ("date" in value) {
    return createElement(DateText, { value: value.date, kind: "date" });
  }

  if ("bool" in value) {
    return createElement(BooleanText, { value: value.bool });
  }

  if ("choices" in value) {
    if (value.choices.length === 0) {
      return createElement(EmptyValue);
    }
    return value.choices.map((choice) => choice.label).join(", ");
  }

  return createElement(EmptyValue);
}
