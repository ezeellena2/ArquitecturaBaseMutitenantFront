import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";
import { validationConstraints } from "@/shared/api/generated/validation";
import { defaultPageSize, isPageSize, type PageSize } from "@/shared/api/pageSizes";
import type { MeResponse } from "@/shared/api/types";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type {
  FormRecordColumnResponse,
  FormRecordConditionInput,
  FormRecordFiltersRequest,
  FormRecordReceivedFilterInput,
  FormRecordRespondentFilterInput,
  FormRespondentKind,
  SearchFormRecordsRequest,
} from "../api/types";
import { formRecordsPath } from "../registration";

/** Orden por omisión de la planilla («Recibida, más reciente primero», decisión 264). */
export const defaultRecordSort = "-submittedAtUtc";

const maxSearchLength = validationConstraints.FormRecordFiltersHttpRequest.search.maxLength;
const maxVersionsCount = validationConstraints.FormRecordFiltersHttpRequest.versions.maxItems;
const maxConditionsCount = validationConstraints.FormRecordFiltersHttpRequest.conditions.maxItems;

const fixedSortableFields = new Set(["number", "submittedAtUtc", "respondentKind", "channel"]);

export interface FormRecordMemoryEntry {
  readonly page: number;
  readonly pageSize: PageSize;
  readonly search: string;
  readonly companies: readonly string[];
  readonly respondents: readonly FormRecordRespondentFilterInput[];
  readonly received: FormRecordReceivedFilterInput | null;
  readonly conditions: readonly FormRecordConditionInput[];
  readonly knownItems: Readonly<Record<string, string>>;
  readonly lastPublicSearch: string;
}

const emptyEntry: FormRecordMemoryEntry = {
  page: 1,
  pageSize: defaultPageSize,
  search: "",
  companies: [],
  respondents: [],
  received: null,
  conditions: [],
  knownItems: {},
  lastPublicSearch: "",
};

let activeScope: string | null = null;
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

/** Ámbito de aislamiento en memoria: cuenta + organización activa (CAZADORES aislamiento). */
export function recordScopeKey(me: Pick<MeResponse, "id" | "activeTenantId"> | null | undefined): string {
  if (!me) return "anonymous";
  return `${me.id}:${me.activeTenantId ?? ""}`;
}

/** Limpia el estado privado en memoria de un formulario (por ejemplo ante un 403). */
export function clearFormRecordState(scopeKey: string, formId: string): void {
  if (store.delete(entryKey(scopeKey, formId))) {
    notify();
  }
}

/** Limpia todo el almacén en memoria (cambio de sesión/organización o pruebas). */
export function clearAllFormRecordStates(): void {
  activeScope = null;
  store.clear();
  notify();
}

/** Ruta de regreso a «Respuestas» conservando orden, versiones y columnas públicas vistas por última vez. */
export function formRecordsReturnPath(scopeKey: string, formId: string): string {
  const base = formRecordsPath(formId);
  const entry = readEntry(scopeKey, formId);
  return entry.lastPublicSearch ? `${base}${entry.lastPublicSearch}` : base;
}

/** Arma el enlace de vista rápida (`?respuesta=<recordId>`) conservando solo los parámetros públicos permitidos. */
export function quickViewHref(formId: string, recordId: string, currentSearch: string): string {
  const current = new URLSearchParams(currentSearch);
  const next = new URLSearchParams();
  for (const key of ["sort", "versions", "columns"] as const) {
    const value = current.get(key);
    if (value) next.set(key, value);
  }
  next.set("respuesta", recordId);
  return `${formRecordsPath(formId)}?${next.toString()}`;
}

function parseVersionsParam(raw: string | null): number[] {
  if (!raw) return [];
  const seen = new Set<number>();
  for (const token of raw.split(",")) {
    const trimmed = token.trim();
    if (!/^\d+$/.test(trimmed)) continue;
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && parsed >= 1) {
      seen.add(parsed);
      if (seen.size >= maxVersionsCount) break;
    }
  }
  return [...seen];
}

function parseColumnsParam(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const token of raw.split(",")) {
    const trimmed = token.trim();
    if (trimmed) seen.add(trimmed);
  }
  return [...seen];
}

/** Traduce la clave de orden de la interfaz/URL al contrato del backend (`sort`, `sortFieldId`, `sortCatalogFieldId`). */
export function toApiRecordSort(
  uiSort: string | undefined,
  columns: readonly FormRecordColumnResponse[],
): Pick<SearchFormRecordsRequest, "sort" | "sortFieldId" | "sortCatalogFieldId"> {
  if (!uiSort) return { sort: defaultRecordSort };
  const descending = uiSort.startsWith("-");
  const fieldKey = descending ? uiSort.slice(1) : uiSort;
  const prefix = descending ? "-" : "";

  if (fixedSortableFields.has(fieldKey)) {
    return { sort: `${prefix}${fieldKey}` };
  }

  const matched = columns.find((column) => column.key === fieldKey && column.sortable);
  if (!matched) {
    return { sort: defaultRecordSort };
  }

  if (matched.catalogField) {
    return {
      sort: `${prefix}catalogField`,
      sortFieldId: matched.fieldId,
      sortCatalogFieldId: matched.catalogField.id,
    };
  }

  return {
    sort: `${prefix}field`,
    sortFieldId: matched.fieldId,
  };
}

/** Codifica una persona en clave estable para `Picker` y `knownItems`. */
export function encodeRespondentOption(respondent: FormRecordRespondentFilterInput): string {
  return `${respondent.kind ?? "Member"}:${respondent.id ?? ""}`;
}

/** Lee el valor de una opción de la faceta `respondent` (`Member:<id>` o `Contact:<id>`). */
export function decodeRespondentOption(raw: string): { kind: FormRespondentKind; id: string } | null {
  const match = /^(member|contact):(.+)$/i.exec(raw.trim());
  if (!match || !match[1] || !match[2]) return null;
  const kind: FormRespondentKind = match[1].toLowerCase() === "contact" ? "Contact" : "Member";
  return { kind, id: match[2] };
}

/** Arma el objeto `filters` que viaja únicamente en el cuerpo JSON de los POST. */
export function buildFormRecordFilters(input: {
  readonly debouncedSearch: string;
  readonly companies: readonly string[];
  readonly respondents: readonly FormRecordRespondentFilterInput[];
  readonly versions: readonly number[];
  readonly received: FormRecordReceivedFilterInput | null;
  readonly conditions: readonly FormRecordConditionInput[];
}): FormRecordFiltersRequest | undefined {
  const trimmedSearch = input.debouncedSearch.trim().slice(0, maxSearchLength);
  const validConditions = input.conditions
    .filter((cond) => Boolean(cond.fieldId && cond.operator && cond.values && cond.values.length > 0))
    .slice(0, maxConditionsCount);

  const filters: FormRecordFiltersRequest = {
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(input.companies.length > 0 ? { companies: [...input.companies] } : {}),
    ...(input.respondents.length > 0 ? { respondents: [...input.respondents] } : {}),
    ...(input.versions.length > 0 ? { versions: [...input.versions] } : {}),
    ...(input.received ? { received: input.received } : {}),
    ...(validConditions.length > 0 ? { conditions: validConditions } : {}),
  };

  return Object.keys(filters).length > 0 ? filters : undefined;
}

function buildPublicSearch(params: URLSearchParams): string {
  const clean = new URLSearchParams();
  for (const key of ["sort", "versions", "columns"] as const) {
    const val = params.get(key);
    if (val) clean.set(key, val);
  }
  const str = clean.toString();
  return str ? `?${str}` : "";
}

/**
 * Estado compartido por formulario entre «Respuestas» y «Tablero»:
 * - En la URL van únicamente `sort`, `versions`, `columns` (diferencias contra el defecto) y `respuesta`.
 * - En memoria del módulo (aislada por cuenta y organización activa) viven `page`, `pageSize`, `search`, `companies`,
 *   `respondents`, `received`, `conditions` y `knownItems`.
 */
export function useFormRecordViewState(scopeKey: string, formId: string) {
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
  const quickViewRecordId = params.get("respuesta") || null;

  const sort = rawSort || defaultRecordSort;
  const versions = useMemo(() => parseVersionsParam(rawVersions), [rawVersions]);
  const columnDiff = useMemo(() => parseColumnsParam(rawColumns), [rawColumns]);
  const debouncedSearch = useDebouncedValue(entry.search);

  const publicSearch = useMemo(() => buildPublicSearch(params), [params]);
  useEffect(() => {
    if (!formId) return;
    if (readEntry(scopeKey, formId).lastPublicSearch !== publicSearch) {
      writeEntry(scopeKey, formId, (prev) => ({ ...prev, lastPublicSearch: publicSearch }));
    }
  }, [scopeKey, formId, publicSearch]);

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
      const capped = next.slice(0, maxSearchLength);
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
        const valid = nextForField.filter((item) => Boolean(item.operator && item.values && item.values.length > 0));
        return {
          ...prev,
          conditions: [...others, ...valid].slice(0, maxConditionsCount),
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

  const clearAllFilters = useCallback(() => {
    writeEntry(scopeKey, formId, (prev) => ({
      ...prev,
      page: 1,
      search: "",
      companies: [],
      respondents: [],
      received: null,
      conditions: [],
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
        versions,
        received: entry.received,
        conditions: entry.conditions,
      }),
    [debouncedSearch, entry.companies, entry.respondents, versions, entry.received, entry.conditions],
  );

  const hasActiveNonSearchFilters =
    entry.companies.length > 0
    || entry.respondents.length > 0
    || entry.received !== null
    || entry.conditions.length > 0
    || versions.length > 0;

  const hasAnyActiveFilter = entry.search.trim().length > 0 || hasActiveNonSearchFilters;

  return {
    page: entry.page,
    pageSize: entry.pageSize,
    search: entry.search,
    debouncedSearch,
    companies: entry.companies,
    respondents: entry.respondents,
    received: entry.received,
    conditions: entry.conditions,
    knownItems: entry.knownItems,
    sort,
    versions,
    columnDiff,
    quickViewRecordId,
    publicSearch,
    apiFilters,
    hasActiveNonSearchFilters,
    hasAnyActiveFilter,
    setPage,
    setPageSize,
    setSearch,
    clearSearch,
    rememberKnownItems,
    setCompanies,
    setRespondents,
    setReceived,
    setCondition,
    setFieldConditions,
    setSort,
    setVersions,
    setColumnDiff,
    setQuickViewRecordId,
    clearAllFilters,
  };
}
