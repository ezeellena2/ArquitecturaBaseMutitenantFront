import { createElement, type ReactNode } from "react";
import type { TFunction } from "i18next";
import { countOf } from "@/shared/format/countOf";
import { locationCoordinates, locationMapHref } from "@/shared/format/location";
import type { FormatState } from "@/shared/format/useFormat";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue, FormatLoading } from "@/shared/ui/format/EmptyValue";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import type { SortKind } from "@/shared/ui/tableSort";
import type {
  FormRecordChoiceFieldResponse,
  FormRecordColumnResponse,
  FormRecordCompanyResponse,
  FormRecordRespondentResponse,
  FormRecordRowResponse,
  FormRecordValueResponse,
  FormRespondentKind,
} from "../api/types";

export function isFileQuestion(type: FormRecordColumnResponse["type"]): boolean {
  return type === "Photo" || type === "Document";
}

export function recordFileCount(type: FormRecordColumnResponse["type"], count: number, format: FormatState, t: TFunction): string {
  return t(type === "Photo" ? "forms:records.files.photos" : "forms:records.files.documents", countOf(format, count));
}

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

/** Un número de una pregunta («1.217.381,00»): con sus decimales y los separadores de la cultura, sin pasar por `Number`. */
export function formatQuestionNumber(format: FormatState, canonical: string, decimals: number | null | undefined): string {
  return format.formatDecimalText(padCanonicalDecimal(canonical, decimals));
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
    case "Calculation":
      return "number";
    case "Date":
      return "date";
    case "YesNo":
      return "boolean";
    default:
      return "text";
  }
}

/** Lo que alcanza para nombrar a quien respondió: si es una cuenta o un cliente, cuando se sabe, y su nombre. */
type RespondentNaming = { readonly kind?: FormRespondentKind | null; readonly name?: string | null };

/** El nombre de quien respondió (precisión 6): el suyo, «Cliente» si es un cliente sin WhatsApp, o `null` si no hay dato. */
function knownRespondentName(respondent: RespondentNaming, t: TFunction): string | null {
  const trimmed = respondent.name?.trim();
  if (trimmed) return trimmed;
  return respondent.kind === "Contact" ? t("forms:records.respondent.customerFallback") : null;
}

/** Celda «Cargó» (precisión 6 y decisión 206): sin insignia pegada al nombre. */
export function formatRespondentCell(respondent: FormRecordRespondentResponse, t: TFunction): ReactNode {
  return knownRespondentName(respondent, t)
    ?? createElement("span", { className: "text-[var(--t3)]" }, t("forms:records.respondent.unknownPerson"));
}

/**
 * El nombre de quien respondió en una frase («La respondió Tomás Acosta…») o en una fila de «Quién cargó» del tablero, que lo dice
 * igual que la planilla: sin dato, «Persona sin información».
 */
export function formatRespondentName(respondent: RespondentNaming, t: TFunction): string {
  return knownRespondentName(respondent, t) ?? t("forms:records.respondent.unknownPerson");
}

/**
 * El canal de una respuesta, como lo guarda el back (`whatsapp`, contrato de la E14): «WhatsApp» traducido; un canal que esta
 * versión todavía no conoce, tal cual llega.
 */
export function formatChannel(channel: string, t: TFunction): string {
  return channel === "whatsapp" ? t("forms:records.channels.WhatsApp") : channel === "web" ? t("forms:records.channels.App") : channel;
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

/**
 * Lo que sellaron las opciones elegidas en un dato de catálogo (`key`, decisión 263), en el orden en que se eligieron y sin
 * los vacíos. Una pregunta sin opciones elegidas, o que no es de elegir, no sella nada.
 */
export function sealedFieldValues(
  value: FormRecordValueResponse | null | undefined,
  key: string,
): FormRecordChoiceFieldResponse[] {
  if (!value || !("choices" in value)) return [];
  const matched: FormRecordChoiceFieldResponse[] = [];
  for (const choice of value.choices) {
    const found = choice.fields.find((item) => item.key === key);
    if (found && found.value !== "") {
      matched.push(found);
    }
  }
  return matched;
}

/** Los valores de un dato sellado como un solo dato (263): una fecha sola con su formato, y varios separados por coma. */
export function formatSealedFieldValues(matched: readonly FormRecordChoiceFieldResponse[], format: FormatState): ReactNode {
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
  return formatRecordValue(row.values[column.fieldId] ?? null, column, format, t);
}

/** Formato común a la planilla y a cada ítem del detalle. */
export function formatRecordValue(
  value: FormRecordValueResponse | null,
  column: Pick<FormRecordColumnResponse, "type" | "decimals" | "catalogField">,
  format: FormatState,
  t: TFunction,
): ReactNode {
  if (value == null) {
    return createElement("span", { className: "text-[var(--t3)]" }, t("forms:records.unanswered"));
  }
  if (value.kind === "hidden") {
    return createElement("span", { className: "text-[var(--t3)]" }, t("forms:records.hidden"));
  }

  if (column.catalogField) {
    const matched = sealedFieldValues(value, column.catalogField.key);
    return matched.length === 0 ? createElement(EmptyValue) : formatSealedFieldValues(matched, format);
  }

  if (value.kind === "money") {
    return createElement(MoneyText, { value: { amount: value.amount, currency: value.currency } });
  }
  if (value.kind === "rows") {
    return t("forms:records.items", countOf(format, value.count));
  }

  if (value.kind === "location") {
    const coordinates = locationCoordinates(value);
    const href = locationMapHref(value);
    return href && coordinates ? createElement("a", {
      href, target: "_blank", rel: "noopener noreferrer", title: t("forms:location.map"),
      className: "relative z-10 font-semibold text-[var(--marca-tx)] tabular-nums hover:underline",
    }, coordinates) : createElement(EmptyValue);
  }

  if ("text" in value) {
    return value.text;
  }

  if ("number" in value) {
    if (format.isLoading) {
      return createElement(FormatLoading, { className: "inline-block text-right tabular-nums" });
    }
    const text = formatQuestionNumber(format, value.number, column.decimals);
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

  if ("files" in value && value.files.length > 0) {
    return recordFileCount(column.type, value.files.length, format, t);
  }

  return createElement(EmptyValue);
}
