import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import type { FormCatalogFieldUsage, FormCatalogInvalidRow, FormPublicationIssueResponse } from "./api/types";

/// Dónde va un rechazo del back en el editor de un catálogo: un dato de la ficha, una columna de una opción, la fila
/// entera (borrar o mover una que ya no es del catálogo, o que se usa), una condición de los filtros, la persona o el
/// cliente de ejemplo, o el archivo de importar. Desde la E13, también la lista de campos (el tope), un campo del modal
/// «Campos de …», el valor de un campo en una opción y «En WhatsApp». Lo demás (el 409 común, el catálogo dado de baja,
/// el origen equivocado, el tope de opciones, una importación en curso, una fuente en uso) va en la franja de la página o
/// del diálogo.
export type CatalogErrorField = "name" | "description" | "code" | "text" | "detail" | "value" | "row" | "condition" | "sample" | "file"
  | "fields" | "field" | "fieldValue" | "presentation" | "sort";

/// «Errores y sus textos» de las specs de la E12 y la E13: cada código con su campo.
const fields: Readonly<Record<string, CatalogErrorField>> = {
  "Forms.Catalog.ItemNotFound": "row",
  "Forms.Catalog.ItemInUse": "row",
  "Forms.Catalog.DuplicateCode": "code",
  "Forms.Catalog.ValueRequired": "value",
  "Forms.Catalog.ValueInvalid": "value",
  "Forms.Catalog.ItemTextTooLong": "text",
  "Forms.Catalog.ItemDetailTooLong": "detail",
  "Forms.Catalog.FiltersInvalid": "condition",
  "Forms.Catalog.SampleRequired": "sample",
  "Forms.Catalog.SampleMemberNotFound": "sample",
  "Forms.Catalog.SampleContactNotFound": "sample",
  "Forms.CatalogImport.FileInvalid": "file",
  "Forms.Catalog.TooManyFields": "fields",
  "Forms.Catalog.FieldKeyDuplicate": "field",
  "Forms.Catalog.FieldInvalid": "field",
  "Forms.Catalog.FieldRemovalNotConfirmed": "field",
  "Forms.Catalog.FieldTypeNotConvertible": "field",
  "Forms.Catalog.FieldValuesIncompatible": "field",
  "Forms.Catalog.FieldValuesMissing": "field",
  "Forms.Catalog.FieldValueInvalid": "fieldValue",
  "Forms.Catalog.FieldValueRequired": "fieldValue",
  "Forms.Catalog.FieldValueDuplicate": "fieldValue",
  "Forms.Catalog.PresentationInvalid": "presentation",
  "Forms.Catalog.FieldInUse": "field",
};

export function catalogErrorField(error: unknown): CatalogErrorField | null {
  return error instanceof ApiError && error.code ? fields[error.code] ?? null : null;
}

/// Solo `General.ConcurrencyConflict` pone el editor en conflicto (lado a lado, 138); los demás 409 dicen lo suyo, también
/// `SourceInUse`, que se corrige quitando los campos que lo usan (E13).
export function isCatalogConflict(error: unknown): boolean {
  return isConcurrencyConflict(error);
}

/// La lista del pedido a la que apunta un error: el índice es el de lo que se mandó, no el de la fila en la tabla.
export type CatalogErrorList = "items" | "deleteItems" | "moves" | "conditions" | "fields";

export interface CatalogFieldError {
  readonly list: CatalogErrorList | null;
  readonly index: number | null;
  readonly field: CatalogErrorField;
  readonly message: string;
  /** `items.{i}.fields.{id}` (E13): el id del campo cuyo valor rechazó el servidor en esa opción. */
  readonly fieldId?: string;
  /** `fields.{i}.key`, `.type`, `.required`… (E13): la parte del campo del modal a la que apunta el error. */
  readonly part?: string;
}

const plainFields: Readonly<Record<string, CatalogErrorField>> = {
  name: "name", description: "description", sampleMemberId: "sample", sampleContactId: "sample", file: "file", fields: "fields",
};
// `items[3].code` o, como lo manda el back desde la B3, `items.3.code`.
const itemKey = /^items(?:\[(\d+)\]|\.(\d+))(?:\.(code|text|detail|value))?$/;
// El valor de un campo en una opción (E13): `items.3.fields.<id del campo>`.
const itemFieldKey = /^items(?:\[(\d+)\]|\.(\d+))\.fields\.([^.[\]]+)$/;
// Un campo del modal (E13): `fields.2` o `fields.2.key`, con el índice de la lista de campos que se mandó.
const fieldKey = /^fields(?:\[(\d+)\]|\.(\d+))(?:\.(\w+))?$/;
const presentationKey = /^presentation(?:\..+)?$/;
const sortKey = /^sort(?:\..+)?$/;
// El orden de los filtros de un catálogo de Miembros o Clientes (`FormCatalogFiltersPolicy`) también se llama `sort`, pero con
// este código: no tiene franja del orden pendiente y va en la franja de la página, como `detail` y `sourceVersion` (KAN-171).
const filtersInvalidCode = "Forms.Catalog.FiltersInvalid";
const rowKey = /^(deleteItems|moves)(?:\[(\d+)\]|\.(\d+))$/;
const conditionKey = /^(?:filters\.)?conditions(?:\[(\d+)\]|\.(\d+))(?:\..+)?$/;

function fieldOf(key: string, code: string | undefined): Omit<CatalogFieldError, "message"> | null {
  const item = itemKey.exec(key);
  if (item) return { list: "items", index: Number(item[1] ?? item[2]), field: (item[3] as CatalogErrorField | undefined) ?? "row" };
  const itemField = itemFieldKey.exec(key);
  if (itemField) return { list: "items", index: Number(itemField[1] ?? itemField[2]), field: "fieldValue", fieldId: itemField[3] };
  const field = fieldKey.exec(key);
  if (field) return { list: "fields", index: Number(field[1] ?? field[2]), field: "field", ...(field[3] ? { part: field[3] } : {}) };
  if (presentationKey.test(key)) return { list: null, index: null, field: "presentation" };
  if (sortKey.test(key)) return code === filtersInvalidCode ? null : { list: null, index: null, field: "sort" };
  const row = rowKey.exec(key);
  if (row) return { list: row[1] as CatalogErrorList, index: Number(row[2] ?? row[3]), field: "row" };
  const condition = conditionKey.exec(key);
  if (condition) return { list: "conditions", index: Number(condition[1] ?? condition[2]), field: "condition" };
  const plain = Object.hasOwn(plainFields, key) ? plainFields[key] : undefined;
  return plain ? { list: null, index: null, field: plain } : null;
}

/// Cada error por campo del ProblemDetails (`items[3].code`, `deleteItems[0]`, `conditions[2]`, `sampleMemberId`,
/// `fields.1.key`, `items.4.fields.<id>`…) con su lista, su índice, su columna y el texto del back, para ponerlo debajo de
/// lo que lo causó.
export function catalogFieldErrors(error: unknown): CatalogFieldError[] {
  if (!(error instanceof ApiError) || !error.errors) return [];
  return Object.entries(error.errors).flatMap(([key, messages]) => {
    const target = fieldOf(key, error.code);
    const message = messages[0];
    return target && message ? [{ ...target, message }] : [];
  });
}

/// Las opciones que no cumplen el tipo o la regla nueva de un campo (`FieldTypeNotConvertible` y `FieldValuesIncompatible`,
/// E13): cuántas son y las primeras 50, en orden de fila, con su motivo. Sin filas, no hay nada que mostrar.
export function catalogInvalidRows(error: unknown): { count: number; rows: readonly FormCatalogInvalidRow[] } | null {
  if (!(error instanceof ApiError) || !Array.isArray(error.problem.invalidRows) || !error.problem.invalidRows.length) return null;
  const rows = error.problem.invalidRows as FormCatalogInvalidRow[];
  const count = typeof error.problem.invalidCount === "number" ? error.problem.invalidCount : rows.length;
  return { count, rows };
}

/** `Forms.Catalog.FieldInUse` (E14, T22): dónde se usa el campo y hasta tres preguntas (`null` sin `forms.read`). */
export function catalogFieldInUse(error: unknown): { uses: readonly string[]; forms: readonly FormCatalogFieldUsage[] | null } | null {
  if (!(error instanceof ApiError) || error.code !== "Forms.Catalog.FieldInUse") return null;
  const uses = Array.isArray(error.problem.uses)
    ? (error.problem.uses as unknown[]).filter((use): use is string => typeof use === "string")
    : [];
  const forms = Array.isArray(error.problem.forms) ? (error.problem.forms as FormCatalogFieldUsage[]) : null;
  return { uses, forms };
}

/// El uso de `FieldInUse` por un filtro de una pregunta «De un catálogo» (E16): el campo no se quita ni cambia de papel, tipo o fuente.
const fieldUsedByFilters = "filters";

/**
 * La primera pregunta cuyo filtro usa el campo (E16, `uses: filters`), para decir «Lo usa un filtro de «…», de …» debajo de lo
 * que se quiso cambiar. `null` si no lo usa un filtro o si quien mira no tiene `forms.read` (`forms: null`).
 */
export function catalogFieldFilterUsage(error: unknown): FormCatalogFieldUsage | null {
  const inUse = catalogFieldInUse(error);
  return inUse?.uses.includes(fieldUsedByFilters) ? inUse.forms?.[0] ?? null : null;
}

/** Dónde va un rechazo del back en el editor de un formulario (E14, §4 y §9). */
export type FormErrorField =
  | "name"
  | "prefix"
  | "audience"
  | "appOnly"
  | "submitLabel"
  | "offerWhen"
  | "questions"
  | "question"
  | "options"
  | "option"
  | "catalog"
  | "presentation"
  | "recipientFilter"
  | "title";

const formFields: Readonly<Record<string, FormErrorField>> = {
  "Forms.Definition.PrefixTaken": "prefix",
  "Forms.Definition.PrefixLocked": "prefix",
  "Forms.Definition.PrefixInvalid": "prefix",
  "Forms.Draft.TooManyQuestions": "questions",
  "Forms.Draft.QuestionInvalid": "question",
  "Forms.Draft.TooManyOptions": "options",
  "Forms.Draft.CatalogUnavailable": "catalog",
  "Forms.Draft.CatalogTooLarge": "catalog",
  "Forms.Draft.CatalogPresentationInvalid": "presentation",
  "Forms.Draft.AppOnlyForCustomers": "appOnly",
};

export function formErrorField(error: unknown): FormErrorField | null {
  return error instanceof ApiError && error.code ? formFields[error.code] ?? null : null;
}

/** El error de un guardado del editor que ya se dice en su campo o en su pregunta, y no en la franja de arriba. */
export function isShownInFormField(error: unknown): boolean {
  const byCode = formErrorField(error);
  if (byCode === "name" || byCode === "prefix" || byCode === "audience" || byCode === "appOnly" || byCode === "submitLabel" || byCode === "questions") {
    return true;
  }
  return formFieldErrors(error).length > 0;
}

/** Solo `General.ConcurrencyConflict` pone el editor de un formulario en conflicto lado a lado (138). */
export function isFormConflict(error: unknown): boolean {
  return isConcurrencyConflict(error);
}

export type FormErrorList = "questions" | "titles";

export interface FormFieldError {
  readonly list: FormErrorList | null;
  readonly index: number | null;
  readonly field: FormErrorField;
  readonly message: string;
  readonly optionIndex?: number;
  /** El filtro de «Qué opciones ve cada persona» (E16) que se rechazó: `questions.{i}.recipientFilters.{j}`. */
  readonly filterIndex?: number;
  readonly part?: string;
}

const formPlainFields: Readonly<Record<string, FormErrorField>> = {
  name: "name",
  prefix: "prefix",
  audience: "audience",
  appOnly: "appOnly",
  submitLabel: "submitLabel",
  offerWhen: "offerWhen",
  questions: "questions",
};

const questionOptionKey = /^questions(?:\[(\d+)\]|\.(\d+))\.options(?:\[(\d+)\]|\.(\d+))(?:\.\w+)?$/;
const questionRecipientFilterKey = /^questions(?:\[(\d+)\]|\.(\d+))\.recipientFilters(?:\[(\d+)\]|\.(\d+))(?:\.\w+)?$/;
const questionKey = /^questions(?:\[(\d+)\]|\.(\d+))(?:\.(\w+)(?:\.(\w+))?)?$/;
const sectionTitleKey = /^titles(?:\[(\d+)\]|\.(\d+))(?:\.(\w+))?$/;

function formFieldOf(key: string): Omit<FormFieldError, "message"> | null {
  const option = questionOptionKey.exec(key);
  if (option) {
    return {
      list: "questions",
      index: Number(option[1] ?? option[2]),
      optionIndex: Number(option[3] ?? option[4]),
      field: "option",
    };
  }
  const recipientFilter = questionRecipientFilterKey.exec(key);
  if (recipientFilter) {
    return {
      list: "questions", index: Number(recipientFilter[1] ?? recipientFilter[2]),
      field: "recipientFilter", filterIndex: Number(recipientFilter[3] ?? recipientFilter[4]),
    };
  }
  const question = questionKey.exec(key);
  if (question) {
    const index = Number(question[1] ?? question[2]);
    const head = question[3];
    const tail = question[4];
    if (head === "catalogId") return { list: "questions", index, field: "catalog" };
    if (head === "options") return { list: "questions", index, field: "options" };
    if (head === "presentation") return { list: "questions", index, field: "presentation", ...(tail ? { part: tail } : {}) };
    if (head === "recipientFilters") return { list: "questions", index, field: "recipientFilter", ...(tail ? { filterIndex: Number(tail) } : {}) };
    return { list: "questions", index, field: "question", ...(head ? { part: head } : {}) };
  }
  const title = sectionTitleKey.exec(key);
  if (title) {
    return { list: "titles", index: Number(title[1] ?? title[2]), field: "title", ...(title[3] ? { part: title[3] } : {}) };
  }
  const plain = Object.hasOwn(formPlainFields, key) ? formPlainFields[key] : undefined;
  return plain ? { list: null, index: null, field: plain } : null;
}

/** Errores por campo del `ProblemDetails` en el alta, el borrador o `Forms.Publication.Incomplete`. */
export function formFieldErrors(error: unknown): FormFieldError[] {
  if (!(error instanceof ApiError) || !error.errors) return [];
  return Object.entries(error.errors).flatMap(([key, messages]) => {
    const target = formFieldOf(key);
    const message = messages[0];
    return target && message ? [{ ...target, message }] : [];
  });
}

/** `Forms.Publication.InProgress` (225): el `publicationId` de la publicación que sigue abierta. */
export function formPublicationInProgressId(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "Forms.Publication.InProgress") return null;
  return typeof error.problem.publicationId === "string" && error.problem.publicationId ? error.problem.publicationId : null;
}

/** `Forms.Publication.ChannelIssues` (T26): los problemas que devolvió el canal al publicar. */
export function formPublicationIssues(error: unknown): readonly FormPublicationIssueResponse[] | null {
  if (!(error instanceof ApiError) || !Array.isArray(error.problem.issues) || !error.problem.issues.length) return null;
  return error.problem.issues as FormPublicationIssueResponse[];
}

const recordExportTimedOut = "Forms.RecordExport.TimedOut";

/** Lo que dice el aviso de una exportación de respuestas que falló (E15, FRM-Respuestas-Exportar): `TimedOut` (503) es el
 * presupuesto de 30 s, con el texto del back («No pudimos armar el archivo. Probá de nuevo.»), y no el «Algo salió mal» de
 * cualquier 5xx. Lo demás, con el texto común: `Busy`, `TooMany` y `TooManyAtOnce` traen el suyo en el `detail`. */
export function recordExportErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof ApiError && error.code === "Forms.RecordExport.TooManyRows") return t("forms:records.export.tooManyRows");
  if (error instanceof ApiError && error.code === recordExportTimedOut && error.detail) return error.detail;
  return apiErrorMessage(error, t);
}
