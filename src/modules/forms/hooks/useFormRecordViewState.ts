import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";
import { sessionSignal } from "@/auth/sessionScope";
import { defaultPageSize, isPageSize, type PageSize } from "@/shared/api/pageSizes";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type {
  FormRecordConditionInput,
  FormRecordReceivedFilterInput,
  FormRecordRespondentFilterInput,
  FormRecordState,
} from "../api/types";
import {
  buildFormRecordFilters,
  type FormRecordChannel,
  buildPublicSearch,
  defaultRecordSort,
  isActiveRecordCondition,
  maxRecordConditions,
  maxRecordSearchLength,
  parseColumnsParam,
  parseVersionsParam,
} from "../lib/recordFilters";

export interface FormRecordMemoryEntry {
  readonly page: number;
  readonly pageSize: PageSize;
  readonly search: string;
  readonly companies: readonly string[];
  readonly respondents: readonly FormRecordRespondentFilterInput[];
  readonly channels: readonly FormRecordChannel[];
  readonly states: readonly FormRecordState[];
  readonly received: FormRecordReceivedFilterInput | null;
  readonly conditions: readonly FormRecordConditionInput[];
  readonly knownItems: Readonly<Record<string, string>>;
  readonly resetSeq: number;
  /** La fila que «Volver» enfoca al regresar de la pantalla completa: la de la respuesta que se estaba leyendo. */
  readonly focusedRecordId: string | null;
}

const emptyEntry: FormRecordMemoryEntry = {
  page: 1,
  pageSize: defaultPageSize,
  search: "",
  companies: [],
  respondents: [],
  channels: [],
  states: [],
  received: null,
  conditions: [],
  knownItems: {},
  resetSeq: 0,
  focusedRecordId: null,
};

let activeScope: string | null = null;
let storeSession: AbortSignal | undefined;
const store = new Map<string, FormRecordMemoryEntry>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function entryKey(scopeKey: string, formId: string): string {
  return `${scopeKey}::${formId}`;
}

function ensureActiveScope(scopeKey: string): void {
  // Al salir de la lista quedan filtros para «Volver». Si cambia la sesión, se retiran aunque en la otra nunca se abra esta vista.
  const session = sessionSignal();
  if (storeSession !== session) {
    storeSession?.removeEventListener("abort", clearAllFormRecordStates);
    storeSession = session;
    session.addEventListener("abort", clearAllFormRecordStates, { once: true });
  }
  if (activeScope !== null && activeScope !== scopeKey) {
    store.clear();
  }
  activeScope = scopeKey;
}

function readEntry(scopeKey: string, formId: string): FormRecordMemoryEntry {
  if (activeScope !== null && activeScope !== scopeKey) return emptyEntry;
  return store.get(entryKey(scopeKey, formId)) ?? emptyEntry;
}

function writeEntry(
  scopeKey: string,
  formId: string,
  updater: (previous: FormRecordMemoryEntry) => FormRecordMemoryEntry,
): void {
  ensureActiveScope(scopeKey);
  const key = entryKey(scopeKey, formId);
  const previous = store.get(key) ?? emptyEntry;
  store.set(key, updater(previous));
  notify();
}

/** Limpia el estado privado en memoria de un formulario (por ejemplo ante un 403). */
export function clearFormRecordState(scopeKey: string, formId: string): void {
  if (store.delete(entryKey(scopeKey, formId))) {
    notify();
  }
}

/** Limpia todo el almacén en memoria (cambio de sesión/organización o pruebas). */
export function clearAllFormRecordStates(): void {
  storeSession?.removeEventListener("abort", clearAllFormRecordStates);
  storeSession = undefined;
  activeScope = null;
  store.clear();
  notify();
}

/**
 * Lo que «Volver» recupera de la pantalla completa (E15): la página de la respuesta que se está leyendo, que sale de su
 * posición con los filtros y el orden de la planilla, y su fila, para enfocarla. Si con ↑ ↓ se pasó a otra página, vuelve a
 * esa. Sin cambios no avisa, así no relee la pantalla que lo escribe.
 */
export function rememberRecordReturn(scopeKey: string, formId: string, recordId: string, position: number): void {
  if (!Number.isSafeInteger(position) || position < 1) return;
  const current = readEntry(scopeKey, formId);
  const page = Math.ceil(position / current.pageSize);
  if (current.page === page && current.focusedRecordId === recordId) return;
  writeEntry(scopeKey, formId, (prev) => ({ ...prev, page: Math.ceil(position / prev.pageSize), focusedRecordId: recordId }));
}

/**
 * Estado compartido por formulario entre «Respuestas» y «Tablero»:
 * - En la URL van únicamente `sort`, `versions`, `columns` (diferencias contra el defecto) y `respuesta`.
 * - En memoria del módulo (aislada por cuenta y organización activa) viven `page`, `pageSize`, `search`, `companies`,
 *   `respondents`, `received`, `conditions` y `knownItems`.
 */
export function useFormRecordViewState(scopeKey: string, formId: string, unresolvedOnly = false) {
  const [params] = useSearchParams();
  const updateUrl = useQueryUpdate();

  useEffect(() => {
    if (activeScope !== null && activeScope !== scopeKey) {
      store.clear();
      activeScope = scopeKey;
      notify();
    } else {
      activeScope = scopeKey;
    }
  }, [scopeKey]);

  const entry = useSyncExternalStore(
    subscribe,
    () => readEntry(scopeKey, formId),
    () => emptyEntry,
  );

  const rawSort = params.get("sort");
  const rawVersions = params.get("versions");
  const rawColumns = params.get("columns");
  const quickViewRecordId = params.get("vista") === "por-aprobar" ? null : params.get("respuesta") || null;

  const sort = rawSort || defaultRecordSort;
  const versions = useMemo(() => parseVersionsParam(rawVersions), [rawVersions]);
  const columnDiff = useMemo(() => parseColumnsParam(rawColumns), [rawColumns]);
  const debouncedSearch = useDebouncedValue(entry.search);

  const publicSearch = useMemo(() => buildPublicSearch(params), [params]);

  const setPage = useCallback(
    (next: number) => {
      const safePage = Number.isSafeInteger(next) && next >= 1 ? next : 1;
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, page: safePage }));
    },
    [scopeKey, formId],
  );

  const setPageSize = useCallback(
    (next: number) => {
      const safeSize: PageSize = isPageSize(next) ? next : defaultPageSize;
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, pageSize: safeSize, page: 1 }));
    },
    [scopeKey, formId],
  );

  const setSearch = useCallback(
    (next: string) => {
      const capped = next.slice(0, maxRecordSearchLength);
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, search: capped, page: 1 }));
    },
    [scopeKey, formId],
  );

  const clearSearch = useCallback(() => {
    writeEntry(scopeKey, formId, (prev) => ({ ...prev, search: "", page: 1 }));
  }, [scopeKey, formId]);

  const rememberKnownItems = useCallback(
    (labels: Readonly<Record<string, string>>) => {
      if (Object.keys(labels).length === 0) return;
      writeEntry(scopeKey, formId, (prev) => ({
        ...prev,
        knownItems: { ...prev.knownItems, ...labels },
      }));
    },
    [scopeKey, formId],
  );

  const setCompanies = useCallback(
    (next: readonly string[], labels?: Readonly<Record<string, string>>) => {
      writeEntry(scopeKey, formId, (prev) => ({
        ...prev,
        companies: [...next],
        page: 1,
        knownItems: labels ? { ...prev.knownItems, ...labels } : prev.knownItems,
      }));
    },
    [scopeKey, formId],
  );

  const setRespondents = useCallback(
    (next: readonly FormRecordRespondentFilterInput[], labels?: Readonly<Record<string, string>>) => {
      writeEntry(scopeKey, formId, (prev) => ({
        ...prev,
        respondents: [...next],
        page: 1,
        knownItems: labels ? { ...prev.knownItems, ...labels } : prev.knownItems,
      }));
    },
    [scopeKey, formId],
  );

  const setChannels = useCallback((next: readonly FormRecordChannel[]) => {
    writeEntry(scopeKey, formId, (prev) => ({ ...prev, channels: [...next], page: 1 }));
  }, [scopeKey, formId]);

  const setStates = useCallback((next: readonly FormRecordState[]) => {
    writeEntry(scopeKey, formId, (prev) => ({ ...prev, states: [...next], page: 1 }));
  }, [scopeKey, formId]);

  const setReceived = useCallback(
    (next: FormRecordReceivedFilterInput | null) => {
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, received: next, page: 1 }));
    },
    [scopeKey, formId],
  );

  const setFieldConditions = useCallback(
    (
      fieldId: string,
      nextForField: readonly FormRecordConditionInput[],
      labels?: Readonly<Record<string, string>>,
    ) => {
      writeEntry(scopeKey, formId, (prev) => {
        const others = prev.conditions.filter((item) => item.fieldId !== fieldId);
        const valid = nextForField.filter(isActiveRecordCondition);
        return {
          ...prev,
          conditions: [...others, ...valid].slice(0, maxRecordConditions),
          page: 1,
          knownItems: labels ? { ...prev.knownItems, ...labels } : prev.knownItems,
        };
      });
    },
    [scopeKey, formId],
  );

  const setCondition = useCallback(
    (condition: FormRecordConditionInput, labels?: Readonly<Record<string, string>>) => {
      if (!condition.fieldId) return;
      setFieldConditions(condition.fieldId, [condition], labels);
    },
    [setFieldConditions],
  );

  const setSort = useCallback(
    (next: string) => {
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, page: 1 }));
      updateUrl({ sort: next === defaultRecordSort ? undefined : next });
    },
    [scopeKey, formId, updateUrl],
  );

  const setVersions = useCallback(
    (next: readonly number[]) => {
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, page: 1 }));
      updateUrl({ versions: next.length > 0 ? next.join(",") : undefined });
    },
    [scopeKey, formId, updateUrl],
  );

  const setColumnDiff = useCallback(
    (next: readonly string[]) => {
      updateUrl({ columns: next.length > 0 ? next.join(",") : undefined });
    },
    [updateUrl],
  );

  const setQuickViewRecordId = useCallback(
    (recordId: string | null) => {
      updateUrl({ respuesta: recordId ?? undefined });
    },
    [updateUrl],
  );

  const bumpReset = useCallback(() => {
    writeEntry(scopeKey, formId, (prev) => ({ ...prev, resetSeq: prev.resetSeq + 1 }));
  }, [scopeKey, formId]);

  const clearFocusedRecord = useCallback(() => {
    if (readEntry(scopeKey, formId).focusedRecordId === null) return;
    writeEntry(scopeKey, formId, (prev) => ({ ...prev, focusedRecordId: null }));
  }, [scopeKey, formId]);

  const clearAllFilters = useCallback(() => {
    writeEntry(scopeKey, formId, (prev) => ({
      ...prev,
      page: 1,
      search: "",
      companies: [],
      respondents: [],
      channels: [],
      states: [],
      received: null,
      conditions: [],
      resetSeq: prev.resetSeq + 1,
    }));
    if (rawVersions) {
      updateUrl({ versions: undefined });
    }
  }, [scopeKey, formId, rawVersions, updateUrl]);

  const apiFilters = useMemo(
    () =>
      buildFormRecordFilters({
        debouncedSearch,
        companies: entry.companies,
        respondents: entry.respondents,
        channels: entry.channels,
        states: entry.states,
        unresolvedOnly,
        versions,
        received: entry.received,
        conditions: entry.conditions,
      }),
    [debouncedSearch, entry.companies, entry.respondents, entry.channels, entry.states, unresolvedOnly, versions, entry.received, entry.conditions],
  );

  const hasActiveNonSearchUserFilters =
    entry.companies.length > 0
    || entry.respondents.length > 0
    || entry.channels.length > 0
    || entry.states.length > 0
    || entry.received !== null
    || entry.conditions.length > 0
    || versions.length > 0;

  const hasActiveUserFilters = entry.search.trim().length > 0 || hasActiveNonSearchUserFilters;
  const hasActiveNonSearchFilters = hasActiveNonSearchUserFilters || unresolvedOnly;
  const hasAnyActiveFilter = hasActiveUserFilters || unresolvedOnly;

  return {
    scopeKey,
    page: entry.page,
    pageSize: entry.pageSize,
    search: entry.search,
    debouncedSearch,
    companies: entry.companies,
    respondents: entry.respondents,
    channels: entry.channels,
    states: entry.states,
    unresolvedOnly,
    received: entry.received,
    conditions: entry.conditions,
    knownItems: entry.knownItems,
    resetSeq: entry.resetSeq,
    focusedRecordId: entry.focusedRecordId,
    sort,
    versions,
    columnDiff,
    quickViewRecordId,
    publicSearch,
    apiFilters,
    hasActiveNonSearchFilters,
    hasActiveUserFilters,
    hasAnyActiveFilter,
    setPage,
    setPageSize,
    setSearch,
    clearSearch,
    rememberKnownItems,
    setCompanies,
    setRespondents,
    setChannels,
    setStates,
    setReceived,
    setCondition,
    setFieldConditions,
    setSort,
    setVersions,
    setColumnDiff,
    setQuickViewRecordId,
    bumpReset,
    clearAllFilters,
    clearFocusedRecord,
  };
}

export type FormRecordViewState = ReturnType<typeof useFormRecordViewState>;
