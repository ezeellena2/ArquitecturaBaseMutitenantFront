import { validationConstraints } from "@/shared/api/generated/validation";
import { api } from "@/shared/api/httpClient";
import { formRecordPath as recordPath, formRecordsPath as recordsPath, organizationFormPath as formPath, type FormRecordScope } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { contentDispositionFileName } from "@/shared/lib/saveFile";
import { formsQueryRoot } from "./catalogs";
import type {
  ExportFormRecordsRequest,
  FormDashboardRequest,
  FormDashboardResponse,
  FormDashboardSettingsResponse,
  FormRecordColumnsResponse,
  FormRecordDetailResponse,
  FormRecordFacetOptionResponse,
  FormRecordFacetOptionsRequest,
  FormRecordFacetsRequest,
  FormRecordFacetsResponse,
  FormRecordFiltersRequest,
  FormRecordNavigationRequest,
  FormRecordNavigationResponse,
  PagedResultOfFormRecordFacetOptionResponse,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
  UpdateFormDashboardSettingsRequest,
} from "./types";

export { fetchFormRecordFile, type FormRecordScope } from "@/shared/api/recordFiles";

const spreadsheetAccept = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/problem+json, application/json";

/** Las respuestas, sus facetas, el detalle y el tablero cuelgan de esta subraíz en memoria bajo `formsQueryRoot`. */
export const formRecordsQueryRoot = [...formsQueryRoot, "records"] as const;
export const formRecordsByFormQueryRoot = (formId: string, scope?: FormRecordScope) =>
  [...formRecordsQueryRoot, formId, ...(scope === "own" ? ["own"] : [])] as const;
export const formRecordColumnsQueryKey = (formId: string, scope?: FormRecordScope) => [...formRecordsByFormQueryRoot(formId, scope), "columns"] as const;
export const formRecordsSearchQueryKey = (formId: string, request: SearchFormRecordsRequest, scope?: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(formId, scope), "search", request] as const;
export const formRecordFacetsQueryKey = (formId: string, request: FormRecordFacetsRequest, scope?: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(formId, scope), "facets", request] as const;
export const formRecordFacetOptionsQueryKey = (formId: string, request: FormRecordFacetOptionsRequest, scope?: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(formId, scope), "facet-options", request] as const;
export const formRecordDetailQueryKey = (formId: string, recordId: string, scope?: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(formId, scope), "detail", recordId] as const;
export const formRecordNavigationQueryKey = (formId: string, recordId: string, request: FormRecordNavigationRequest, scope?: FormRecordScope) =>
  [...formRecordsByFormQueryRoot(formId, scope), "navigation", recordId, request] as const;
export const formDashboardQueryKey = (formId: string, request: FormDashboardRequest) =>
  [...formRecordsByFormQueryRoot(formId), "dashboard", request] as const;
export const formDashboardSettingsQueryKey = (formId: string) =>
  [...formRecordsByFormQueryRoot(formId), "dashboard-settings"] as const;

/** Columnas dinámicas y subcolumnas selladas de la planilla de respuestas (E15, precisión 1). */
export function fetchFormRecordColumns(id: string, signal?: AbortSignal, scope?: FormRecordScope): Promise<FormRecordColumnsResponse> {
  return api.get(`${recordsPath(id, scope)}/columns`, { signal });
}

/** Planilla paginada con filtros privados y orden en el cuerpo JSON, nunca en la query string (E15). */
export function searchFormRecords(
  id: string,
  request: SearchFormRecordsRequest,
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<PagedResultOfFormRecordRowResponse> {
  return api.post(`${recordsPath(id, scope)}/search`, request, { signal });
}

/** Primeras 20 opciones y conteos de cada dimensión visible de filtro, con los filtros privados en el cuerpo (E15). */
export function fetchFormRecordFacets(
  id: string,
  request: FormRecordFacetsRequest,
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<FormRecordFacetsResponse> {
  return api.post(`${recordsPath(id, scope)}/facets`, request, { signal });
}

/** Página buscable de opciones de una dimensión de faceta de respuestas (E15, precisión 7). */
export function fetchFormRecordFacetOptions(
  id: string,
  request: FormRecordFacetOptionsRequest,
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<PagedResultOfFormRecordFacetOptionResponse> {
  return api.post(`${recordsPath(id, scope)}/facet-options`, request, { signal });
}

/** Detalle de una respuesta con la forma de la versión en que se cargó y su origen de WhatsApp (E15, 266 y precisión 10). */
export function fetchFormRecord(
  id: string,
  recordId: string,
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<FormRecordDetailResponse> {
  return api.get(recordPath(id, recordId, scope), { signal });
}

/** Respuesta anterior, siguiente y posición bajo los filtros y el orden activos (E15, precisión 4). */
export function fetchFormRecordNavigation(
  id: string,
  recordId: string,
  request: FormRecordNavigationRequest,
  signal?: AbortSignal,
  scope?: FormRecordScope,
): Promise<FormRecordNavigationResponse> {
  return api.post(`${recordPath(id, recordId, scope)}/navigation`, request, { signal });
}

/**
 * Descarga hasta 10.000 respuestas filtradas en `.xlsx` como `Blob` junto con el nombre sugerido en `Content-Disposition`,
 * enviando los filtros privados solo en el cuerpo JSON (E15, §El Excel).
 */
export async function exportFormRecords(
  id: string,
  request: ExportFormRecordsRequest,
  fallbackFileName = "respuestas.xlsx",
  signal?: AbortSignal,
): Promise<{ blob: Blob; fileName: string }> {
  const response = await api.response(`${recordsPath(id)}/export`, {
    method: "POST",
    body: JSON.stringify(request),
    headers: { Accept: spreadsheetAccept },
    cache: "no-store",
    signal,
  });
  const fileName = contentDispositionFileName(response.headers.get("content-disposition"), fallbackFileName);
  const blob = await response.blob();
  signal?.throwIfAborted();
  return { blob, fileName };
}

/** Tablero de respuestas agrupado por día, semana o mes en la zona horaria de quien consulta (E15, 57). */
export function fetchFormDashboard(
  id: string,
  request: FormDashboardRequest,
  signal?: AbortSignal,
): Promise<FormDashboardResponse> {
  return api.post(`${recordsPath(id)}/dashboard`, request, { signal });
}

/** Ajustes personales del tablero guardados por persona y formulario (E15). */
export function fetchFormDashboardSettings(id: string, signal?: AbortSignal): Promise<FormDashboardSettingsResponse> {
  return api.get(`${formPath(id)}/dashboard-settings`, { signal });
}

/** Reemplaza los ajustes personales del tablero sin versión (204, E15). */
export function updateFormDashboardSettings(
  id: string,
  request: UpdateFormDashboardSettingsRequest,
  signal?: AbortSignal,
): Promise<void> {
  return api.put(`${formPath(id)}/dashboard-settings`, request, { signal });
}

/** Opciones de una faceta que se piden de a una página (`POST .../records/facet-options`). */
export const FACET_OPTIONS_PAGE_SIZE = 20;
const maxFacetSearchLength = validationConstraints.FormRecordFacetOptionsHttpRequest.search.maxLength;

/** Recurso paginado de opciones de una faceta en el servidor (`POST .../records/facet-options`, páginas de 20). */
export function facetResourceOptions(
  formId: string,
  dimension: string,
  apiFilters: FormRecordFiltersRequest | undefined,
  scope?: FormRecordScope,
): ResourceOptions<FormRecordFacetOptionResponse> {
  const lookupKeyRoot = [...formRecordsByFormQueryRoot(formId, scope), "facet-options", dimension];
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
        scope,
      ),
  };
}
