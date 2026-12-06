import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { toastWarning } from "@/shared/ui/sonner";
import type { FormCatalogFieldType } from "../api/types";
import { applySavedFieldIdentities } from "../lib/catalogDraft";
import {
  catalogFieldLimits, checkCatalogFields, freeKey, keyFromName, newFieldDraft, rangeValueType, typedKey,
  type CatalogFieldDraft, type CatalogFieldErrors, type CatalogFieldsDraft,
} from "../lib/catalogFields";
import type { CatalogFieldsSync } from "./useCatalogDraft";

/** Lo que se le cambia a un campo en el modal. */
export type FieldPatch = Partial<Omit<CatalogFieldDraft, "localKey" | "id" | "valuesCount" | "errors">>;

/** Lo que borra de los errores del servidor o locales cambiar cada dato: el campo vuelve a validarse en vivo o al guardar. */
const clearedBy: Partial<Record<keyof FieldPatch, (keyof CatalogFieldErrors)[]>> = {
  name: ["name", "key", "row"], key: ["key"], type: ["type", "length", "range", "catalog", "row"],
  sourceCatalogId: ["catalog", "row"], maxLength: ["length", "row"], min: ["range", "row"], max: ["range", "row"], required: ["required"],
  role: ["role", "row"],
};

/** El nombre de un campo como se lee en el modal: el escrito o «Sin nombre». */
export function useFieldName() {
  const { t } = useTranslation("forms");
  return (field: CatalogFieldDraft) => field.name.trim() || t("forms:catalog.fieldsDialog.noName");
}

/** Cómo se edita un campo en el modal: cada dato, el nombre (que lleva a la clave), la clave y el tipo. */
export interface CatalogFieldEditing {
  edit: (field: CatalogFieldDraft, patch: FieldPatch) => void;
  editName: (field: CatalogFieldDraft, next: string) => void;
  editKey: (field: CatalogFieldDraft, input: string) => void;
  editType: (field: CatalogFieldDraft, type: FormCatalogFieldType) => void;
}

/**
 * El estado del modal «Campos de …» (125): una copia de los campos que «Listo» deja en el catálogo, el campo elegido, la vista del
 * teléfono (la lista o el campo) y la pregunta de quitar uno guardado, con la confirmación de sus valores.
 */
export function useCatalogFieldsDialog({ catalogId, value, removedKeys, savedSync, readOnly, initialKey, onDone, onClose }: {
  catalogId: string | null;
  value: CatalogFieldsDraft;
  removedKeys: readonly string[];
  savedSync?: CatalogFieldsSync | null;
  readOnly: boolean;
  initialKey?: string | null;
  onDone: (next: CatalogFieldsDraft) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  // Sin campos, abre en uno nuevo («Agregar campos · 0»).
  const [draft, setDraft] = useState<CatalogFieldsDraft>(() => value.fields.length || readOnly ? value : { ...value, fields: [newFieldDraft()] });
  const [selectedKey, setSelectedKey] = useState<string | null>(() => initialKey ?? draft.fields[0]?.localKey ?? null);
  const [phoneView, setPhoneView] = useState<"list" | "field">(initialKey || (!value.fields.length && !readOnly) ? "field" : "list");
  const [removing, setRemoving] = useState<CatalogFieldDraft | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [seenSyncRound, setSeenSyncRound] = useState(savedSync?.round ?? 0);
  const [seenValue, setSeenValue] = useState(value);

  // KAN-304: si entra un guardado mientras el modal está abierto, reconcilia los campos recién guardados con su `id` real.
  if (savedSync && savedSync.round !== seenSyncRound) {
    setSeenSyncRound(savedSync.round);
    setSeenValue(value);
    const byLocalId = new Map(savedSync.identities.map((entry) => [entry.localId, entry.fieldId]));
    const nextDraft = applySavedFieldIdentities(draft, savedSync.sent, savedSync.identities, value.fields);
    if (nextDraft !== draft) setDraft(nextDraft);
    const mappedSelected = selectedKey ? byLocalId.get(selectedKey) : undefined;
    if (mappedSelected) setSelectedKey(mappedSelected);
    if (removing && !removing.id) {
      const updated = nextDraft.fields.find((field) => field.id === byLocalId.get(removing.localKey));
      if (updated) setRemoving(updated);
    }
  } else if (!savedSync && value !== seenValue) {
    setSeenValue(value);
    const knownSavedIds = new Set(seenValue.fields.flatMap((field) => field.id ? [field.id] : []));
    const newlySavedByKey = new Map(value.fields
      .filter((field): field is CatalogFieldDraft & { id: string } => field.id !== null && !knownSavedIds.has(field.id))
      .map((field) => [field.key.trim().toLowerCase(), field]));
    const savedById = new Map(value.fields.flatMap((field) => field.id ? [[field.id, field] as const] : []));
    const remapped = new Map<string, string>();
    const nextFields = draft.fields.map((field) => {
      if (field.id) {
        const latest = savedById.get(field.id);
        return latest && latest.valuesCount !== field.valuesCount ? { ...field, valuesCount: latest.valuesCount } : field;
      }
      const match = newlySavedByKey.get(field.key.trim().toLowerCase());
      if (!match) return field;
      remapped.set(field.localKey, match.id);
      return { ...field, id: match.id, localKey: match.id, key: match.key, keyEdited: true, valuesCount: match.valuesCount };
    });
    const activeConfirmed = new Set(value.confirmedRemovals);
    const prunedConfirmed = draft.confirmedRemovals.filter((id) => activeConfirmed.has(id) || savedById.has(id));
    if (remapped.size || prunedConfirmed.length !== draft.confirmedRemovals.length || nextFields.some((field, i) => field !== draft.fields[i])) {
      setDraft({ fields: nextFields, confirmedRemovals: prunedConfirmed });
      const mappedSelected = selectedKey ? remapped.get(selectedKey) : undefined;
      if (mappedSelected) setSelectedKey(mappedSelected);
      if (removing && !removing.id) {
        const updated = nextFields.find((field) => field.id === remapped.get(removing.localKey));
        if (updated) setRemoving(updated);
      }
    }
  }
  // «Agregar campo» lleva el foco al nombre del nuevo, como al abrir.
  const [focusRequest, setFocusRequest] = useState(0);
  // «Listo» con un error lleva el foco al primer control inválido del campo elegido (`KAN-181`).
  const [invalidFocusRequest, setInvalidFocusRequest] = useState(0);

  const list = draft.fields;
  const selected = list.find((field) => field.localKey === selectedKey) ?? null;
  const full = list.length >= catalogFieldLimits.active;
  // Las claves quitadas, con las de los guardados que se acaban de quitar dentro de esta misma apertura del modal (`KAN-174`).
  const removedKeysWith = (fields: readonly CatalogFieldDraft[]) => [
    ...removedKeys,
    ...value.fields.filter((saved) => saved.id !== null && !fields.some((current) => current.id === saved.id)).map((saved) => saved.key.trim().toLowerCase()),
  ];
  const takenRemovedKeys = removedKeysWith(list);

  const setFields = (update: (fields: readonly CatalogFieldDraft[]) => readonly CatalogFieldDraft[]) =>
    setDraft((current) => ({ ...current, fields: update(current.fields) }));

  function select(key: string) {
    setSelectedKey(key);
    setPhoneView("field");
  }

  function edit(field: CatalogFieldDraft, patch: FieldPatch) {
    const cleared = Object.keys(patch).flatMap((part) => clearedBy[part as keyof FieldPatch] ?? []);
    const errors = field.errors ? Object.fromEntries(Object.entries(field.errors).filter(([part]) => !cleared.includes(part as keyof CatalogFieldErrors))) : undefined;
    setFields((fields) => fields.map((item) => item.localKey === field.localKey ? { ...item, ...patch, errors } : item));
  }

  /** El nombre lleva a la clave mientras nadie la escribió y el campo no está guardado (130). */
  function editName(field: CatalogFieldDraft, next: string) {
    const key = field.id === null && !field.keyEdited ? (next.trim() ? freeKey(keyFromName(next), takenRemovedKeys) : "") : field.key;
    edit(field, { name: next, key });
  }

  function editKey(field: CatalogFieldDraft, input: string) {
    const key = typedKey(input);
    edit(field, key ? { key, keyEdited: true } : { key: field.name.trim() ? freeKey(keyFromName(field.name), takenRemovedKeys) : "", keyEdited: false });
  }

  /** Otro tipo deja solo lo que le sirve: el largo, el texto; el rango, un número o una fecha; el catálogo, «De un catálogo». */
  function editType(field: CatalogFieldDraft, type: FormCatalogFieldType) {
    if (type === field.type) return;
    const sameRange = rangeValueType(type) !== null && (rangeValueType(type) === "Date") === (field.type === "Date") && rangeValueType(field.type) !== null;
    edit(field, {
      type, maxLength: type === "Text" ? field.maxLength : "", min: sameRange ? field.min : "", max: sameRange ? field.max : "",
      sourceCatalogId: type === "Catalog" ? field.sourceCatalogId : null, sourceCatalogName: type === "Catalog" ? field.sourceCatalogName : null,
    });
  }

  function addField() {
    const field = newFieldDraft();
    setFields((fields) => [...fields, field]);
    select(field.localKey);
    setFocusRequest((request) => request + 1);
  }

  function moveSelected(step: -1 | 1) {
    if (!selected) return;
    setFields((fields) => {
      const index = fields.indexOf(selected), other = index + step;
      if (index < 0 || other < 0 || other >= fields.length) return fields;
      const next = [...fields];
      [next[index], next[other]] = [next[other]!, next[index]!];
      return next;
    });
  }

  /**
   * Quitar uno guardado deja su clave tomada: la de un nuevo que sigue al nombre se vuelve a armar, como en el servidor («zona» pasa
   * a «zona_2»), también si se agregó antes de quitarlo (`KAN-174`). Una escrita a mano queda, con su aviso.
   */
  function withFreeKeys(fields: readonly CatalogFieldDraft[]): CatalogFieldDraft[] {
    const taken = removedKeysWith(fields);
    return fields.map((item) => {
      if (item.id !== null || item.keyEdited || !item.name.trim()) return item;
      const key = freeKey(keyFromName(item.name), taken);
      if (key === item.key) return item;
      const errors = item.errors ? Object.fromEntries(Object.entries(item.errors).filter(([part]) => part !== "key")) : undefined;
      return { ...item, key, errors };
    });
  }

  function dropField(field: CatalogFieldDraft, confirmedValues: boolean) {
    const index = list.indexOf(field);
    const rest = list.filter((item) => item.localKey !== field.localKey);
    setDraft((current) => {
      const fields = current.fields.filter((item) => item.localKey !== field.localKey);
      return {
        fields: field.id === null ? fields : withFreeKeys(fields),
        confirmedRemovals: confirmedValues && field.id ? [...current.confirmedRemovals, field.id] : current.confirmedRemovals,
      };
    });
    setSelectedKey(rest[Math.min(index, rest.length - 1)]?.localKey ?? null);
    setPhoneView("list");
  }

  /** Uno nuevo se quita sin preguntar; uno guardado pregunta, y con valores pide marcar la confirmación. */
  function removeSelected() {
    if (!selected) return;
    if (selected.id === null) { dropField(selected, false); return; }
    setConfirmed(false);
    setRemoving(selected);
  }

  function answer(remove: boolean) {
    if (remove && removing) dropField(removing, removing.valuesCount > 0);
    setRemoving(null);
  }

  /**
   * «Listo»: un campo nuevo en blanco no queda; si alguno tiene error local, no cierra y lo enfoca (`KAN-174` y `KAN-181`). En el
   * campo queda solo lo que falta: lo que depende de otro campo se vuelve a calcular al dibujarlo (`checkCatalogFields`).
   */
  function done() {
    const { fields, first } = checkCatalogFields(draft.fields, { removedKeys: takenRemovedKeys, catalogId, format, t });
    if (first) {
      setDraft((current) => ({ ...current, fields }));
      select(first.localKey);
      setInvalidFocusRequest((request) => request + 1);
      return;
    }
    onDone({ ...draft, fields });
    if (fields.some((field) => field.id === null)) toastWarning(t("forms:catalog.fieldsDialog.saveToLoadValues"));
    onClose();
  }

  const editing: CatalogFieldEditing = { edit, editName, editKey, editType };
  return {
    list, selected, full, phoneView, setPhoneView, removing, confirmed, setConfirmed,
    focusRequest, invalidFocusRequest, takenRemovedKeys, editing,
    select, addField, moveSelected, removeSelected, answer, done,
  };
}
