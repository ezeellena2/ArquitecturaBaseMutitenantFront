import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { useFormat } from "@/shared/format/useFormat";
import type {
  FormCatalogFieldDetail,
  FormCatalogFieldIdentity,
  FormCatalogFieldUsage,
  FormCatalogItemInput,
  FormCatalogItemRow,
  FormCatalogItemSortInput,
  FormCatalogMoveDirection,
  FormCatalogPresentationDetail,
  FormCatalogResponse,
  FormCatalogValueType,
  UpdateFormCatalogRequest,
} from "../api/types";
import { catalogFieldErrors, catalogFieldFilterUsage, catalogFieldInUse, catalogInvalidRows } from "../errors";
import {
  checkCatalogFields, fieldColumnsOf, fieldDraftsOf, fieldInputsOf, removedFieldKeysOf, sameFieldsDraft, sortAfterFields,
  type CatalogFieldDraft, type CatalogFieldErrors, type CatalogFieldsDraft,
} from "../lib/catalogFields";
import { defaultPresentation, normalizePresentation, placeKeys } from "../lib/catalogPresentation";
import {
  catalogRows, changedFieldsOf, cleanEdits, fieldErrorKey, itemInputOf, positionOf, reconcileSavedDraft, savedDraft, savedRowOf,
  type CatalogDraftData, type CatalogDraftState, type CatalogRowView, type CatalogSavedIdentities, type CatalogSentSnapshot,
  type ItemDraft, type ItemEdits, type NewItem, type RowError,
} from "../lib/catalogDraft";
import { catalogLimits } from "../lib/catalogLimits";
import { codeFromText, editableValue, fieldDraftValue, textKey, uniqueCode, type FieldValue } from "../lib/catalogValues";
import type { CatalogProposalDraft } from "../lib/proposal";

/** Las opciones del borrador como estaban al abrir el modal de opciones: «Cancelar» o Esc las devuelven así (117). */
export interface CatalogDraftSnapshot {
  readonly edits: Readonly<Record<string, ItemEdits>>;
  readonly added: readonly NewItem[];
  readonly deletes: ReadonlySet<string>;
  readonly selected: ReadonlySet<string>;
  readonly serverErrors: Readonly<Record<string, RowError>>;
  /** Cuántos guardados habían entrado al tomarla: si entra otro con el modal abierto, «Cancelar» le saca lo que viajó (KAN-152). */
  readonly savedRound: number;
}

/** El último guardado de campos que entró, para reconciliar el modal abierto mientras volaba (KAN-304). */
export interface CatalogFieldsSync {
  readonly round: number;
  readonly sent: CatalogFieldsDraft | null;
  readonly identities: readonly FormCatalogFieldIdentity[];
}

/** El último guardado que entró, con lo que viajó, para reconciliar la foto de un modal abierto mientras volaba (KAN-152). */
interface CatalogSavedRound {
  readonly round: number;
  readonly sent: CatalogSentSnapshot;
  readonly result: CatalogSavedIdentities;
}

/**
 * La foto del modal de opciones cuando el guardado que volaba al abrirlo entró con el modal abierto: le saca lo que viajó, con
 * el mismo `reconcileSavedDraft` del borrador (KAN-152). Así «Cancelar» no devuelve lo ya guardado: ni un borrado hecho, que
 * quedaría invisible y trabaría los guardados siguientes, ni una opción ya creada como nueva, ni una edición ya guardada.
 * `touched` suma las filas que la foto necesita para dibujarse.
 */
function reconcileSavedPhoto(current: CatalogDraftData, photo: CatalogDraftSnapshot, { sent, result }: CatalogSavedRound): CatalogDraftData {
  const next = reconcileSavedDraft({
    name: undefined, description: undefined, moves: [], positions: {}, sort: null, fieldsDraft: null, presentationDraft: null,
    edits: photo.edits, added: photo.added, deletes: photo.deletes, selected: photo.selected, touched: current.touched,
  }, sent, result);
  return { ...current, edits: next.edits, added: next.added, deletes: next.deletes, selected: next.selected, touched: { ...current.touched, ...next.touched } };
}

const emptyEdits: Readonly<Record<string, ItemEdits>> = {};
const emptyDraftData: CatalogDraftData = {
  name: undefined,
  description: undefined,
  edits: emptyEdits,
  added: [],
  deletes: new Set(),
  moves: [],
  positions: {},
  sort: null,
  fieldsDraft: null,
  presentationDraft: null,
  selected: new Set(),
  touched: {},
};
const itemFields = { code: 1, text: 1, detail: 1, value: 1 } as const;
const serverFieldPart: Readonly<Record<string, keyof CatalogFieldErrors>> = {
  name: "name", key: "key", type: "type", required: "required",
  length: "length", maxLength: "length", range: "range", min: "range", max: "range", catalog: "catalog", sourceCatalogId: "catalog",
  role: "role",
};

function otherRowsOf(extraRows: readonly FormCatalogItemRow[], touched: Readonly<Record<string, FormCatalogItemRow>>): FormCatalogItemRow[] {
  if (!extraRows.length) return Object.values(touched);
  const extraIds = new Set(extraRows.map((item) => item.id));
  return [...extraRows, ...Object.values(touched).filter((row) => !extraIds.has(row.id))];
}

function rowIndexOf(pageRows: readonly FormCatalogItemRow[], extraRows: readonly FormCatalogItemRow[],
  touched: Readonly<Record<string, FormCatalogItemRow>>): Map<string, FormCatalogItemRow> {
  const index = new Map<string, FormCatalogItemRow>();
  for (const row of Object.values(touched)) index.set(row.id, row);
  for (const row of extraRows) index.set(row.id, row);
  for (const row of pageRows) index.set(row.id, row);
  return index;
}

/**
 * Lo que el servidor rechazó de un campo al guardar (E13): el campo del modal, la parte (`type`, `required`…) y su texto, y, si
 * cambiar el tipo o una regla no entra en las opciones, cuántas son y las primeras (`invalidRows`). Se dice arriba de la tabla,
 * con «Revisar», que abre el modal en ese campo.
 */
export interface CatalogFieldIssue {
  readonly localKey: string;
  readonly fieldName?: string;
  readonly part: string | null;
  readonly message: string;
  readonly invalid: ReturnType<typeof catalogInvalidRows>;
}

/** Campo cuya quita fue rechazada con `409 Forms.Catalog.FieldInUse` (E14 F7): vuelve al borrador y abre «Quitar «…»». */
export interface CatalogFieldInUseRejection {
  readonly localKey: string;
  readonly name: string;
  readonly forms: readonly FormCatalogFieldUsage[] | null;
}

/** Lo que frena guardar sin preguntarle al servidor: una columna de la opción o el valor de un campo. */
const isScreenCheck = (field: string) => field in itemFields || field.startsWith("field:");

/**
 * El borrador del editor de un catálogo (C3): el nombre, la descripción y las opciones cambiadas, las nuevas, las que se
 * borran al guardar, los movimientos y el orden pendientes, sobre la página que se ve. Da las filas con sus errores (los de
 * la pantalla, recién después de intentar guardar) y arma lo que viaja: el `PUT` con solo lo que cambió, o las opciones del
 * `POST`. No lee ni escribe en el servidor.
 */
export function useCatalogDraft({ pageRows, extraRows, saved, valueType }: {
  pageRows: readonly FormCatalogItemRow[];
  extraRows: readonly FormCatalogItemRow[];
  saved: FormCatalogResponse | undefined;
  valueType: FormCatalogValueType;
}) {
  const { t, i18n } = useTranslation(["forms", "common"]);
  const format = useFormat();

  const [data, setData] = useState<CatalogDraftData>(emptyDraftData);
  const { name, description, edits, added, deletes, moves, positions, sort, fieldsDraft, presentationDraft, selected, touched } = data;
  const [fieldIssue, setFieldIssue] = useState<CatalogFieldIssue | null>(null);
  const [fieldInUse, setFieldInUse] = useState<CatalogFieldInUseRejection | null>(null);
  const [inUseOverrides, setInUseOverrides] = useState<Readonly<Record<string, readonly FormCatalogFieldUsage[] | null>>>({});
  const [presentationError, setPresentationError] = useState<string | undefined>(undefined);
  const [sortError, setSortError] = useState<string | undefined>(undefined);
  const [serverErrors, setServerErrors] = useState<Readonly<Record<string, RowError>>>({});
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  // Antes de intentar guardar, nada va en rojo, tampoco una fila recién agregada (formularios, 2026-10-24).
  const [attempted, setAttempted] = useState(false);
  // Sube cada vez que guardar encuentra un error en las opciones: el modal se abre en la primera con problemas (117).
  const [errorRound, setErrorRound] = useState(0);
  const [lastSaved, setLastSaved] = useState<CatalogSavedRound | null>(null);
  // Lo que se mandó: el índice de un error de `items[i]` o `deleteItems[i]` es el del pedido, no el de la tabla.
  // Desde la E13, también el orden de los campos que se mandaron: `fields.{i}` es el índice de esa lista (salvo al quitar sin confirmar, que indexa los activos leídos).
  const sent = useRef<{ items: string[]; deleteItems: string[]; fields: string[]; savedFields: { localKey: string; name: string }[] }>({
    items: [], deleteItems: [], fields: [], savedFields: [],
  });

  const savedFieldDetails: FormCatalogFieldDetail[] = (saved?.fields ?? []).map((detail) => Object.hasOwn(inUseOverrides, detail.id)
    ? { ...detail, inUse: true, usedIn: inUseOverrides[detail.id] ? [...inUseOverrides[detail.id]!] : null }
    : detail);
  const savedFields = fieldDraftsOf(savedFieldDetails, format);
  const fields = fieldsDraft ?? savedFields;
  // Los campos cuyos valores se cargan, se validan y viajan: guardados, activos en el borrador y con el mismo tipo y catálogo.
  // El valor pendiente de uno que se quitó o cambió de tipo no viaja ni frena, y vuelve si el campo queda como estaba.
  const writableFields = fieldColumnsOf(fields, savedFieldDetails).flatMap((column) => column.editable && column.detail ? [column.detail] : []);
  // Lo que puede ir a WhatsApp: los campos activos guardados que siguen en el borrador (uno nuevo todavía no tiene identidad),
  // con el tipo guardado, que es en el que están escritos sus valores: uno al que el borrador le cambió el tipo queda grisado
  // hasta guardar, y «Por ejemplo» dice lo que tiene («Capital»), nunca la identidad de su opción.
  const presentationFields = fields.fields.flatMap((field) => field.id
    ? [{ id: field.id, name: field.name, type: savedFieldDetails.find((saved) => saved.id === field.id)?.type ?? field.type }] : []);
  const presentationKeys = placeKeys({ valueType, fields: presentationFields });
  const savedPresentation = normalizePresentation(saved?.presentation ?? defaultPresentation, presentationKeys);
  const presentation = presentationDraft ? normalizePresentation(presentationDraft, presentationKeys) : savedPresentation;
  const state: CatalogDraftState = { edits, added, deletes, moves, positions, sort, serverErrors };
  const otherRows = otherRowsOf(extraRows, touched);
  const invalidValues = invalidValuesOf(fieldIssue);
  const rows = catalogRows({ pageRows, extraRows: otherRows, state, valueType, showErrors: attempted, format, t, fields: savedFieldDetails, writableFields, invalidValues });
  const byPosition = new Map(pageRows.map((row) => [positionOf(state, row), row]));
  // Un rechazo de una opción que no se dibuja (un borrado de una que ya no está en la página ni en el borrador) no tiene dónde
  // verse en la tabla: la página lo dice en la franja, para que no se pierda.
  const drawnKeys = new Set(rows.map((row) => row.key));
  const hiddenRowErrors = Object.entries(serverErrors).some(([key, errors]) => !drawnKeys.has(key) && Object.values(errors).some(Boolean));
  const savedRow = (key: string | undefined) => savedRowOf({ pageRows, extraRows: otherRows }, key);

  const fieldsDirty = fieldsDraft !== null;
  const presentationDirty = presentationDraft !== null;
  const currentName = name ?? saved?.name ?? "";
  const currentDescription = description ?? saved?.description ?? "";
  const itemsDirty = Object.keys(edits).length > 0 || added.length > 0 || deletes.size > 0 || moves.length > 0 || sort !== null;
  const isDirty = itemsDirty || fieldsDirty || presentationDirty || (saved ? currentName !== saved.name || currentDescription !== (saved.description ?? "") : false);
  const total = (saved?.itemCounts.total ?? 0) + added.length - deletes.size;

  /** Las opciones de `invalidRows` que se ven, con su motivo en la celda del campo; un campo nuevo no tiene valores. */
  function invalidValuesOf(issue: CatalogFieldIssue | null): Readonly<Record<string, RowError>> | undefined {
    const fieldId = issue ? fields.fields.find((field) => field.localKey === issue.localKey)?.id : undefined;
    if (!issue?.invalid || !fieldId) return undefined;
    return Object.fromEntries(issue.invalid.rows.filter((row) => row.itemId)
      .map((row) => [row.itemId, { [fieldErrorKey(fieldId)]: format.formatEnum("FormCatalogInvalidRowReason", row.reason) }]));
  }

  function applyEdit(current: CatalogDraftData, key: string, patch: ItemEdits): CatalogDraftData {
    const merged = (base: ItemEdits | undefined): ItemEdits =>
      ({ ...base, ...patch, ...(patch.fields ? { fields: { ...base?.fields, ...patch.fields } } : {}) });
    if (current.added.some((item) => item.localId === key)) {
      return { ...current, added: current.added.map((item) => item.localId === key ? { ...item, ...merged(item) } : item) };
    }
    const row = savedRowOf({ pageRows, extraRows: otherRowsOf(extraRows, current.touched) }, key);
    if (!row) return current;
    const nextTouched = current.touched[row.id] === row ? current.touched : { ...current.touched, [row.id]: row };
    const clean = cleanEdits(merged(current.edits[key]), savedDraft(row, valueType, format, savedFieldDetails));
    const rest = { ...current.edits };
    delete rest[key];
    const nextEdits = Object.keys(clean).length ? { ...rest, [key]: clean } : rest;
    return { ...current, touched: nextTouched, edits: nextEdits };
  }

  function edit(key: string, patch: ItemEdits) {
    // Cambiar un dato borra lo que el servidor dijo de él: vuelve a mandarse y el servidor decide.
    const cleared: string[] = [...Object.keys(patch).filter((field) => field !== "fields"), ...Object.keys(patch.fields ?? {}).map(fieldErrorKey)];
    setServerErrors((current) => {
      if (!current[key]) return current;
      return { ...current, [key]: Object.fromEntries(Object.entries(current[key]).filter(([field]) => !cleared.includes(field))) };
    });
    // Lo mismo con la marca de `invalidRows`: el valor nuevo se lee en la pantalla (uno ilegible frena) y el servidor decide.
    const editedFieldIds = Object.keys(patch.fields ?? {});
    if (editedFieldIds.length) setFieldIssue((current) => {
      const fieldId = current?.invalid ? fields.fields.find((field) => field.localKey === current.localKey)?.id : undefined;
      if (!current?.invalid || !fieldId || !editedFieldIds.includes(fieldId)) return current;
      return { ...current, invalid: { ...current.invalid, rows: current.invalid.rows.filter((row) => row.itemId !== key) } };
    });
    setData((current) => applyEdit(current, key, patch));
  }

  function add(): string {
    const localId = `local-${crypto.randomUUID()}`;
    setData((current) => ({ ...current, added: [...current.added, { localId, code: "", text: "", detail: "", value: "", isActive: true, fields: {} }] }));
    return localId;
  }

  /** 🗑: una nueva se quita sin preguntar; una guardada queda por borrar hasta guardar, y se puede restaurar (129). */
  function remove(key: string) {
    setData((current) => {
      const nextSelected = new Set(current.selected);
      nextSelected.delete(key);
      if (current.added.some((item) => item.localId === key)) {
        return { ...current, selected: nextSelected, added: current.added.filter((item) => item.localId !== key) };
      }
      const row = savedRowOf({ pageRows, extraRows: otherRowsOf(extraRows, current.touched) }, key);
      const nextTouched = row && current.touched[row.id] !== row ? { ...current.touched, [row.id]: row } : current.touched;
      const nextDeletes = new Set(current.deletes).add(key);
      return { ...current, selected: nextSelected, touched: nextTouched, deletes: nextDeletes };
    });
  }

  function restore(key: string) {
    setData((current) => {
      const nextDeletes = new Set(current.deletes);
      nextDeletes.delete(key);
      return { ...current, deletes: nextDeletes };
    });
    setServerErrors((current) => { const next = { ...current }; delete next[key]; return next; });
  }

  /** ↑ ↓ intercambian con la vecina a la vista; el servidor aplica los movimientos en este orden al guardar (C4). */
  function move(key: string, direction: FormCatalogMoveDirection) {
    const row = pageRows.find((item) => item.id === key);
    if (!row) return;
    const neighbor = byPosition.get(positionOf(state, row) + (direction === "Up" ? -1 : 1));
    if (!neighbor) return;
    const rowPos = positionOf(state, row);
    const neighborPos = positionOf(state, neighbor);
    setData((current) => ({
      ...current,
      positions: { ...current.positions, [row.id]: neighborPos, [neighbor.id]: rowPos },
      moves: [...current.moves, { itemId: row.id, direction }],
    }));
  }

  /** «Listo» del modal de los campos: quedan en el borrador, y si se quitó el campo del orden pendiente, el orden se cancela (224). */
  function setFields(next: CatalogFieldsDraft) {
    const nextSort = sortAfterFields(sort, next.fields);
    if (nextSort !== sort) setSortError(undefined);
    setData((current) => ({
      ...current,
      fieldsDraft: sameFieldsDraft(next, savedFields) ? null : next,
      sort: sortAfterFields(current.sort, next.fields),
    }));
    // Lo que el servidor dijo de los campos vale para los que se mandaron: cambiarlos vuelve a dejarlo en sus manos.
    setFieldIssue(null);
  }

  /** «En WhatsApp»: lo elegido queda en el borrador; volver a lo guardado lo deja sin cambios. */
  function setPresentation(next: FormCatalogPresentationDetail) {
    const normalized = normalizePresentation(next, presentationKeys);
    setData((current) => ({
      ...current,
      presentationDraft: JSON.stringify(normalized) === JSON.stringify(savedPresentation) ? null : normalized,
    }));
    setPresentationError(undefined);
  }

  function discardMoves() {
    setData((current) => ({ ...current, moves: [], positions: {} }));
  }

  function setActive(keys: Iterable<string>, isActive: boolean) {
    const list = [...keys];
    if (!list.length) return;
    const keySet = new Set(list);
    setServerErrors((current) => {
      let changed = false;
      const next: Record<string, RowError> = { ...current };
      for (const key of keySet) {
        if (!next[key]) continue;
        changed = true;
        next[key] = Object.fromEntries(Object.entries(next[key]).filter(([field]) => field !== "isActive"));
      }
      return changed ? next : current;
    });
    setData((current) => {
      const byId = rowIndexOf(pageRows, extraRows, current.touched);
      let addedChanged = false;
      const nextAdded = current.added.map((item) => {
        if (!keySet.has(item.localId)) return item;
        addedChanged = true;
        return { ...item, isActive };
      });
      const addedKeys = new Set(current.added.map((item) => item.localId));
      let nextTouched: Record<string, FormCatalogItemRow> | null = null;
      const nextEdits: Record<string, ItemEdits> = { ...current.edits };
      let editsChanged = false;
      for (const key of keySet) {
        if (addedKeys.has(key)) continue;
        const row = byId.get(key);
        if (!row) continue;
        if (current.touched[row.id] !== row) {
          nextTouched ??= { ...current.touched };
          nextTouched[row.id] = row;
        }
        const clean = cleanEdits({ ...nextEdits[key], isActive }, savedDraft(row, valueType, format, savedFieldDetails));
        if (Object.keys(clean).length) nextEdits[key] = clean;
        else delete nextEdits[key];
        editsChanged = true;
      }
      if (!addedChanged && !editsChanged && !nextTouched) return current;
      return {
        ...current,
        added: addedChanged ? nextAdded : current.added,
        edits: editsChanged ? nextEdits : current.edits,
        touched: nextTouched ?? current.touched,
      };
    });
  }

  /** Selecciona o quita una opción; si es guardada, recuerda su fila para que «Dar de baja»/«Reactivar» la alcancen desde otra página (KAN-156). */
  function toggleSelected(key: string) {
    setData((current) => {
      const nextSelected = new Set(current.selected);
      let nextTouched = current.touched;
      if (nextSelected.has(key)) {
        nextSelected.delete(key);
      } else {
        nextSelected.add(key);
        const row = savedRowOf({ pageRows, extraRows: otherRowsOf(extraRows, nextTouched) }, key);
        if (row && nextTouched[row.id] !== row) nextTouched = { ...nextTouched, [row.id]: row };
      }
      return { ...current, selected: nextSelected, touched: nextTouched };
    });
  }

  /** Suma o quita solo las opciones visibles de esta página, sin pisar las elegidas en otras páginas (KAN-156). */
  function selectPage(all: boolean) {
    const visibleKeys = rows.filter((row) => !row.pendingDelete).map((row) => row.key);
    setData((current) => {
      const nextSelected = new Set(current.selected);
      let nextTouched: Record<string, FormCatalogItemRow> | null = null;
      const byId = all ? rowIndexOf(pageRows, extraRows, current.touched) : null;
      for (const key of visibleKeys) {
        if (all) {
          nextSelected.add(key);
          const row = byId?.get(key);
          if (row && current.touched[row.id] !== row) {
            nextTouched ??= { ...current.touched };
            nextTouched[row.id] = row;
          }
        } else {
          nextSelected.delete(key);
        }
      }
      return { ...current, selected: nextSelected, touched: nextTouched ?? current.touched };
    });
  }

  /** Generar los códigos que faltan: en las opciones a la vista sin código, desde su texto, sin repetir los que ya están. */
  function generateMissingCodes() {
    const taken = new Set(rows.filter((row) => !row.pendingDelete).map((row) => textKey(row.draft.code)).filter(Boolean));
    for (const row of rows) {
      if (row.draft.code.trim() || !row.draft.text.trim() || row.pendingDelete) continue;
      const base = codeFromText(row.draft.text);
      if (!base) continue;
      const code = uniqueCode(base, taken);
      taken.add(textKey(code));
      edit(row.key, { code });
    }
  }

  /** «Generar desde el texto» del modal: el código de esa opción, desde su texto, sin repetir el de otra. */
  function generateCode(key: string) {
    const row = rows.find((item) => item.key === key);
    if (!row || !row.draft.text.trim()) return;
    const base = codeFromText(row.draft.text);
    if (!base) return;
    const taken = new Set(rows.filter((item) => item.key !== key && !item.pendingDelete)
      .map((item) => textKey(item.draft.code)).filter(Boolean));
    edit(key, { code: uniqueCode(base, taken) });
  }

  function takeSnapshot(): CatalogDraftSnapshot {
    return { edits, added, deletes, selected, serverErrors, savedRound: lastSaved?.round ?? 0 };
  }

  /**
   * «Cancelar» y Esc del modal de opciones. Si entró un guardado con el modal abierto, la foto pierde lo que viajó, como el
   * borrador (KAN-152): con el modal abierto la página queda detrás y no se puede guardar, así que es el que volaba al abrirlo.
   */
  function restoreSnapshot(snapshot: CatalogDraftSnapshot) {
    const entered = lastSaved && lastSaved.round > snapshot.savedRound ? lastSaved : null;
    if (!entered) {
      setData((current) => ({ ...current, edits: snapshot.edits, added: snapshot.added, deletes: snapshot.deletes, selected: snapshot.selected }));
      setServerErrors(snapshot.serverErrors);
      return;
    }
    setData((current) => reconcileSavedPhoto(current, snapshot, entered));
    setServerErrors({});
  }

  /**
   * Lo que propone el asistente (catalogoptions.edit@1), sin guardar: lo que cambia en cada guardada, las nuevas y las que
   * se borran al guardar. Las guardadas de otras páginas que toca llegan por `extraRows`. Desde ahí se editan como siempre.
   */
  function propose(draft: CatalogProposalDraft) {
    setData((current) => {
      const nextEdits = { ...current.edits };
      for (const [key, patch] of Object.entries(draft.changes)) {
        const { value, fields: values, ...rest } = patch;
        nextEdits[key] = { ...nextEdits[key], ...rest, ...(value !== undefined ? { value: editableValue(value, valueType, format) } : {}),
          ...(values ? { fields: { ...nextEdits[key]?.fields, ...editableFields(values) } } : {}) };
      }
      return {
        ...current,
        edits: nextEdits,
        added: [...current.added, ...draft.added.map((item) => ({ ...item, value: editableValue(item.value, valueType, format), fields: editableFields(item.fields) }))],
        deletes: new Set([...current.deletes, ...draft.deletes]),
      };
    });
  }

  /** Los valores de los campos de la propuesta, canónicos, como se escriben en su celda (el número con la región del idioma). */
  function editableFields(values: Readonly<Record<string, FieldValue>>): Record<string, FieldValue> {
    return Object.fromEntries(Object.entries(values).map(([id, raw]) => [id, fieldDraftValue(raw, savedFieldDetails.find((field) => field.id === id)?.type, format)]));
  }

  /** Quita las opciones del borrador (otro origen o tipo en un catálogo nuevo, después de preguntar), sin tocar el nombre. */
  function clearItems() {
    setData((current) => ({ ...current, touched: {}, edits: emptyEdits, added: [], deletes: new Set(), selected: new Set() }));
    setServerErrors({});
  }

  /** Foto exacta de lo que salió en el `PUT`, para reconciliarlo en `commitSaved` (KAN-152). */
  function captureSent(request: UpdateFormCatalogRequest): CatalogSentSnapshot {
    const inputsByKey = new Map<string, FormCatalogItemInput>();
    for (const input of request.items ?? []) {
      const key = input.itemId ?? input.localId;
      if (key) inputsByKey.set(key, input);
    }
    const baseDrafts: Record<string, ItemDraft> = {};
    for (const key of Object.keys(data.edits)) {
      const row = savedRow(key);
      if (row) baseDrafts[key] = savedDraft(row, valueType, format, savedFieldDetails);
    }
    return {
      name: currentName,
      description: currentDescription,
      savedDescription: request.description ?? "",
      edits: data.edits,
      baseDrafts,
      added: data.added,
      deletes: new Set(data.deletes),
      movesCount: data.moves.length,
      positions: { ...data.positions },
      sort: data.sort,
      fieldsDraft: data.fieldsDraft,
      presentationDraft: data.presentationDraft,
      selected: new Set(data.selected),
      inputsByKey,
      baseTotal: saved?.itemCounts.total ?? 0,
    };
  }

  /** Saca del borrador solo lo que viajó en el `PUT` y conserva lo escrito mientras se guardaba (KAN-152). */
  function commitSaved(snapshot: CatalogSentSnapshot, result: CatalogSavedIdentities) {
    setData((current) => reconcileSavedDraft(current, snapshot, result));
    setLastSaved((previous) => ({ round: (previous?.round ?? 0) + 1, sent: snapshot, result }));
    setServerErrors({});
    setFieldIssue(null);
    setFieldInUse(null);
    setInUseOverrides({});
    setPresentationError(undefined);
    setSortError(undefined);
    setNameError(undefined);
    setAttempted(false);
  }

  /** Vuelve a lo guardado: las opciones, el nombre, la descripción y los errores. */
  function reset() {
    setData(emptyDraftData);
    setFieldIssue(null);
    setFieldInUse(null);
    setInUseOverrides({});
    setPresentationError(undefined);
    setSortError(undefined);
    setServerErrors({});
    setNameError(undefined);
    setAttempted(false);
  }

  const itemInput = (row: CatalogRowView): FormCatalogItemInput =>
    itemInputOf(row, savedRow(row.itemId), edits[row.key]?.value !== undefined, valueType, format, t, edits[row.key]?.fields, writableFields);

  /** Un intento de guardar: desde acá se ven los errores de la pantalla. `false` si falta el nombre. */
  function attempt(): boolean {
    setAttempted(true);
    if (currentName.trim()) {
      setNameError(undefined);
      return true;
    }
    setNameError(t("forms:catalog.errors.nameRequired"));
    return false;
  }

  /**
   * Lo que frena el guardado sin preguntarle al servidor (117): un código repetido, un texto, un código o un detalle más largo
   * que su tope, o un valor que no se puede leer. Queda marcado en su campo y el modal se abre en la primera con problemas. El
   * texto repetido avisa sin frenar, y lo que rechazó el servidor no frena: se vuelve a mandar y él decide.
   */
  const blocked = (list: readonly (typeof rows)[number][]) => list.some((row) => (Object.keys(row.problems) as (keyof RowError)[])
    .some((field) => isScreenCheck(field) && row.problems[field] && !serverErrors[row.key]?.[field] && !invalidValues?.[row.key]?.[field]));

  /**
   * Respaldo local de los campos del borrador (`KAN-181`): si alguno quedó incompleto o con rango/largo inválido, no viaja, se dice
   * arriba de la tabla y en el campo queda lo que falta, como al tocar «Listo» (`checkCatalogFields`).
   */
  function checkFieldsDraft(): boolean {
    if (!fieldsDraft) return true;
    const { fields: nextFields, first } = checkCatalogFields(fieldsDraft.fields, {
      removedKeys: removedFieldKeysOf(savedFieldDetails, fieldsDraft.fields), catalogId: saved?.id ?? null, format, t,
    });
    if (!first) return true;
    setData((current) => current.fieldsDraft ? { ...current, fieldsDraft: { ...current.fieldsDraft, fields: nextFields } } : current);
    setFieldIssue({ ...first, invalid: null });
    return false;
  }

  /**
   * El `PUT` con solo lo que cambió (C3), siempre con el nombre, la versión e `isActive`, que el contrato exige: «Guardar
   * cambios» manda el estado de ahora; «Dar de baja» y «Reactivar», el nuevo, con lo pendiente. `null` si algo lo frena y queda
   * marcado en su campo.
   */
  function buildRequest(version: number | undefined, isActive: boolean, extra: Partial<UpdateFormCatalogRequest> = {}): UpdateFormCatalogRequest | null {
    const changed = rows.filter((row) => !row.pendingDelete && (row.isNew || edits[row.key]));
    const itemsBlocked = blocked(changed);
    if (itemsBlocked) setErrorRound((round) => round + 1);
    if (!checkFieldsDraft() || itemsBlocked) return null;
    sent.current = {
      items: changed.map((row) => row.key),
      deleteItems: [...deletes],
      fields: fields.fields.map((field) => field.localKey),
      savedFields: savedFields.fields.map((field) => ({ localKey: field.localKey, name: field.name })),
    };
    return {
      version,
      isActive,
      name: currentName,
      description: currentDescription.trim() === "" ? null : currentDescription,
      ...(changed.length ? { items: changed.map(itemInput) } : {}),
      ...(moves.length ? { moves: [...moves] } : {}),
      ...(sort ? { sort } : {}),
      ...(deletes.size ? { deleteItems: [...deletes] } : {}),
      ...fieldsRequest(),
      ...extra,
    };
  }

  /**
   * Los campos y «En WhatsApp», solo si cambiaron (E13): la lista entera de los campos, con los quitados con valores que se
   * confirmaron, y la presentación elegida. Va en el `PUT` y en el `POST` de uno nuevo.
   */
  function fieldsRequest(): Pick<UpdateFormCatalogRequest, "fields" | "confirmedFieldRemovals" | "presentation"> {
    return {
      ...(fieldsDraft ? { fields: fieldInputsOf(fieldsDraft, format, t) } : {}),
      ...(fieldsDraft?.confirmedRemovals.length ? { confirmedFieldRemovals: [...fieldsDraft.confirmedRemovals] } : {}),
      ...(presentationDraft ? { presentation } : {}),
    };
  }

  /** Las opciones de un catálogo nuevo, para el `POST` de «Crear catálogo»; `null` si algo las frena y queda marcado en su campo. */
  function createItems(): FormCatalogItemInput[] | null {
    setAttempted(true);
    const itemsBlocked = blocked(rows);
    if (itemsBlocked) setErrorRound((round) => round + 1);
    if (!checkFieldsDraft() || itemsBlocked) return null;
    sent.current = { items: rows.map((row) => row.key), deleteItems: [], fields: fields.fields.map((field) => field.localKey), savedFields: [] };
    return rows.map(itemInput);
  }

  // Cada etapa suma su motivo, con su texto en `enums.json` (FormCatalogItemUse); uno que todavía no tiene texto se ve como llega.
  const reasonLabel = (use: string) => i18n.exists(`enums:FormCatalogItemUse.${use}`) ? format.formatEnum("FormCatalogItemUse", use) : use;

  // Un uso con su oración entera («No se puede borrar: la usa otra opción. Podés darla de baja.», E13) va en lugar del texto
  // genérico, no pegado a él.
  const inUseSentence = (uses: readonly string[]) => uses.find((use) => i18n.exists(`forms:catalog.errors.itemInUseBy.${use}`));

  // Dónde va el `FieldInUse` de un campo que sigue (E16): en la parte que nombra el servidor o, sin ella, en lo que el borrador le
  // cambió al guardado: el papel, el tipo o la fuente.
  const inUsePart = (serverPart: string | undefined, localKey: string): keyof CatalogFieldErrors => {
    const named = serverPart ? serverFieldPart[serverPart] : undefined;
    if (named) return named;
    const draft = fields.fields.find((field) => field.localKey === localKey);
    const before = savedFields.fields.find((field) => field.localKey === localKey);
    if (!draft || !before) return "row";
    return draft.role !== before.role ? "role" : draft.type !== before.type ? "type" : draft.sourceCatalogId !== before.sourceCatalogId ? "catalog" : "row";
  };

  /** Un rechazo del servidor: cada error en su campo, con el índice de lo que se mandó. */
  function applyServerErrors(error: unknown) {
    const next: Record<string, RowError> = {};
    const fieldErrors: Record<string, CatalogFieldErrors> = {};
    let issue: CatalogFieldIssue | null = null;
    let rejectedInUse: CatalogFieldInUseRejection | null = null;
    const inUsePayload = catalogFieldInUse(error);
    const uses = error instanceof ApiError && Array.isArray(error.problem.uses) ? (error.problem.uses as unknown[]).filter((use): use is string => typeof use === "string") : [];
    let rejectedPresentation: string | undefined;
    let rejectedSort: string | undefined;
    for (const fieldError of catalogFieldErrors(error)) {
      if (fieldError.list === null && fieldError.field === "name") setNameError(fieldError.message);
      if (fieldError.field === "presentation") rejectedPresentation ??= fieldError.message;
      if (fieldError.field === "sort") rejectedSort ??= fieldError.message;
      if (fieldError.index === null) continue;
      // Un campo del modal «Campos de …» (E13): su error va en su parte, y el primero se dice arriba de la tabla.
      // Para `FieldRemovalNotConfirmed` y `FieldInUse`, `fields.{i}` indexa los campos activos del detalle leído, no los que viajan (KAN-290 y E14 F7).
      if (fieldError.list === "fields") {
        if (inUsePayload) {
          const savedField = sent.current.savedFields[fieldError.index];
          if (!savedField) continue;
          // E16: si el campo viajó, no se quitó: el servidor rechazó cambiarle el papel, el tipo o la fuente porque lo usa un
          // filtro, y el motivo va debajo de lo que cambió (FRM-Catalogo-16), con «Revisar» arriba de la tabla.
          if (sent.current.fields.includes(savedField.localKey)) {
            const part = inUsePart(fieldError.part, savedField.localKey);
            const usage = catalogFieldFilterUsage(error);
            const message = usage
              ? t("forms:catalog.fieldsDialog.inUseByFilter", { question: usage.questionLabel, form: usage.formName })
              : fieldError.message;
            fieldErrors[savedField.localKey] = { ...fieldErrors[savedField.localKey], [part]: message };
            issue ??= { localKey: savedField.localKey, fieldName: savedField.name, part, message, invalid: null };
            continue;
          }
          rejectedInUse ??= { localKey: savedField.localKey, name: savedField.name, forms: inUsePayload.forms };
          continue;
        }
        const removal = error instanceof ApiError && error.code === "Forms.Catalog.FieldRemovalNotConfirmed";
        const savedField = removal ? sent.current.savedFields[fieldError.index] : undefined;
        const localKey = removal ? savedField?.localKey : sent.current.fields[fieldError.index];
        if (!localKey) continue;
        const part = (fieldError.part ? serverFieldPart[fieldError.part] : undefined) ?? "row";
        fieldErrors[localKey] = { ...fieldErrors[localKey], [part]: fieldError.message };
        issue ??= {
          localKey,
          ...(savedField ? { fieldName: savedField.name } : {}),
          part,
          message: fieldError.message,
          invalid: catalogInvalidRows(error),
        };
        continue;
      }
      const key = fieldError.list === "items" ? sent.current.items[fieldError.index]
        : fieldError.list === "deleteItems" ? sent.current.deleteItems[fieldError.index] : undefined;
      if (!key) continue;
      // `ItemInUse`: «uses» dice qué la usa; se ve el primero (los motivos vienen en el orden de su enum).
      const sentence = fieldError.list === "deleteItems" ? inUseSentence(uses) : undefined;
      const message = sentence ? t(`forms:catalog.errors.itemInUseBy.${sentence}`)
        : fieldError.list === "deleteItems" && uses.length ? `${fieldError.message} ${reasonLabel(uses[0])}` : fieldError.message;
      const target = fieldError.field === "fieldValue" && fieldError.fieldId ? fieldErrorKey(fieldError.fieldId)
        : fieldError.field in itemFields ? fieldError.field : "row";
      next[key] = { ...next[key], [target]: message };
    }
    setServerErrors(next);
    setFieldIssue(issue);
    setFieldInUse(rejectedInUse);
    if (rejectedInUse) {
      setInUseOverrides((prev) => ({ ...prev, [rejectedInUse.localKey]: rejectedInUse.forms }));
    }
    setPresentationError(rejectedPresentation);
    setSortError(rejectedSort);
    setData((current) => {
      if (rejectedInUse && current.fieldsDraft) {
        const baseField = savedFields.fields.find((field) => field.localKey === rejectedInUse.localKey);
        const restoredField = baseField ? { ...baseField, inUse: true, usedIn: rejectedInUse.forms } : undefined;
        const alreadyPresent = current.fieldsDraft.fields.some((field) => field.localKey === rejectedInUse.localKey);
        let nextFields: CatalogFieldDraft[] = current.fieldsDraft.fields.map((field) => ({ ...field, errors: fieldErrors[field.localKey] }));
        if (restoredField && !alreadyPresent) {
          const savedIndex = savedFields.fields.findIndex((field) => field.localKey === rejectedInUse.localKey);
          const insertAt = Math.min(Math.max(0, savedIndex), nextFields.length);
          nextFields = [...nextFields.slice(0, insertAt), restoredField, ...nextFields.slice(insertAt)];
        }
        const nextDraft: CatalogFieldsDraft = {
          fields: nextFields,
          confirmedRemovals: current.fieldsDraft.confirmedRemovals.filter((id) => id !== rejectedInUse.localKey),
        };
        return {
          ...current,
          fieldsDraft: sameFieldsDraft(nextDraft, savedFields) ? null : nextDraft,
        };
      }
      return {
        ...current,
        fieldsDraft: current.fieldsDraft && { ...current.fieldsDraft, fields: current.fieldsDraft.fields.map((field) => ({ ...field, errors: fieldErrors[field.localKey] })) },
      };
    });
    if (Object.keys(next).length) setErrorRound((round) => round + 1);
  }

  return {
    rows: rows as readonly CatalogRowView[],
    savedRow,
    name: currentName,
    setName: (value: string) => { setData((current) => ({ ...current, name: value })); setNameError(undefined); },
    description: currentDescription,
    setDescription: (value: string) => { setData((current) => ({ ...current, description: value })); },
    nameError,
    setNameError,
    isDirty,
    itemsDirty,
    total,
    full: total >= catalogLimits.items,
    edits,
    deletes,
    moves,
    sort,
    sortError,
    setSort: (value: FormCatalogItemSortInput | null) => { setData((current) => ({ ...current, sort: value })); setSortError(undefined); },
    cancelSort: () => { setData((current) => ({ ...current, sort: null })); setSortError(undefined); },
    fields,
    fieldsDirty,
    setFields,
    fieldIssue,
    fieldInUse,
    clearFieldInUse: () => setFieldInUse(null),
    savedFieldsSync: lastSaved
      ? ({ round: lastSaved.round, sent: lastSaved.sent.fieldsDraft, identities: lastSaved.result.fieldIdentityMap ?? [] } satisfies CatalogFieldsSync)
      : null,
    presentation,
    presentationFields,
    presentationDirty,
    setPresentation,
    presentationError,
    fieldsRequest,
    /** Las claves de los campos quitados (ya inactivos o quitados en el borrador, `KAN-174`): una nueva que choca suma un número. */
    removedFieldKeys: removedFieldKeysOf(savedFieldDetails, fields.fields),
    selected,
    toggleSelected,
    selectPage,
    clearSelection: () => { setData((current) => ({ ...current, selected: new Set() })); },
    edit, add, remove, restore, move, discardMoves, setActive, propose,
    changedFields: (key: string): (keyof ItemDraft)[] => changedFieldsOf(state, key),
    generateMissingCodes, generateCode,
    takeSnapshot, restoreSnapshot, errorRound,
    /** Lo que rechazó el servidor de una opción que no está en la tabla: va en la franja, no debajo de la fila. */
    hiddenRowErrors,
    /** Si ya se intentó guardar: desde ahí van en rojo los errores de la pantalla, también los de una opción nueva. */
    attempted,
    attempt, buildRequest, captureSent, commitSaved, createItems, applyServerErrors, itemInput, reset, clearItems,
    positionOf: (row: FormCatalogItemRow) => positionOf(state, row),
  };
}

export type CatalogDraft = ReturnType<typeof useCatalogDraft>;
