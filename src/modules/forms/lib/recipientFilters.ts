import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { FormRecipientFilterInput, FormRecipientFilterMode, FormRecipientFilterResponse } from "../api/types";
import { editableValue } from "./catalogValues";

export type RecipientFilterMode = NonNullable<FormRecipientFilterMode>;

/**
 * Un filtro de «Qué opciones ve cada persona» en el borrador de una pregunta de un catálogo (E16): fijo («Rubro es Frío») o
 * según quien lo recibe («Zona es la zona de quien lo recibe»). Los nombres son los que trae la lectura, para quien no puede
 * leer el catálogo ni los datos de las personas; al cambiar lo elegido se olvidan.
 */
export interface RecipientFilterDraft {
  readonly localKey: string;
  readonly mode: RecipientFilterMode;
  readonly fieldId: string | null;
  readonly fieldName: string | null;
  readonly personDataId: string | null;
  readonly personDataName: string | null;
  readonly sourceFieldId?: string | null;
  /**
   * El valor fijo: lo escrito, `true` o `false`, o la identidad de la opción de la fuente; `""` es sin valor. Uno guardado es el
   * canónico que devolvió el servidor, con su `valueLabel`; al escribir otro, `valueLabel` se olvida.
   */
  readonly value: string;
  readonly valueLabel: string | null;
}

/** Lo que le falta a un filtro para guardarse (O16): solo lo que falta, cada cosa en su campo. */
export interface RecipientFilterErrors {
  readonly field?: string;
  readonly personData?: string;
  readonly sourceQuestion?: string;
  readonly value?: string;
}

export function recipientFilterFromResponse(filter: FormRecipientFilterResponse, localKey: string): RecipientFilterDraft {
  return {
    localKey,
    mode: filter.mode ?? "fixed",
    fieldId: filter.fieldId,
    fieldName: filter.fieldName,
    personDataId: filter.personDataId ?? null,
    personDataName: filter.personDataName ?? null,
    ...(filter.sourceFieldId != null ? { sourceFieldId: filter.sourceFieldId } : {}),
    value: filter.value ?? "",
    valueLabel: filter.valueLabel ?? null,
  };
}

const canonicalFraction = /^-?\d+\.\d+$/;

/**
 * El valor fijo como lo escribe la persona en su idioma, que es como lo lee el servidor (E16): lo escrito, tal cual. Uno guardado
 * llega canónico, y un número con decimales que su idioma escribe distinto («2.125», que el servidor muestra «2,125») se ve y se
 * manda como se escribe en una celda del catálogo («2,125», sin miles), así se vuelve a leer igual: en español, «2.125» es un
 * solo separador de miles y el servidor lo rechaza por ambiguo. Lo distingue `valueLabel`: un texto se muestra igual que su
 * canónico, y una fecha, una opción o sí y no no tienen esa forma.
 */
export function writtenRecipientFilterValue(filter: RecipientFilterDraft, format: FormatState): string {
  const { value, valueLabel } = filter;
  if (valueLabel === null || valueLabel === value || !canonicalFraction.test(value)) return value;
  return editableValue(value, "DecimalNumber", format);
}

/**
 * El filtro como viaja. Con `format`, el valor fijo como lo lee el servidor (`writtenRecipientFilterValue`): así va al guardar el
 * borrador, en la vista previa y en el máximo. Sin él, el valor como se guardó, para compararlo con la lectura.
 */
export function toRecipientFilterInput(filter: RecipientFilterDraft, format?: FormatState): FormRecipientFilterInput {
  if (filter.mode === "recipient") return { fieldId: filter.fieldId, mode: "recipient", personDataId: filter.personDataId, value: null };
  if (filter.mode === "answer") return { fieldId: filter.fieldId, mode: "answer", sourceFieldId: filter.sourceFieldId ?? undefined };
  const value = format ? writtenRecipientFilterValue(filter, format) : filter.value;
  return { fieldId: filter.fieldId, mode: "fixed", personDataId: null, value: value.trim() };
}

/** Lo que falta en un filtro: el campo, y el dato de la persona o el valor fijo según su modo; `null` si está completo. */
export function missingRecipientFilterParts(filter: RecipientFilterDraft, t: TFunction): RecipientFilterErrors | null {
  const field = filter.fieldId ? undefined : t("forms:formEditor.catalogQuestion.filters.fieldRequired");
  const personData = filter.mode === "recipient" && !filter.personDataId
    ? t("forms:formEditor.catalogQuestion.filters.personDataRequired")
    : undefined;
  const value = filter.mode === "fixed" && filter.value.trim() === ""
    ? t("forms:formEditor.catalogQuestion.filters.valueRequired")
    : undefined;
  const sourceQuestion = filter.mode === "answer" && !filter.sourceFieldId
    ? t("forms:formEditor.catalogQuestion.filters.questionRequired")
    : undefined;
  return field || personData || value || sourceQuestion
    ? { field, personData, value, ...(sourceQuestion ? { sourceQuestion } : {}) } : null;
}

export function isRecipientFilterComplete(filter: RecipientFilterDraft): boolean {
  return Boolean(filter.fieldId)
    && (filter.mode === "recipient" ? Boolean(filter.personDataId)
      : filter.mode === "answer" ? Boolean(filter.sourceFieldId) : filter.value.trim() !== "");
}

/** Si los filtros que se mandan son los guardados, en el mismo orden: ausente es sin filtros, como en el contrato. */
export function sameRecipientFilters(
  sent: readonly FormRecipientFilterInput[] | null | undefined,
  saved: readonly FormRecipientFilterResponse[] | null | undefined,
): boolean {
  const left = sent ?? [];
  const right = saved ?? [];
  return left.length === right.length && left.every((filter, index) => {
    const other = right[index]!;
    return (filter.fieldId ?? null) === other.fieldId
      && (filter.mode ?? null) === (other.mode ?? null)
      && (filter.personDataId ?? null) === (other.personDataId ?? null)
      && (filter.sourceFieldId ?? null) === (other.sourceFieldId ?? null)
      && (filter.value ?? null) === (other.value ?? null);
  });
}
