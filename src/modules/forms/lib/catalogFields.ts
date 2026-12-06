import { validationConstraints } from "@/shared/api/generated/validation";
import type { FormatState } from "@/shared/format/useFormat";
import { stripDiacritics } from "@/shared/lib/text";
import type {
  FormCatalogFieldDetail, FormCatalogFieldIdentity, FormCatalogFieldInput, FormCatalogFieldRole, FormCatalogFieldType, FormCatalogFieldUsage,
  FormCatalogItemSortInput, FormCatalogPresentationDetail, FormCatalogValueType,
} from "../api/types";
import { compareCanonicalDecimals, editableValue, readValue } from "./catalogValues";

const field = validationConstraints.FormCatalogFieldHttpInput;

/**
 * Los topes de un campo, los mismos que valida el servidor (269 y O13): salen del contrato, nunca de un número escrito en la
 * pantalla. Los activos de un catálogo son los que entran en el `PUT` (42 y 105).
 */
export const catalogFieldLimits = {
  name: field.name.maxLength,
  key: field.key.maxLength,
  minLength: field.maxLength.minimum,
  maxLength: field.maxLength.maximum,
  active: validationConstraints.UpdateFormCatalogHttpRequest.fields.maxItems,
} as const;

/** Los tipos de un campo, en el orden de la pieza (FRM-Catalogo-Campos). */
export const catalogFieldTypes: readonly FormCatalogFieldType[] = ["Text", "WholeNumber", "DecimalNumber", "Date", "YesNo", "Catalog"];

/** Los papeles de un campo, en el orden de la pieza (FRM-Catalogo-16, 262): «Dato», el de siempre, y «Filtro». */
export const catalogFieldRoles: readonly FormCatalogFieldRole[] = ["Data", "Filter"];

/** Lo que rechazó el servidor o frenó la pantalla de un campo, en su lugar del modal. */
export type CatalogFieldErrors = Partial<Record<"row" | "name" | "key" | "type" | "length" | "range" | "catalog" | "required" | "role", string>>;

/**
 * Un campo en el borrador del editor: uno guardado (`id`) o uno nuevo, todavía sin `id`. El nombre, el largo y el rango van
 * como se escriben (el rango de un número o una fecha, con la región del idioma, como el valor de la E12), y la clave sigue al
 * nombre hasta que alguien la escribe; guardada, queda fija (130).
 */
export interface CatalogFieldDraft {
  /** El id guardado, o el local de uno nuevo: identifica la fila en el modal y en el `PUT` (`id` o `localId`). */
  readonly localKey: string;
  readonly id: string | null;
  readonly key: string;
  /** Si la clave la escribió alguien: entonces deja de seguir al nombre. */
  readonly keyEdited: boolean;
  readonly name: string;
  readonly type: FormCatalogFieldType;
  readonly sourceCatalogId: string | null;
  readonly sourceCatalogName: string | null;
  readonly required: boolean;
  readonly unique: boolean;
  readonly maxLength: string;
  readonly min: string;
  readonly max: string;
  /** Su papel (E16): «Dato» o «Filtro». Uno guardado antes de la E16, que no lo trae, es «Dato». */
  readonly role: FormCatalogFieldRole;
  /** Las opciones con valor: quitar uno con valores pide marcar la confirmación. */
  readonly valuesCount: number;
  /** Si algún formulario usa este campo (E14 F7), y hasta tres preguntas cuando quien mira tiene `forms.read` (`null` sin ese permiso). */
  readonly inUse?: boolean;
  readonly usedIn?: readonly FormCatalogFieldUsage[] | null;
  readonly errors?: CatalogFieldErrors;
}

/** Los campos activos del borrador, en orden, y los guardados con valores cuya baja ya se confirmó. */
export interface CatalogFieldsDraft {
  readonly fields: readonly CatalogFieldDraft[];
  readonly confirmedRemovals: readonly string[];
}

/** El tipo del valor de la E12 con que se lee el rango de un campo (número o fecha), o `null` si no lleva rango. */
export function rangeValueType(type: FormCatalogFieldType): FormCatalogValueType | null {
  return type === "WholeNumber" || type === "DecimalNumber" || type === "Date" ? type : null;
}

/** Los activos guardados, como los edita el modal: el rango, como se escribe en la región del idioma. */
export function fieldDraftsOf(details: readonly FormCatalogFieldDetail[], format: FormatState): CatalogFieldsDraft {
  const fields = details.filter((detail) => detail.isActive).map((detail): CatalogFieldDraft => {
    const valueType = rangeValueType(detail.type);
    const range = (value: string | null | undefined) => value == null || !valueType ? "" : editableValue(value, valueType, format);
    return {
      localKey: detail.id, id: detail.id, key: detail.key, keyEdited: true, name: detail.name, type: detail.type,
      sourceCatalogId: detail.sourceCatalogId ?? null, sourceCatalogName: detail.sourceCatalogName ?? null,
      required: detail.required, unique: detail.unique, maxLength: detail.maxLength == null ? "" : String(detail.maxLength),
      min: range(detail.min), max: range(detail.max), role: detail.role ?? "Data", valuesCount: detail.valuesCount,
      ...(detail.inUse !== undefined ? { inUse: detail.inUse } : {}),
      ...(detail.usedIn !== undefined ? { usedIn: detail.usedIn } : {}),
    };
  });
  return { fields, confirmedRemovals: [] };
}

/** El rango como viaja: canónico; lo que no se puede leer va como está escrito, así lo rechaza el servidor (lección 4). */
function rangeInput(written: string, valueType: FormCatalogValueType | null, format: FormatState, t: (key: string) => string): string | null {
  if (!valueType || written.trim() === "") return null;
  const read = readValue(written, valueType, format, t);
  return read.error ? written : read.canonical;
}

/**
 * La lista entera de los campos del `PUT` o del `POST` (E13), en su orden: uno guardado con su `id`, uno nuevo con su `localId`.
 * El largo va solo en un texto, el rango en un número o una fecha y el catálogo en uno «De un catálogo».
 */
export function fieldInputsOf(draft: CatalogFieldsDraft, format: FormatState, t: (key: string) => string): FormCatalogFieldInput[] {
  return draft.fields.map((field) => {
    const valueType = rangeValueType(field.type);
    const length = field.type === "Text" && field.maxLength.trim() !== "" ? Number(field.maxLength) : null;
    return {
      ...(field.id ? { id: field.id } : { localId: field.localKey }),
      key: field.key, name: field.name, type: field.type,
      sourceCatalogId: field.type === "Catalog" ? field.sourceCatalogId : null,
      required: field.required, unique: field.unique,
      maxLength: length !== null && Number.isFinite(length) ? length : null,
      min: rangeInput(field.min, valueType, format, t), max: rangeInput(field.max, valueType, format, t),
      role: field.role,
    };
  });
}

/**
 * Los campos como quedan guardados, para la caché de la ficha mientras se relee: los del borrador con el `id` que respondió el
 * servidor (`fieldIdentityMap`), y los guardados que se quitaron, como quitados.
 */
export function savedFieldsAfter(inputs: readonly FormCatalogFieldInput[], identities: readonly FormCatalogFieldIdentity[],
  saved: readonly FormCatalogFieldDetail[], sourceNames: (id: string | null) => string | null): FormCatalogFieldDetail[] {
  const active = inputs.flatMap((input): FormCatalogFieldDetail[] => {
    const id = input.id ?? identities.find((identity) => identity.localId === input.localId)?.fieldId;
    if (!id) return [];
    const before = saved.find((field) => field.id === id);
    const sourceCatalogId = input.sourceCatalogId ?? null;
    return [{
      id, key: input.key ?? "", name: input.name ?? "", type: input.type ?? "Text", sourceCatalogId, sourceCatalogName: sourceNames(sourceCatalogId),
      required: input.required ?? false, unique: input.unique ?? false, maxLength: input.maxLength ?? null, min: input.min ?? null, max: input.max ?? null,
      role: input.role ?? "Data", isActive: true, valuesCount: before?.valuesCount ?? 0, inUse: before?.inUse ?? false, usedIn: before?.usedIn ?? null,
    }];
  });
  const removed = saved.filter((field) => !active.some((item) => item.id === field.id)).map((field) => ({ ...field, isActive: false }));
  return [...active, ...removed];
}

/** Un campo nuevo: Texto, opcional y «Dato», sin nombre ni clave (nace opcional, 130). */
export function newFieldDraft(): CatalogFieldDraft {
  return {
    localKey: `local-${crypto.randomUUID()}`, id: null, key: "", keyEdited: false, name: "", type: "Text", sourceCatalogId: null,
    sourceCatalogName: null, required: false, unique: false, maxLength: "", min: "", max: "", role: "Data", valuesCount: 0,
  };
}

/** Los lugares de la presentación y la columna fija «active» del asistente (KAN-176): una clave así suma un número, como en el servidor. */
const reservedKeys: readonly string[] = ["text", "code", "value", "detail", "active"];
const keyFallback = "campo";

const fit = (key: string, suffix: string) => key.slice(0, catalogFieldLimits.key - suffix.length).replace(/_+$/, "") + suffix;

/**
 * La clave que nace del nombre, como la arma el servidor (`FormCatalogField.KeyFromName`): en minúsculas, sin acentos y con
 * `_` en lugar de lo demás, hasta 40. Sin letras ni números da «campo», y la que empieza con un número lleva «campo_» delante.
 * Las minúsculas no dependen del idioma del navegador, como `ToLowerInvariant` del servidor.
 */
export function keyFromName(name: string): string {
  let key = "";
  for (const character of stripDiacritics(name.trim()).toLowerCase()) {
    if (/[a-z0-9]/.test(character)) key += character;
    else if (key.length > 0 && !key.endsWith("_")) key += "_";
  }
  key = key.replace(/^_+|_+$/g, "");
  if (key === "") return keyFallback;
  if (!/^[a-z]/.test(key)) key = `${keyFallback}_${key}`;
  return fit(key, "");
}

/** La misma clave, o con `_2`, `_3`… si choca con un lugar de la presentación o con la de un campo quitado. */
export function freeKey(key: string, taken: readonly string[]): string {
  const used = (candidate: string) => reservedKeys.includes(candidate) || taken.includes(candidate);
  if (!used(key)) return key;
  for (let number = 2; ; number++) {
    const candidate = fit(key, `_${number}`);
    if (!used(candidate)) return candidate;
  }
}

/** Lo que se escribe en la clave: minúsculas, números y `_`, como pide el contrato (`^[a-z][a-z0-9_]{0,39}$`). */
export const typedKey = (input: string) => input.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, catalogFieldLimits.key);

/** Si la clave puede guardarse: empieza con una letra. */
export const keyStartsWell = (key: string) => /^[a-z]/.test(key);

/** El campo activo que ya usa esa clave, sin mirar mayúsculas: «Cuit» y «CUIT» chocan (FieldKeyDuplicate). */
export function fieldUsingKey(fields: readonly CatalogFieldDraft[], draft: CatalogFieldDraft): CatalogFieldDraft | undefined {
  const key = draft.key.trim().toLowerCase();
  if (!key) return undefined;
  return fields.find((other) => other.localKey !== draft.localKey && other.key.trim().toLowerCase() === key);
}

export const isReservedFieldKey = (key: string) => reservedKeys.includes(key.trim().toLowerCase());

export function isRemovedFieldKey(key: string, removedKeys: readonly string[]): boolean {
  const normalized = key.trim().toLowerCase();
  return Boolean(normalized) && removedKeys.some((item) => item.trim().toLowerCase() === normalized);
}

/** Las claves de los campos guardados que ya estaban dados de baja o que se quitaron en el borrador (`KAN-174`). */
export function removedFieldKeysOf(saved: readonly FormCatalogFieldDetail[], current: readonly Pick<CatalogFieldDraft, "id">[]): string[] {
  const activeIds = new Set(current.flatMap((field) => field.id ? [field.id] : []));
  return [...new Set(saved.filter((field) => !field.isActive || !activeIds.has(field.id)).map((field) => field.key.trim().toLowerCase()).filter(Boolean))];
}

/** Un campo nuevo en el que todavía no se escribió ni eligió nada: «Listo» lo descarta sin marcar error. */
export function isBlankNewField(field: CatalogFieldDraft): boolean {
  return field.id === null && field.name.trim() === "" && field.key === ""
    && field.type === "Text" && field.maxLength === "" && field.min === "" && field.max === ""
    && field.sourceCatalogId === null && !field.unique && field.role === "Data";
}

export interface FieldValidationContext {
  readonly list: readonly CatalogFieldDraft[];
  readonly removedKeys: readonly string[];
  readonly catalogId: string | null;
  readonly format: FormatState;
  readonly t: (key: string, options?: Record<string, unknown>) => string;
}

/** Los errores que se ven mientras se escribe un campo (clave inválida/repetida/reservada/quitada, largo y rango, KAN-174 y KAN-181). */
export function fieldLiveErrors(field: CatalogFieldDraft, { list, removedKeys, format, t }: FieldValidationContext): CatalogFieldErrors {
  const errors: CatalogFieldErrors = {};
  if (field.id === null && field.key) {
    const duplicate = fieldUsingKey(list, field);
    if (duplicate) errors.key = t("forms:catalog.fieldsDialog.keyDuplicate", { name: duplicate.name.trim() || t("forms:catalog.fieldsDialog.noName") });
    else if (!keyStartsWell(field.key)) errors.key = t("forms:catalog.fieldsDialog.keyStart");
    else if (isReservedFieldKey(field.key)) errors.key = t("forms:catalog.fieldsDialog.keyReserved");
    else if (isRemovedFieldKey(field.key, removedKeys)) errors.key = t("forms:catalog.fieldsDialog.keyRemoved");
  }
  if (field.type === "Text" && field.maxLength !== "") {
    const length = Number(field.maxLength);
    if (!Number.isInteger(length) || length < catalogFieldLimits.minLength || length > catalogFieldLimits.maxLength) {
      errors.length = t("forms:catalog.fieldsDialog.lengthRange", {
        min: format.formatInteger(catalogFieldLimits.minLength), max: format.formatInteger(catalogFieldLimits.maxLength),
      });
    }
  }
  const valueType = rangeValueType(field.type);
  if (valueType) {
    const minRead = field.min.trim() ? readValue(field.min, valueType, format, t) : null;
    const maxRead = field.max.trim() ? readValue(field.max, valueType, format, t) : null;
    if (minRead?.error) errors.range = minRead.error;
    else if (maxRead?.error) errors.range = maxRead.error;
    else if (minRead?.canonical != null && maxRead?.canonical != null) {
      const inverted = valueType === "Date"
        ? minRead.canonical > maxRead.canonical
        : compareCanonicalDecimals(minRead.canonical, maxRead.canonical) > 0;
      if (inverted) errors.range = t("forms:catalog.fieldsDialog.rangeOrder");
    }
  }
  return errors;
}

/**
 * Lo que se ve recién al tocar «Listo» o «Guardar cambios», porque depende solo del campo: lo que falta (el nombre, la clave, el
 * catálogo), el nombre largo y el catálogo que es este mismo. Un campo nuevo sin nombre dice solo eso: su clave nace del nombre
 * (KAN-181). Un catálogo nuevo todavía no tiene id: ahí ningún catálogo elegido es este.
 */
export function fieldSubmitErrors(field: CatalogFieldDraft, { catalogId, t }: Pick<FieldValidationContext, "catalogId" | "t">): CatalogFieldErrors {
  const errors: CatalogFieldErrors = {};
  if (!field.name.trim()) errors.name = t("forms:catalog.fieldsDialog.nameRequired");
  else if (field.name.length > catalogFieldLimits.name) errors.name = t("forms:catalog.errors.textTooLong", { n: catalogFieldLimits.name });
  if (field.id === null && !field.key.trim() && (field.keyEdited || field.name.trim())) errors.key = t("forms:catalog.fieldsDialog.keyRequired");
  if (field.type === "Catalog" && !field.sourceCatalogId) errors.catalog = t("forms:catalog.fieldsDialog.catalogRequired");
  else if (field.type === "Catalog" && catalogId && field.sourceCatalogId === catalogId) errors.catalog = t("forms:catalog.fieldsDialog.sameCatalog");
  return errors;
}

/** Todos los errores locales que frenan «Listo» y «Guardar cambios» en un campo (KAN-174 y KAN-181). */
export function validateCatalogField(field: CatalogFieldDraft, context: FieldValidationContext): CatalogFieldErrors {
  // La clave en vivo (repetida, reservada…) y la que falta no van juntas: una pide una clave escrita y la otra, una vacía.
  return { ...fieldLiveErrors(field, context), ...fieldSubmitErrors(field, context) };
}

/** El primer error que frena un campo: «Listo» abre ese campo y el respaldo de «Guardar cambios» lo dice arriba de la tabla. */
export interface CatalogFieldsCheckIssue {
  readonly localKey: string;
  readonly part: keyof CatalogFieldErrors;
  readonly message: string;
}

/**
 * «Listo» del modal y el respaldo de «Guardar cambios» (KAN-174 y KAN-181): los campos sin los nuevos en blanco, y el primero que
 * frena. Cada campo guarda solo lo que se ve al tocar el botón (`fieldSubmitErrors`); lo que depende de los demás, como la clave
 * repetida, lo recalcula `fieldLiveErrors` al dibujarlo, así no queda fijo cuando se corrige en otro campo. Lo que dijo el servidor
 * queda en su lugar.
 */
export function checkCatalogFields(fields: readonly CatalogFieldDraft[], context: Omit<FieldValidationContext, "list">):
  { fields: CatalogFieldDraft[]; first: CatalogFieldsCheckIssue | null } {
  const kept = fields.filter((field) => !isBlankNewField(field));
  let first: CatalogFieldsCheckIssue | null = null;
  const checked = kept.map((field) => {
    const entry = Object.entries(validateCatalogField(field, { ...context, list: kept }))
      .find((candidate): candidate is [keyof CatalogFieldErrors, string] => Boolean(candidate[1]));
    if (!entry) return field;
    first ??= { localKey: field.localKey, part: entry[0], message: entry[1] };
    const submit = fieldSubmitErrors(field, context);
    return Object.keys(submit).length ? { ...field, errors: { ...field.errors, ...submit } } : field;
  });
  return { fields: checked, first };
}

/** Si el campo es uno de los lugares del título o de la descripción de «En WhatsApp». */
export function fieldInPresentation(presentation: FormCatalogPresentationDetail | null | undefined, fieldId: string | null): boolean {
  if (!presentation || !fieldId) return false;
  const place = `field:${fieldId}`;
  return presentation.title.includes(place) || presentation.description.includes(place);
}

/** Las columnas fijas de «Ordenar por…»: lo demás es el id de un campo (224). */
export const isFixedSortColumn = (column: string) => column.toLowerCase() === "text" || column.toLowerCase() === "code";

/** El orden pendiente, después de cambiar los campos: si se quitó el campo elegido, se cancela con él (224). */
export function sortAfterFields(sort: FormCatalogItemSortInput | null, fields: readonly CatalogFieldDraft[]): FormCatalogItemSortInput | null {
  if (!sort?.column || isFixedSortColumn(sort.column)) return sort;
  return fields.some((item) => item.id === sort.column) ? sort : null;
}

/** Cómo se dice el sentido de un orden: un texto o un campo de otro catálogo, de la A a la Z; un número, de menor a mayor… (224). */
export type SortKind = "text" | "number" | "date" | "yesNo";

/** Un campo guardado que sigue activo en el borrador, con el nombre y el tipo del borrador (`KAN-171`). */
export interface SortableCatalogField {
  readonly id: string;
  readonly name: string;
  readonly type: FormCatalogFieldType;
  readonly isActive?: boolean;
}

/** Los campos por los que se puede ordenar: guardados y todavía activos en el borrador, con el nombre y el tipo del borrador (`KAN-171`). */
export function sortableFieldsOf(draft: CatalogFieldsDraft, saved: readonly FormCatalogFieldDetail[]): SortableCatalogField[] {
  const savedById = new Map(saved.filter((field) => field.isActive).map((field) => [field.id, field]));
  return draft.fields.flatMap((field) => {
    const origin = field.id ? savedById.get(field.id) : undefined;
    return origin ? [{ id: origin.id, name: field.name.trim() || origin.name, type: field.type, isActive: true }] : [];
  });
}

/** La columna de «Ordenar por…» con su sentido: «Texto», «Código» o un campo activo guardado. */
export function sortKindOf(column: string, fields: readonly Pick<FormCatalogFieldDetail, "id" | "type">[]): SortKind {
  const type = fields.find((item) => item.id === column)?.type;
  return type === "WholeNumber" || type === "DecimalNumber" ? "number" : type === "Date" ? "date" : type === "YesNo" ? "yesNo" : "text";
}

/** La clave del texto del sentido, en la pieza («De menor a mayor») o en una oración («de menor a mayor»). */
export function sortOrderKey(kind: SortKind, descending: boolean, inSentence = false): string {
  const word = `${descending ? "descending" : "ascending"}${inSentence ? "InSentence" : ""}`;
  return kind === "text" ? `forms:catalog.sort.${word}` : `forms:catalog.sort.byKind.${kind}.${word}`;
}

/**
 * La columna de un campo en la tabla de opciones, y su fila en el modal (F3): una por campo activo del borrador, en su orden.
 * Sus valores se cargan con el tipo guardado (`detail`): un campo nuevo, o uno guardado al que el borrador le cambió el tipo o
 * el catálogo, queda grisado hasta guardar el catálogo (la columna de un campo nuevo, decisiones de la spec).
 */
export interface CatalogFieldColumn {
  readonly field: CatalogFieldDraft;
  /** El campo guardado, con el tipo con que se escriben y se leen sus valores; `null` en uno nuevo. */
  readonly detail: FormCatalogFieldDetail | null;
  /** Si sus valores se cargan: guardado, y con el mismo tipo y catálogo que en el borrador. */
  readonly editable: boolean;
}

export function fieldColumnsOf(draft: CatalogFieldsDraft, saved: readonly FormCatalogFieldDetail[]): CatalogFieldColumn[] {
  return draft.fields.map((field) => {
    const detail = field.id ? saved.find((item) => item.id === field.id && item.isActive) ?? null : null;
    const editable = detail !== null && detail.type === field.type && (detail.sourceCatalogId ?? null) === field.sourceCatalogId;
    return { field, detail, editable };
  });
}

const comparable = (draft: CatalogFieldsDraft) => JSON.stringify([
  draft.fields.map(({ id, key, name, type, sourceCatalogId, required, unique, maxLength, min, max, role }) =>
    [id, key, name, type, sourceCatalogId, required, unique, maxLength, min, max, role]),
  draft.confirmedRemovals,
]);

/** Si dos borradores de los campos dicen lo mismo: «Listo» sin cambios no deja el catálogo con cambios. */
export const sameFieldsDraft = (a: CatalogFieldsDraft, b: CatalogFieldsDraft) => comparable(a) === comparable(b);
