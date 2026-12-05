import type { TFunction } from "i18next";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";
import { validationConstraints } from "@/shared/api/generated/validation";
import { defaultPageSize, isPageSize, type PageSize } from "@/shared/api/pageSizes";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import type { MeResponse } from "@/shared/api/types";
import type { FormatState } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import type { FilterBarChip } from "@/shared/ui/FilterBar";
import { fetchFormRecordFacetOptions, formRecordsByFormQueryRoot } from "../api/records";
import type {
  FormQuestionType,
  FormRecordColumnResponse,
  FormRecordConditionInput,
  FormRecordFacetDimensionResponse,
  FormRecordFacetOptionResponse,
  FormRecordFiltersRequest,
  FormRecordReceivedFilterInput,
  FormRecordRespondentFilterInput,
  FormRespondentKind,
  SearchFormRecordsRequest,
} from "../api/types";
import { formRecordFullPath, formRecordsPath } from "../registration";
import { formatRespondentName } from "./values";

/** Orden por omisión de la planilla («Recibida, más reciente primero», decisión 264). */
export const defaultRecordSort = "-submittedAtUtc";

/** Valor centinela para «Todas» / «Todas las fechas» / «Todas las empresas» en `Picker` (no `""`, que `Picker` trata como vacío). */
export const ALL_FILTER_OPTION = "__all__";
export const FACET_OPTIONS_PAGE_SIZE = 20;

const maxSearchLength = validationConstraints.FormRecordFiltersHttpRequest.search.maxLength;
const maxFacetSearchLength = validationConstraints.FormRecordFacetOptionsHttpRequest.search.maxLength;
const maxVersionsCount = validationConstraints.FormRecordFiltersHttpRequest.versions.maxItems;
const maxConditionsCount = validationConstraints.FormRecordFiltersHttpRequest.conditions.maxItems;

const fixedSortableFields = new Set(["number", "submittedAtUtc", "respondentKind", "channel"]);
const filterableQuestionTypes = new Set<FormQuestionType>([
  "Choice",
  "MultiChoice",
  "YesNo",
  "Number",
  "Date",
  "ShortText",
  "LongText",
]);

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
  received: null,
  conditions: [],
  knownItems: {},
  lastPublicSearch: "",
  resetSeq: 0,
  focusedRecordId: null,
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

/** Arma el enlace a la pantalla completa conservando orden, versiones y columnas públicas (sin `respuesta`). */
export function recordFullHref(formId: string, recordId: string, currentSearch: string): string {
  const clean = buildPublicSearch(new URLSearchParams(currentSearch));
  return `${formRecordFullPath(formId, recordId)}${clean}`;
}

/** «Volver a las respuestas» desde la pantalla completa: la planilla con el orden, las versiones y las columnas de la dirección. */
export function recordsReturnHref(formId: string, currentSearch: string): string {
  return `${formRecordsPath(formId)}${buildPublicSearch(new URLSearchParams(currentSearch))}`;
}

/**
 * Lo que lleva la navegación (no la dirección) cuando la pantalla completa se abre desde la planilla: que viene de ella,
 * así usa sus filtros y su página en memoria, y el número de la fila, para que la banda lo diga mientras carga. Sin esta
 * marca, la entrada es directa (un enlace compartido o de otra pantalla) y arranca sin filtros privados.
 */
export interface RecordLinkState {
  readonly fromRecords: true;
  readonly number?: string;
}

export function recordLinkState(number?: string): RecordLinkState {
  return number ? { fromRecords: true, number } : { fromRecords: true };
}

export function readRecordLinkState(state: unknown): { readonly fromRecords: boolean; readonly number: string | undefined } {
  if (typeof state !== "object" || state === null || !("fromRecords" in state) || state.fromRecords !== true) {
    return { fromRecords: false, number: undefined };
  }
  const number = "number" in state && typeof state.number === "string" ? state.number : undefined;
  return { fromRecords: true, number };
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

/**
 * El nombre de una opción de «Cargó»: la etiqueta que trae o, si llega vacía (B6), lo que dice la planilla para quien
 * no tiene nombre: «Cliente» para un contacto y «Persona sin información» para una persona.
 */
export function respondentOptionLabel(value: string, label: string, t: TFunction): string {
  const decoded = decodeRespondentOption(value);
  return decoded ? formatRespondentName({ kind: decoded.kind, name: label }, t) : label;
}

/**
 * El nombre de una opción de «Empresa»: la etiqueta que trae o, si llega vacía, «Sin empresa» para las respuestas sin
 * empresa y «Empresa no disponible» para una empresa borrada, que el servicio ya no nombra.
 */
export function companyOptionLabel(value: string, label: string, t: TFunction): string {
  if (label) return label;
  return value === "none" ? t("forms:records.filters.noCompany") : t("forms:records.filters.unavailableCompany");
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
    resetSeq: entry.resetSeq,
    focusedRecordId: entry.focusedRecordId,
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
    bumpReset,
    clearAllFilters,
    clearFocusedRecord,
  };
}

export type FormRecordViewState = ReturnType<typeof useFormRecordViewState>;

export const knownCompanyKey = (value: string) => `company/${value}`;
export const knownRespondentKey = (encoded: string) => `respondent/${encoded}`;
export const knownFieldOptionKey = (fieldId: string, value: string) => `field/${fieldId}/${value}`;

/** Preguntas que se filtran en «Filtros», en el orden del formulario y sin subcolumnas selladas de catálogo. */
export function filterableQuestionColumns(
  columns: readonly FormRecordColumnResponse[],
): FormRecordColumnResponse[] {
  const seen = new Set<string>();
  const result: FormRecordColumnResponse[] = [];
  for (const col of columns) {
    if (col.catalogField != null) continue;
    if (!filterableQuestionTypes.has(col.type)) continue;
    if (seen.has(col.fieldId)) continue;
    seen.add(col.fieldId);
    result.push(col);
  }
  return result;
}

/** Compara dos decimales canónicos sin pasar por `Number` (preserva precisión de hasta 18 dígitos). */
export function compareCanonicalDecimals(left: string, right: string): number {
  const parse = (raw: string) => {
    const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(raw.trim());
    if (!match || !match[2]) return null;
    return {
      negative: match[1] === "-",
      integer: match[2],
      fraction: match[3] ?? "",
    };
  };
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return 0;
  const scale = Math.max(a.fraction.length, b.fraction.length);
  const bigA = BigInt(`${a.negative ? "-" : ""}${a.integer}${a.fraction.padEnd(scale, "0")}`);
  const bigB = BigInt(`${b.negative ? "-" : ""}${b.integer}${b.fraction.padEnd(scale, "0")}`);
  return bigA < bigB ? -1 : bigA > bigB ? 1 : 0;
}

export type RecordFilterDimension =
  | { readonly key: "received"; readonly kind: "received"; readonly label: string; readonly active: boolean }
  | {
      readonly key: string;
      readonly kind: "question";
      readonly column: FormRecordColumnResponse;
      readonly label: string;
      readonly active: boolean;
    }
  | { readonly key: "respondent"; readonly kind: "respondent"; readonly label: string; readonly active: boolean }
  | { readonly key: "version"; readonly kind: "version"; readonly label: string; readonly active: boolean };

/** Dimensiones de «Filtros» en el orden exacto de FRM-Respuestas-Filtros: Recibida, preguntas, Cargó, Versión. */
export function buildRecordFilterDimensions(
  columns: readonly FormRecordColumnResponse[],
  view: Pick<FormRecordViewState, "received" | "conditions" | "respondents" | "versions">,
  t: TFunction,
): RecordFilterDimension[] {
  const questions = filterableQuestionColumns(columns);
  return [
    {
      key: "received",
      kind: "received",
      label: t("forms:records.columns.submittedAtUtc"),
      active: Boolean(view.received?.preset || view.received?.fromUtc || view.received?.toUtc),
    },
    ...questions.map((column): RecordFilterDimension => ({
      key: `field:${column.fieldId}`,
      kind: "question",
      column,
      label: column.label,
      active: view.conditions.some(
        (cond) => cond.fieldId === column.fieldId && (cond.values?.length ?? 0) > 0,
      ),
    })),
    {
      key: "respondent",
      kind: "respondent",
      label: t("forms:records.columns.respondent"),
      active: view.respondents.length > 0,
    },
    {
      key: "version",
      kind: "version",
      label: t("forms:records.filters.versionTitle"),
      active: view.versions.length > 0,
    },
  ];
}

/** Recurso paginado de opciones de una faceta en el servidor (`POST .../records/facet-options`, páginas de 20). */
export function facetResourceOptions(
  formId: string,
  dimension: string,
  apiFilters: FormRecordFiltersRequest | undefined,
): ResourceOptions<FormRecordFacetOptionResponse> {
  const lookupKeyRoot = [...formRecordsByFormQueryRoot(formId), "facet-options", dimension];
  return {
    queryKeyRoot: [...lookupKeyRoot, apiFilters ?? null],
    lookupKeyRoot,
    pageSize: FACET_OPTIONS_PAGE_SIZE,
    id: (item) => item.value,
    queryFn: (query, signal) =>
      fetchFormRecordFacetOptions(
        formId,
        {
          dimension,
          ...(apiFilters ? { filters: apiFilters } : {}),
          ...(query.search ? { search: query.search.slice(0, maxFacetSearchLength) } : {}),
          page: query.page,
          pageSize: FACET_OPTIONS_PAGE_SIZE,
        },
        signal,
      ),
  };
}

/** Chips de los filtros aplicados dentro de «Filtros» (con `knownItems` para lo elegido fuera de la página). */
export function buildRecordFilterChips(input: {
  readonly columns: readonly FormRecordColumnResponse[];
  readonly view: FormRecordViewState;
  readonly facetsMap: ReadonlyMap<string, FormRecordFacetDimensionResponse>;
  readonly format: FormatState;
  readonly t: TFunction;
}): FilterBarChip[] {
  const { columns, view, facetsMap, format, t } = input;
  const chips: FilterBarChip[] = [];

  if (view.received?.preset) {
    const label =
      view.received.preset === "Today"
        ? t("forms:records.filters.receivedChipToday")
        : view.received.preset === "Last7Days"
          ? t("forms:records.filters.receivedChipLast7Days")
          : t("forms:records.filters.receivedChipThisMonth");
    chips.push({
      key: "received",
      label,
      onRemove: () => {
        view.setReceived(null);
        view.bumpReset();
      },
    });
  }

  for (const col of filterableQuestionColumns(columns)) {
    const fieldConds = view.conditions.filter(
      (cond) => cond.fieldId === col.fieldId && (cond.values?.length ?? 0) > 0,
    );
    if (fieldConds.length === 0) continue;

    if (col.type === "Number" || col.type === "Date") {
      const gte = fieldConds.find((c) => c.operator === "gte")?.values?.[0];
      const lte = fieldConds.find((c) => c.operator === "lte")?.values?.[0];
      if (!gte && !lte) continue;
      const fmt = (val: string) =>
        format.isLoading
          ? val
          : col.type === "Number"
            ? format.formatDecimalText(val)
            : format.formatDate(val);
      const label =
        gte && lte
          ? t("forms:records.filters.rangeChipBetween", { field: col.label, min: fmt(gte), max: fmt(lte) })
          : gte
            ? t("forms:records.filters.rangeChipFrom", { field: col.label, min: fmt(gte) })
            : t("forms:records.filters.rangeChipTo", { field: col.label, max: fmt(lte!) });
      chips.push({
        key: `field:${col.fieldId}`,
        label,
        onRemove: () => {
          view.setFieldConditions(col.fieldId, []);
          view.bumpReset();
        },
      });
      continue;
    }

    const val = fieldConds[0]?.values?.[0];
    if (!val) continue;

    let valueText = val;
    if (col.type === "YesNo") {
      valueText = val === "true" ? t("format:boolean.true") : t("format:boolean.false");
    } else if (col.type === "Choice" || col.type === "MultiChoice") {
      const fromFacet = facetsMap.get(`field:${col.fieldId}`)?.options.find((opt) => opt.value === val)?.label;
      valueText = view.knownItems[knownFieldOptionKey(col.fieldId, val)] ?? fromFacet ?? val;
    }

    chips.push({
      key: `field:${col.fieldId}`,
      label: `${col.label}: ${valueText}`,
      onRemove: () => {
        view.setFieldConditions(col.fieldId, []);
        view.bumpReset();
      },
    });
  }

  for (const respondent of view.respondents) {
    const encoded = encodeRespondentOption(respondent);
    const fromFacet = facetsMap.get("respondent")?.options.find((opt) => opt.value === encoded)?.label;
    const personLabel =
      view.knownItems[knownRespondentKey(encoded)]
      ?? (fromFacet !== undefined ? respondentOptionLabel(encoded, fromFacet, t) : encoded);
    chips.push({
      key: `respondent:${encoded}`,
      label: `${t("forms:records.columns.respondent")}: ${personLabel}`,
      onRemove: () => {
        view.setRespondents(view.respondents.filter((item) => encodeRespondentOption(item) !== encoded));
        view.bumpReset();
      },
    });
  }

  for (const ver of view.versions) {
    chips.push({
      key: `version:${ver}`,
      label: t("forms:records.filters.versionChip", {
        n: format.isLoading ? String(ver) : format.formatInteger(ver),
      }),
      onRemove: () => {
        view.setVersions(view.versions.filter((item) => item !== ver));
        view.bumpReset();
      },
    });
  }

  return chips;
}
