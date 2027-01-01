import type { TFunction } from "i18next";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import type { FormRecordScope } from "../api/records";
import type {
  FormQuestionType,
  FormRecordColumnResponse,
  FormRecordConditionInput,
  FormRecordFiltersRequest,
  FormRecordReceivedFilterInput,
  FormRecordRespondentFilterInput,
  FormRecordState,
  FormRespondentKind,
  SearchFormRecordsRequest,
} from "../api/types";
import { formApprovalQueuePath, formRecordFullPath, formRecordsPath } from "../registration";
import { formatRespondentName, isFileQuestion } from "./values";

/**
 * La lógica pura de los filtros, el orden y los enlaces de las respuestas (E15): sin estado, sin pedidos y sin hooks. El
 * estado de la planilla en memoria y en la dirección está en `hooks/useFormRecordViewState.ts`; las opciones de una
 * faceta del servidor, en `api/records.ts`, y los chips y las dimensiones de «Filtros», en `recordFilterChips.ts`.
 */

/** Orden por omisión de la planilla («Recibida, más reciente primero», decisión 264). */
export const defaultRecordSort = "-submittedAtUtc";

/** Valor centinela para «Todas» / «Todas las fechas» / «Todas las empresas» en `Picker` (no `""`, que `Picker` trata como vacío). */
export const ALL_FILTER_OPTION = "__all__";

export const maxRecordSearchLength = validationConstraints.FormRecordFiltersHttpRequest.search.maxLength;
export const maxRecordConditions = validationConstraints.FormRecordFiltersHttpRequest.conditions.maxItems;
const maxVersionsCount = validationConstraints.FormRecordFiltersHttpRequest.versions.maxItems;

const fixedSortableFields = new Set(["number", "submittedAtUtc", "respondentKind", "channel", "state", "corrected", "unresolvedActions"]);
const filterableQuestionTypes = new Set<FormQuestionType>([
  "Choice",
  "MultiChoice",
  "YesNo",
  "Number",
  "Calculation",
  "Date",
  "ShortText",
  "LongText",
  "Email",
  "Location",
]);

/** Ámbito de aislamiento en memoria: cuenta + organización activa (CAZADORES aislamiento). */
export function recordScopeKey(me: Pick<MeResponse, "id" | "activeTenantId"> | null | undefined, scope?: FormRecordScope): string {
  if (!me) return "anonymous";
  return `${me.id}:${me.activeTenantId ?? ""}${scope === "own" ? ":own" : ""}`;
}

/** Arma el enlace de vista rápida (`?respuesta=<recordId>`) conservando solo los parámetros públicos permitidos. */
export function quickViewHref(formId: string, recordId: string, currentSearch: string): string {
  const current = new URLSearchParams(currentSearch);
  const next = new URLSearchParams(buildPublicSearch(current));
  next.set("respuesta", recordId);
  return `${formRecordsPath(formId)}?${next.toString()}`;
}

/** Arma el enlace a la pantalla completa conservando orden, versiones y columnas públicas (sin `respuesta`). */
export function recordFullHref(formId: string, recordId: string, currentSearch: string): string {
  const clean = buildPublicSearch(new URLSearchParams(currentSearch));
  return `${formRecordFullPath(formId, recordId)}${clean}`;
}

// La ficha de aprobación solo necesita la página de origen, sin filtros ni la orden de abrir la primera tarea.
function approvalPaging(search: string): string {
  const params = new URLSearchParams(search);
  const paging = new URLSearchParams();
  for (const key of ["aprobaciones-page", "aprobaciones-pageSize"]) {
    const value = params.get(key);
    if (value && /^[1-9]\d*$/.test(value)) paging.set(key, value);
  }
  return paging.size ? "&" + paging.toString() : "";
}

export function approvalFullHref(formId: string, recordId: string, taskId: string, search: string): string {
  return `${formRecordFullPath(formId, recordId)}?vista=por-aprobar&respuesta=${encodeURIComponent(taskId)}${approvalPaging(search)}`;
}

export function approvalReturnHref(formId: string, search: string): string {
  return formApprovalQueuePath(formId) + approvalPaging(search);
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

export function parseVersionsParam(raw: string | null): number[] {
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

export function parseColumnsParam(raw: string | null): string[] {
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

  const matched = columns.find((column) => column.key === fieldKey && isRecordColumnSortable(column));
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

export function isRecordColumnSortable(column: FormRecordColumnResponse): boolean {
  return column.sortable && column.type !== "Rows" && column.type !== "Location" && !isFileQuestion(column.type);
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

export const locationPresenceOperators = ["answered", "unanswered", "notAsked"] as const;

type RecordPresenceOperator = typeof locationPresenceOperators[number] | "notShown";

export function isRecordPresenceOperator(operator: FormRecordConditionInput["operator"]): operator is RecordPresenceOperator {
  return operator === "answered" || operator === "unanswered" || operator === "notAsked" || operator === "notShown";
}

export function isActiveRecordCondition(condition: FormRecordConditionInput): boolean {
  if (!condition.fieldId || !condition.operator) return false;
  const count = condition.values?.length ?? 0;
  return isRecordPresenceOperator(condition.operator) ? count === 0 : count > 0;
}

export const recordChannels = ["whatsapp", "web"] as const;
export type FormRecordChannel = typeof recordChannels[number];
const approvalStates = ["Received", "PendingApproval", "Approved", "Rejected"] as const;

export function visibleRecordStates(approvals: boolean): readonly FormRecordState[] {
  return approvals ? [...approvalStates, "Voided"] : ["Voided"];
}

/** Arma el objeto `filters` que viaja únicamente en el cuerpo JSON de los POST. */
export function buildFormRecordFilters(input: {
  readonly debouncedSearch: string;
  readonly companies: readonly string[];
  readonly respondents: readonly FormRecordRespondentFilterInput[];
  readonly channels?: readonly FormRecordChannel[];
  readonly states?: readonly FormRecordState[];
  readonly unresolvedOnly?: boolean;
  readonly versions: readonly number[];
  readonly received: FormRecordReceivedFilterInput | null;
  readonly conditions: readonly FormRecordConditionInput[];
}): FormRecordFiltersRequest | undefined {
  const trimmedSearch = input.debouncedSearch.trim().slice(0, maxRecordSearchLength);
  const validConditions = input.conditions
    .filter(isActiveRecordCondition)
    .slice(0, maxRecordConditions)
    .map((cond) => {
      if (isRecordPresenceOperator(cond.operator)) return { ...cond, values: [] };
      if (cond.operator === "in" || cond.operator === "anyOf") return { ...cond, values: [...(cond.values ?? [])].sort() };
      return cond;
    });

  const filters: FormRecordFiltersRequest = {
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    ...(input.companies.length > 0 ? { companies: [...input.companies].sort() } : {}),
    ...(input.respondents.length > 0 ? { respondents: [...input.respondents].sort((a, b) =>
      encodeRespondentOption(a).localeCompare(encodeRespondentOption(b))) } : {}),
    ...(input.channels?.length ? { channel: [...input.channels].sort() } : {}),
    ...(input.states?.length ? { state: [...input.states].sort() } : {}),
    ...(input.unresolvedOnly ? { unresolvedActions: true } : {}),
    ...(input.versions.length > 0 ? { versions: [...input.versions].sort((a, b) => b - a) } : {}),
    ...(input.received ? { received: input.received } : {}),
    ...(validConditions.length > 0 ? { conditions: validConditions } : {}),
  };

  return Object.keys(filters).length > 0 ? filters : undefined;
}

export function buildPublicSearch(params: URLSearchParams): string {
  const clean = new URLSearchParams();
  for (const key of ["sort", "versions", "columns"] as const) {
    const val = params.get(key);
    if (val) clean.set(key, val);
  }
  const view = params.get("vista");
  if (view === "todas" || view === "por-resolver") clean.set("vista", view);
  const str = clean.toString();
  return str ? `?${str}` : "";
}

export const knownCompanyKey = (value: string) => `company/${value}`;
export const knownRespondentKey = (encoded: string) => `respondent/${encoded}`;
export const knownFieldOptionKey = (fieldId: string, value: string) => `field/${fieldId}/${value}`;

export interface RecordFilterQuestion {
  readonly column: FormRecordColumnResponse;
  readonly block?: Pick<FormRecordColumnResponse, "fieldId" | "label">;
}

/** Preguntas que se filtran en «Filtros», en su orden y con el bloque cuando son parte de un ítem. */
export function filterableRecordQuestions(columns: readonly FormRecordColumnResponse[]): RecordFilterQuestion[] {
  const seen = new Set<string>();
  return columns.flatMap((column): RecordFilterQuestion[] => {
    if (column.catalogField != null) return [];
    return column.type === "Rows"
      ? (column.questions ?? []).map((question) => ({ column: question, block: column }))
      : [{ column }];
  }).filter(({ column }) => {
    if (column.catalogField != null || !filterableQuestionTypes.has(column.type) || seen.has(column.fieldId)) return false;
    seen.add(column.fieldId);
    return true;
  });
}

export function filterableQuestionColumns(columns: readonly FormRecordColumnResponse[]): FormRecordColumnResponse[] {
  return filterableRecordQuestions(columns).map(({ column }) => column);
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
