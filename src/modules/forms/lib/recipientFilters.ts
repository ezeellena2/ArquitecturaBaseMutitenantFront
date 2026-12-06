import type { TFunction } from "i18next";
import type { FormRecipientFilterInput, FormRecipientFilterMode, FormRecipientFilterResponse } from "../api/types";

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
  /** El valor fijo como viaja: lo escrito, `true` o `false`, o la identidad de la opción de la fuente; `""` es sin valor. */
  readonly value: string;
  readonly valueLabel: string | null;
}

/** Lo que le falta a un filtro para guardarse (O16): solo lo que falta, cada cosa en su campo. */
export interface RecipientFilterErrors {
  readonly field?: string;
  readonly personData?: string;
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
    value: filter.value ?? "",
    valueLabel: filter.valueLabel ?? null,
  };
}

export function toRecipientFilterInput(filter: RecipientFilterDraft): FormRecipientFilterInput {
  return filter.mode === "recipient"
    ? { fieldId: filter.fieldId, mode: "recipient", personDataId: filter.personDataId, value: null }
    : { fieldId: filter.fieldId, mode: "fixed", personDataId: null, value: filter.value.trim() };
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
  return field || personData || value ? { field, personData, value } : null;
}

export function isRecipientFilterComplete(filter: RecipientFilterDraft): boolean {
  return Boolean(filter.fieldId)
    && (filter.mode === "recipient" ? Boolean(filter.personDataId) : filter.value.trim() !== "");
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
      && (filter.value ?? null) === (other.value ?? null);
  });
}
