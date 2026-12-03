import type { FormatState } from "@/shared/format/useFormat";
import type {
  FormCatalogFieldDetail,
  FormCatalogFieldIdentity,
  FormCatalogItemIdentity,
  FormCatalogItemInput,
  FormCatalogItemRow,
  FormCatalogItemSortInput,
  FormCatalogMoveDirection,
  FormCatalogPresentationDetail,
  FormCatalogValueType,
} from "../api/types";
import { sameFieldsDraft, type CatalogFieldDraft, type CatalogFieldsDraft } from "./catalogFields";
import { catalogLimits } from "./catalogLimits";
import { displayValue, fieldDraftValue, readFieldValue, readValue, textKey, type FieldValue } from "./catalogValues";

// El borrador de un catálogo a mano como dato (C3): lo que se cambió de cada opción guardada, las nuevas, las que se borran
// al guardar, los movimientos y el orden pendientes. De acá salen las filas de la tabla, con sus errores, y lo que viaja en
// el `PUT`; el hook (`useCatalogDraft`) solo guarda el estado y lo cambia.

export type ItemField = "code" | "text" | "detail" | "value";
export interface ItemDraft {
  readonly code: string;
  readonly text: string;
  readonly detail: string;
  /** Lo que se ve y se escribe: en un catálogo tipado, con la región del idioma (207); se manda canónico. */
  readonly value: string;
  readonly isActive: boolean;
  /** El valor de cada campo (E13), por su id, como se ve y se escribe; ausente o `null`, sin valor. */
  readonly fields?: Readonly<Record<string, FieldValue>>;
}
export interface NewItem extends ItemDraft { readonly localId: string }
/** Lo cambiado de una opción; de los campos, solo los que cambiaron (el delta de `items[i].fields`). */
export type ItemEdits = Partial<ItemDraft>;
/** El error del valor de un campo en una opción va en `field:<id del campo>`. */
export type FieldErrorKey = `field:${string}`;
export type RowError = Partial<Record<ItemField | "row" | FieldErrorKey, string>>;
export const fieldErrorKey = (fieldId: string): FieldErrorKey => `field:${fieldId}`;
export type CatalogMove = { readonly itemId: string; readonly direction: FormCatalogMoveDirection };

/** Una fila de la tabla de opciones: guardada (con lo que se cambió encima) o nueva. */
export interface CatalogRowView {
  readonly key: string;
  readonly itemId?: string;
  readonly localId?: string;
  /** La posición, con los movimientos pendientes; «—» en una nueva. */
  readonly number: number | null;
  readonly draft: ItemDraft;
  readonly isNew: boolean;
  readonly pendingDelete: boolean;
  readonly textRepeated: boolean;
  /** Los errores que se ven: los del servidor siempre; los de la pantalla, después de intentar guardar (162 y 2026-10-24). */
  readonly errors: RowError;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
}

/** El estado del borrador. */
export interface CatalogDraftState {
  readonly edits: Readonly<Record<string, ItemEdits>>;
  readonly added: readonly NewItem[];
  readonly deletes: ReadonlySet<string>;
  readonly moves: readonly CatalogMove[];
  readonly positions: Readonly<Record<string, number>>;
  readonly sort: FormCatalogItemSortInput | null;
  readonly serverErrors: Readonly<Record<string, RowError>>;
}

/** Una opción con algún error (no el aviso de texto repetido, que no frena): la lista del modal la marca con un triángulo. */
export const rowHasErrors = (row: Pick<CatalogRowView, "errors">) => Object.values(row.errors).some(Boolean);

/**
 * Lo que se ve de una guardada que no se tocó: lo leído, con el valor en la región del idioma, y el de cada campo como se
 * escribe en su celda, según su tipo guardado (`fields`).
 */
export function savedDraft(row: FormCatalogItemRow, valueType: FormCatalogValueType, format: FormatState,
  fields: readonly Pick<FormCatalogFieldDetail, "id" | "type">[] = []): ItemDraft {
  const values = Object.entries(row.fields ?? {}).map(([id, raw]) => [id, fieldDraftValue(raw, fields.find((field) => field.id === id)?.type, format)]);
  return { code: row.code, text: row.text, detail: row.detail ?? "", value: displayValue(row.value, valueType, format), isActive: row.isActive,
    fields: Object.fromEntries(values) };
}

/** Lo cambiado de una guardada sin lo que volvió a lo leído: una opción sin cambios no viaja (C3), tampoco un campo. */
export function cleanEdits(edit: ItemEdits, base: ItemDraft): ItemEdits {
  const { fields, ...rest } = edit;
  const clean = Object.fromEntries(Object.entries(rest).filter(([field, value]) => base[field as keyof ItemDraft] !== value)) as ItemEdits;
  const changed = Object.entries(fields ?? {}).filter(([id, value]) => (base.fields?.[id] ?? null) !== value);
  return changed.length ? { ...clean, fields: Object.fromEntries(changed) } : clean;
}

/** Lo cambiado encima de una guardada; los campos, sumados a los suyos. */
export const withEdits = (base: ItemDraft, edit: ItemEdits | undefined): ItemDraft =>
  edit ? { ...base, ...edit, fields: { ...base.fields, ...edit.fields } } : base;

/** Lo que se cambió de una opción guardada, en el orden de la tabla: «Lo que cambia» de la propuesta lo nombra. */
export function changedFieldsOf(state: CatalogDraftState, key: string): (keyof ItemDraft)[] {
  const edit = state.edits[key];
  return edit ? (["text", "code", "value", "detail", "isActive"] as const).filter((field) => edit[field] !== undefined) : [];
}

interface RowsInput {
  /** La página a la vista, como la leyó el servidor. */
  readonly pageRows: readonly FormCatalogItemRow[];
  /** Guardadas de otras páginas que el borrador toca (las de una propuesta del asistente): se ven con cambios o por borrar. */
  readonly extraRows: readonly FormCatalogItemRow[];
  readonly state: CatalogDraftState;
  readonly valueType: FormCatalogValueType;
  /** Ya se intentó guardar: los errores de la pantalla se ven. */
  readonly showErrors: boolean;
  /** Los campos guardados (E13): con su tipo se lee y se valida el valor de cada uno. */
  readonly fields?: readonly FormCatalogFieldDetail[];
  /** Los que se validan (los que viajan): sin los que el borrador quitó o les cambió el tipo. Si falta, todos los guardados. */
  readonly writableFields?: readonly FormCatalogFieldDetail[];
  /**
   * Las opciones que no cumplen el tipo o la regla nueva de un campo, como las dijo el servidor (`invalidRows`): se ven en su
   * celda, como un error del servidor, y no frenan el próximo guardado (lección 4).
   */
  readonly invalidValues?: Readonly<Record<string, RowError>>;
  readonly format: FormatState;
  readonly t: (key: string, options?: Record<string, unknown>) => string;
}

/** La posición de una guardada con los movimientos pendientes. */
export const positionOf = (state: CatalogDraftState, row: FormCatalogItemRow) => state.positions[row.id] ?? row.position;

/** La guardada de una clave: en la página o entre las que toca el borrador desde otra. */
export function savedRowOf(input: Pick<RowsInput, "pageRows" | "extraRows">, key: string | undefined): FormCatalogItemRow | undefined {
  return input.pageRows.find((item) => item.id === key) ?? input.extraRows.find((item) => item.id === key);
}

/**
 * De cada texto o código (`textKey`), las dos primeras filas que lo tienen, en el orden de la tabla: alcanza para encontrar, de
 * una fila, la primera otra que lo repite.
 */
function firstTwoBy<T>(items: readonly T[], valueOf: (item: T) => string): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const key = textKey(valueOf(item));
    const found = index.get(key);
    if (!found) index.set(key, [item]);
    else if (found.length < 2) found.push(item);
  }
  return index;
}

/**
 * Las filas de la tabla: la página en el orden pendiente, las de otras páginas que el borrador toca y las nuevas. Cada una con
 * todos sus errores (`problems`, lo que frena el guardado) y los que se ven (`errors`).
 */
export function catalogRows(input: RowsInput): (CatalogRowView & { readonly problems: RowError })[] {
  const { pageRows, extraRows, state, valueType, format, t } = input;
  const fields = input.fields ?? [];
  const writable = input.writableFields ?? fields;
  const ordered = [...pageRows].sort((a, b) => positionOf(state, a) - positionOf(state, b));
  const byPosition = new Map(ordered.map((row) => [positionOf(state, row), row]));
  const onPage = new Set(pageRows.map((row) => row.id));
  const draftOf = (row: FormCatalogItemRow): ItemDraft => withEdits(savedDraft(row, valueType, format, fields), state.edits[row.id]);
  const elsewhere = extraRows.filter((row) => !onPage.has(row.id) && (state.edits[row.id] || state.deletes.has(row.id)));
  const visible = [
    ...ordered.map((row) => ({ key: row.id, row, draft: draftOf(row) })),
    ...elsewhere.map((row) => ({ key: row.id, row, draft: draftOf(row) })),
    ...state.added.map((item) => ({ key: item.localId, row: undefined, draft: item as ItemDraft })),
  ];
  // Las que quedan (sin las que se borran al guardar), por código y por texto, en una sola pasada: cada fila busca su repetida
  // en el mapa y no en todas las demás, que con cada tecla crecía con el cuadrado de las filas (KAN-106).
  const remaining = visible.filter((item) => !state.deletes.has(item.key));
  const byCode = firstTwoBy(remaining, (item) => item.draft.code);
  const byText = firstTwoBy(remaining, (item) => item.draft.text);
  /** La primera otra que queda, en el orden de la tabla, con el mismo código o texto (`sameText`). */
  const otherWith = (index: Map<string, typeof visible>, value: string, key: string) => index.get(textKey(value))?.find((item) => item.key !== key);

  function problemsOf(key: string, row: FormCatalogItemRow | undefined, draft: ItemDraft): RowError {
    const errors: RowError = {};
    if (draft.text.length > catalogLimits.itemText) errors.text = t("forms:catalog.errors.textTooLong", { n: catalogLimits.itemText });
    if (draft.code.length > catalogLimits.itemCode) errors.code = t("forms:catalog.errors.codeTooLong", { n: catalogLimits.itemCode });
    if (draft.detail.length > catalogLimits.itemDetail) errors.detail = t("forms:catalog.errors.detailTooLong", { n: catalogLimits.itemDetail });
    // El código repetido se marca en la opción que lo escribió (una nueva o con el código cambiado), no en la guardada que ya
    // lo tenía, como lo marca el servidor: el modal se abre en ella (117).
    if (draft.code.trim() && (!row || state.edits[key]?.code !== undefined)) {
      const other = otherWith(byCode, draft.code, key);
      if (other?.row) errors.code ??= t("forms:catalog.errors.duplicateCode", { n: positionOf(state, other.row) });
    }
    // En un catálogo tipado, toda opción lleva su valor; uno guardado que no se tocó ya es canónico.
    if (valueType !== "Text" && (!row || state.edits[key]?.value !== undefined)) {
      const read = readValue(draft.value, valueType, format, t);
      if (read.error) errors.value = read.error;
    }
    // El valor de un campo se lee si se escribió (una nueva, o cambiado): uno guardado que no se tocó ya es canónico.
    const written = row ? Object.keys(state.edits[key]?.fields ?? {}) : Object.keys(draft.fields ?? {});
    for (const id of written) {
      const field = writable.find((item) => item.id === id);
      const read = field ? readFieldValue(draft.fields?.[id] ?? null, field.type, format, t) : null;
      if (read?.error) errors[fieldErrorKey(id)] = read.error;
    }
    return errors;
  }

  return visible.map(({ key, row, draft }) => {
    const pendingDelete = state.deletes.has(key);
    const touched = !row || state.edits[key]?.text !== undefined;
    const textRepeated = touched ? draft.text.trim() !== "" && otherWith(byText, draft.text, key) !== undefined : row.textRepeated;
    const neighbor = (offset: number) => row ? byPosition.get(positionOf(state, row) + offset) : undefined;
    // Una de otra página se mueve en la suya.
    const movable = row !== undefined && onPage.has(row.id) && !pendingDelete && state.deletes.size === 0;
    const server = { ...input.invalidValues?.[key], ...state.serverErrors[key] };
    const problems = { ...problemsOf(key, row, draft), ...server };
    return {
      key,
      itemId: row?.id,
      localId: row ? undefined : key,
      number: row ? positionOf(state, row) : null,
      draft,
      isNew: !row,
      pendingDelete,
      textRepeated,
      problems,
      errors: input.showErrors ? problems : server,
      canMoveUp: movable && Boolean(neighbor(-1)),
      canMoveDown: movable && Boolean(neighbor(1)),
    };
  });
}

/**
 * Una opción como viaja en el `PUT` o en el `POST`: una guardada sin tocar el valor manda el canónico que leyó. De los campos
 * (E13), el delta: en una guardada, solo los que cambiaron (`null` limpia); en una nueva, los que tienen valor.
 */
export function itemInputOf(row: CatalogRowView, original: FormCatalogItemRow | undefined, valueEdited: boolean,
  valueType: FormCatalogValueType, format: FormatState, t: (key: string) => string,
  fieldEdits?: Readonly<Record<string, FieldValue>>, fields: readonly FormCatalogFieldDetail[] = []): FormCatalogItemInput {
  const written = Object.entries(row.isNew ? row.draft.fields ?? {} : fieldEdits ?? {}).flatMap(([id, written]) => {
    const field = fields.find((item) => item.id === id);
    if (!field || (row.isNew && written === null)) return [];
    return [[id, readFieldValue(written, field.type, format, t).canonical] as const];
  });
  const value = valueType === "Text"
    ? row.draft.value.trim() === "" ? null : row.draft.value
    : original && !valueEdited ? original.value ?? null : readValue(row.draft.value, valueType, format, t).canonical;
  return {
    ...(row.itemId ? { itemId: row.itemId } : { localId: row.localId }),
    code: row.draft.code,
    text: row.draft.text,
    detail: row.draft.detail.trim() === "" ? null : row.draft.detail,
    value,
    isActive: row.draft.isActive,
    ...(written.length ? { fields: Object.fromEntries(written) } : {}),
  };
}

/** Todo el estado editable del borrador: se actualiza junto al reconciliar un guardado en vuelo (KAN-152). */
export interface CatalogDraftData {
  readonly name: string | undefined;
  readonly description: string | undefined;
  readonly edits: Readonly<Record<string, ItemEdits>>;
  readonly added: readonly NewItem[];
  readonly deletes: ReadonlySet<string>;
  readonly moves: readonly CatalogMove[];
  readonly positions: Readonly<Record<string, number>>;
  readonly sort: FormCatalogItemSortInput | null;
  readonly fieldsDraft: CatalogFieldsDraft | null;
  readonly presentationDraft: FormCatalogPresentationDetail | null;
  readonly selected: ReadonlySet<string>;
  readonly touched: Readonly<Record<string, FormCatalogItemRow>>;
}

/** Lo que viajó en el `PUT`, para quitar solo eso al responder 2xx y conservar lo editado mientras se guardaba (KAN-152). */
export interface CatalogSentSnapshot {
  readonly name: string;
  readonly description: string;
  readonly savedDescription: string;
  readonly edits: Readonly<Record<string, ItemEdits>>;
  readonly baseDrafts: Readonly<Record<string, ItemDraft>>;
  readonly added: readonly NewItem[];
  readonly deletes: ReadonlySet<string>;
  readonly movesCount: number;
  readonly positions: Readonly<Record<string, number>>;
  readonly sort: FormCatalogItemSortInput | null;
  readonly fieldsDraft: CatalogFieldsDraft | null;
  readonly presentationDraft: FormCatalogPresentationDetail | null;
  readonly selected: ReadonlySet<string>;
  readonly inputsByKey: ReadonlyMap<string, FormCatalogItemInput>;
  readonly baseTotal: number;
}

/** Los mapas de identidades que devuelve un `PUT` para opciones y campos nuevos. */
export interface CatalogSavedIdentities {
  readonly itemIdentityMap?: readonly FormCatalogItemIdentity[] | null;
  readonly fieldIdentityMap?: readonly FormCatalogFieldIdentity[] | null;
}

/** Una fila guardada tal como queda después del `PUT`: conserva lo no cambiado y aplica lo enviado (campos con delta). */
export function savedItemAfter(row: FormCatalogItemRow, input: FormCatalogItemInput | undefined, position: number): FormCatalogItemRow {
  if (!input) return { ...row, position };
  const fields = Object.fromEntries(
    Object.entries({ ...row.fields, ...input.fields }).filter((entry): entry is [string, string | boolean] => entry[1] != null),
  );
  return {
    ...row,
    position,
    code: input.code ?? row.code,
    text: input.text ?? row.text,
    detail: input.detail ?? null,
    value: input.value ?? null,
    isActive: input.isActive ?? row.isActive,
    fields,
  };
}

/** Una opción nueva ya guardada en el servidor, con el `itemId` que devolvió `itemIdentityMap`. */
function createdItemRow(itemId: string, input: FormCatalogItemInput | undefined, fallback: NewItem, position: number): FormCatalogItemRow {
  const fields = Object.fromEntries(
    Object.entries(input?.fields ?? {}).filter((entry): entry is [string, string | boolean] => entry[1] != null),
  );
  return {
    id: itemId,
    position,
    code: input?.code ?? fallback.code,
    text: input?.text ?? fallback.text,
    detail: input ? input.detail ?? null : fallback.detail.trim() === "" ? null : fallback.detail,
    value: input ? input.value ?? null : fallback.value.trim() === "" ? null : fallback.value,
    isActive: input?.isActive ?? fallback.isActive,
    textRepeated: false,
    fields,
  };
}

const editableItemFields: readonly (Exclude<keyof ItemDraft, "fields">)[] = ["code", "text", "detail", "value", "isActive"];

/**
 * Lo que siguió cambiando en una opción guardada después de mandar el `PUT`: quita los campos que viajaron con el mismo valor
 * y conserva tanto cambios nuevos como un valor devuelto a su estado previo (`baseDraft`) mientras el pedido esperaba.
 */
export function reconcileItemEdits(current: ItemEdits | undefined, sent: ItemEdits | undefined, baseDraft?: ItemDraft): ItemEdits {
  if (!sent) return current ?? {};
  const next: Record<string, unknown> = {};
  for (const field of editableItemFields) {
    const cur = current?.[field];
    const snt = sent[field];
    if (snt === undefined) {
      if (cur !== undefined) next[field] = cur;
    } else if (cur !== undefined) {
      if (cur !== snt) next[field] = cur;
    } else if (baseDraft !== undefined && baseDraft[field] !== snt) {
      next[field] = baseDraft[field];
    }
  }
  const currentFields = current?.fields ?? {};
  const sentFields = sent.fields ?? {};
  const fieldIds = new Set([...Object.keys(currentFields), ...Object.keys(sentFields)]);
  const nextFields: Record<string, FieldValue> = {};
  for (const id of fieldIds) {
    const hasCurrent = Object.hasOwn(currentFields, id);
    const hasSent = Object.hasOwn(sentFields, id);
    if (!hasSent) {
      if (hasCurrent) nextFields[id] = currentFields[id];
    } else if (hasCurrent) {
      if (currentFields[id] !== sentFields[id]) nextFields[id] = currentFields[id];
    } else if (baseDraft !== undefined) {
      const baseValue = baseDraft.fields?.[id] ?? null;
      if (baseValue !== sentFields[id]) nextFields[id] = baseValue;
    }
  }
  return Object.keys(nextFields).length ? { ...(next as ItemEdits), fields: nextFields } : (next as ItemEdits);
}

/** Diferencia entre una opción nueva editada durante el guardado y la versión que viajó en el `PUT`. */
function diffNewItem(current: NewItem, sent: NewItem): ItemEdits {
  const fieldIds = new Set([...Object.keys(sent.fields ?? {}), ...Object.keys(current.fields ?? {})]);
  const currentFields = Object.fromEntries([...fieldIds].map((id) => [id, current.fields?.[id] ?? null]));
  return cleanEdits({
    code: current.code, text: current.text, detail: current.detail, value: current.value, isActive: current.isActive,
    ...(fieldIds.size ? { fields: currentFields } : {}),
  }, sent);
}

function sameSort(a: FormCatalogItemSortInput | null, b: FormCatalogItemSortInput | null): boolean {
  return a === b || (a !== null && b !== null && a.column === b.column && a.descending === b.descending);
}

/**
 * Al entrar un 2xx mientras un borrador sigue abierto (p. ej. la copia del modal «Campos de …», KAN-304), le pone a cada
 * campo nuevo el `id` que devolvió `fieldIdentityMap`, fija la clave guardada y saca las bajas ya confirmadas en ese envío.
 */
export function applySavedFieldIdentities(
  current: CatalogFieldsDraft,
  sent: CatalogFieldsDraft | null,
  identities: readonly FormCatalogFieldIdentity[],
  savedFields?: readonly CatalogFieldDraft[],
): CatalogFieldsDraft {
  if (!sent) return current;
  const byLocalId = new Map(identities.map((entry) => [entry.localId, entry.fieldId]));
  const sentByLocalId = new Map(sent.fields.filter((field) => !field.id).map((field) => [field.localKey, field]));
  const savedById = new Map((savedFields ?? []).filter((field) => field.id).map((field) => [field.id!, field]));
  const confirmedAlready = new Set(sent.confirmedRemovals);
  return {
    fields: current.fields.map((field) => {
      if (field.id) {
        const latest = savedById.get(field.id);
        return latest && latest.valuesCount !== field.valuesCount ? { ...field, valuesCount: latest.valuesCount } : field;
      }
      const assigned = byLocalId.get(field.localKey);
      if (!assigned) return field;
      const savedKey = savedById.get(assigned)?.key ?? sentByLocalId.get(field.localKey)?.key ?? field.key;
      const valuesCount = savedById.get(assigned)?.valuesCount ?? field.valuesCount;
      return { ...field, id: assigned, localKey: assigned, key: savedKey, keyEdited: true, valuesCount };
    }),
    confirmedRemovals: current.confirmedRemovals.filter((id) => !confirmedAlready.has(id)),
  };
}

function reconcileFieldsDraft(current: CatalogFieldsDraft | null, sent: CatalogFieldsDraft | null,
  identities: readonly FormCatalogFieldIdentity[]): CatalogFieldsDraft | null {
  if (!current) return null;
  if (sent && sameFieldsDraft(current, sent)) return null;
  return applySavedFieldIdentities(current, sent, identities);
}

/**
 * Al responder 2xx el `PUT`, saca del borrador solo lo que viajó en `sent` y conserva intacto todo lo que la persona siguió
 * escribiendo mientras el guardado estaba en curso (KAN-152). Una opción nueva enviada y editada en vuelo pasa a `edits` con el
 * `itemId` de `itemIdentityMap` para no duplicarse en el próximo guardado.
 */
export function reconcileSavedDraft(current: CatalogDraftData, sent: CatalogSentSnapshot, result: CatalogSavedIdentities): CatalogDraftData {
  const name = current.name === undefined || current.name === sent.name ? undefined : current.name;
  const description = current.description === undefined || current.description === sent.description || current.description === sent.savedDescription
    ? undefined : current.description;
  const deletes = new Set([...current.deletes].filter((id) => !sent.deletes.has(id)));

  const edits: Record<string, ItemEdits> = {};
  const editKeys = new Set([...Object.keys(current.edits), ...Object.keys(sent.edits)]);
  for (const key of editKeys) {
    if (sent.deletes.has(key)) continue;
    const remaining = reconcileItemEdits(current.edits[key], sent.edits[key], sent.baseDrafts[key]);
    if (Object.keys(remaining).length) edits[key] = remaining;
  }

  const sentAdded = new Map(sent.added.map((item, index) => [item.localId, { item, index }]));
  const itemIds = new Map((result.itemIdentityMap ?? []).map((entry) => [entry.localId, entry.itemId]));
  const added: NewItem[] = [];
  const promotedRows: Record<string, FormCatalogItemRow> = {};
  const remappedSelection = new Map<string, string>();
  // La fila guardada de una nueva que viajó, como la deja el servidor: al final, después de las que quedaron, y con la
  // posición desde 0, como la suya (sin las que se borraron en el mismo `PUT`).
  const promote = (assigned: string, localId: string, previous: { item: NewItem; index: number }) => {
    promotedRows[assigned] = createdItemRow(assigned, sent.inputsByKey.get(localId), previous.item,
      sent.baseTotal - sent.deletes.size + previous.index);
  };
  for (const item of current.added) {
    const previous = sentAdded.get(item.localId);
    if (!previous) {
      added.push(item);
      continue;
    }
    const diff = diffNewItem(item, previous.item);
    const changed = Object.keys(diff).length > 0;
    const assigned = itemIds.get(item.localId);
    if (assigned) {
      // Ya es una guardada: lo editado y la selección de mientras volaba siguen con su `itemId`.
      if (changed) edits[assigned] = diff;
      if (changed || current.selected.has(item.localId)) promote(assigned, item.localId, previous);
      remappedSelection.set(item.localId, assigned);
    } else if (changed) {
      added.push(item);
    }
  }
  // Una nueva que se quitó mientras volaba el `PUT` que la creaba ya quedó guardada: queda por borrar, como una guardada (129).
  const currentAdded = new Set(current.added.map((item) => item.localId));
  for (const [localId, previous] of sentAdded) {
    const assigned = itemIds.get(localId);
    if (currentAdded.has(localId) || !assigned) continue;
    deletes.add(assigned);
    promote(assigned, localId, previous);
  }

  const moves = current.moves.slice(sent.movesCount);
  const positions = moves.length
    ? Object.fromEntries(Object.entries(current.positions).filter(([id]) => !sent.deletes.has(id)))
    : {};
  const sort = sameSort(current.sort, sent.sort) ? null : current.sort;
  const fieldsDraft = reconcileFieldsDraft(current.fieldsDraft, sent.fieldsDraft, result.fieldIdentityMap ?? []);
  const presentationDraft = current.presentationDraft === null
    || (sent.presentationDraft !== null && JSON.stringify(current.presentationDraft) === JSON.stringify(sent.presentationDraft))
    ? null : current.presentationDraft;

  const selected = new Set<string>();
  for (const key of current.selected) {
    if (sent.deletes.has(key) || sent.selected.has(key)) continue;
    const mapped = remappedSelection.get(key);
    if (mapped) {
      selected.add(mapped);
    } else if (!sentAdded.has(key) || added.some((item) => item.localId === key)) {
      selected.add(key);
    }
  }

  const touched: Record<string, FormCatalogItemRow> = { ...promotedRows };
  for (const [id, row] of Object.entries(current.touched)) {
    if (sent.deletes.has(id)) continue;
    if (!edits[id] && !deletes.has(id) && !selected.has(id)) continue;
    touched[id] = savedItemAfter(row, sent.inputsByKey.get(id), sent.positions[id] ?? row.position);
  }

  return { name, description, edits, added, deletes, moves, positions, sort, fieldsDraft, presentationDraft, selected, touched };
}
