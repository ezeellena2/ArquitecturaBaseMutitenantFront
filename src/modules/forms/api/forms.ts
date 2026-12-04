import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type { PagedRequest } from "@/shared/api/types";
import { formsQueryRoot } from "./catalogs";
import type {
  CreateFormPublicationRequest,
  CreateFormRequest,
  FormDetailResponse,
  FormDraftUpdatedResponse,
  FormFilterCountsResponse,
  FormPreviewLinkResponse,
  FormPublicationAcceptedResponse,
  FormPublicationResponse,
  FormStatusFilter,
  PagedResultOfFormCatalogUsedByRow,
  PagedResultOfFormOverviewResponse,
  PagedResultOfFormSummaryResponse,
  PublicationCheckResponse,
  ResolveFormPublicationRequest,
  UpdateFormDraftRequest,
} from "./types";

const base = "/api/organization/forms";

/** El listado «Formularios» (E14 y E15, 79 y 264): página, búsqueda, orden (incluidos los de respuestas) y el filtro «Estado» sin cantidades (262). */
export type FormsQuery = PagedRequest & { status?: FormStatusFilter };
/** El listado «Formularios» cuando quien consulta tiene `formrecords.read` sin `forms.read` (`GET /api/organization/forms/overview`, E15). */
export type FormsOverviewQuery = PagedRequest;
/** Los formularios que usan un catálogo (`GET /api/organization/forms/catalogs/{id}/used-by`, pide `forms.read`). */
export type CatalogUsedByQuery = PagedRequest;

/** Las definiciones de formularios, sus publicaciones y «Lo usan» cuelgan de esta subraíz bajo `formsQueryRoot`. */
export const formsDefinitionsQueryRoot = [...formsQueryRoot, "definitions"] as const;
export const formsQueryKey = (query: FormsQuery) => [...formsDefinitionsQueryRoot, "list", query] as const;
export const formsOverviewQueryKey = (query: FormsOverviewQuery) => [...formsDefinitionsQueryRoot, "overview", query] as const;
export const formFilterCountsQueryKey = [...formsDefinitionsQueryRoot, "filter-counts"] as const;
export const formQueryKey = (id: string) => [...formsDefinitionsQueryRoot, "detail", id] as const;
export const formPublicationQueryKey = (id: string, publicationId: string) =>
  [...formsDefinitionsQueryRoot, "detail", id, "publications", publicationId] as const;
export const formPreviewQueryKey = (id: string, versionId: string) =>
  [...formsDefinitionsQueryRoot, "detail", id, "versions", versionId, "preview"] as const;
export const catalogUsedByQueryRoot = (catalogId: string) => [...formsDefinitionsQueryRoot, "used-by", catalogId] as const;
export const catalogUsedByQueryKey = (catalogId: string, query: CatalogUsedByQuery) => [...catalogUsedByQueryRoot(catalogId), query] as const;

const formPath = (id: string) => `${base}/${encodeURIComponent(id)}`;
const publicationPath = (id: string, publicationId: string) => `${formPath(id)}/publications/${encodeURIComponent(publicationId)}`;

export function fetchForms({ page, pageSize, sort, search, status }: FormsQuery, signal?: AbortSignal): Promise<PagedResultOfFormSummaryResponse> {
  return api.get(`${base}?${toSearch({ page, pageSize, sort, search, status })}`, { signal });
}

/** Formularios publicados con el nombre de su versión activa para quien solo tiene `formrecords.read` (E15, 79). */
export function fetchFormsOverview(
  { page, pageSize, sort, search }: FormsOverviewQuery,
  signal?: AbortSignal,
): Promise<PagedResultOfFormOverviewResponse> {
  return api.get(`${base}/overview?${toSearch({ page, pageSize, sort, search })}`, { signal });
}

/** Solo `{ all }` para el resumen del listado («4 formularios», 262). */
export function fetchFormFilterCounts(signal?: AbortSignal): Promise<FormFilterCountsResponse> {
  return api.get(`${base}/filter-counts`, { signal });
}

/** «Guardar borrador» en un formulario nuevo: 201 con el detalle y el prefijo libre propuesto si no viajó `prefix`. */
export function createForm(request: CreateFormRequest, idempotencyKey: string): Promise<FormDetailResponse> {
  return api.post(base, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function fetchForm(id: string, signal?: AbortSignal): Promise<FormDetailResponse> {
  return api.get(formPath(id), { signal });
}

/** Guarda el borrador con la versión leída y devuelve la nueva versión y las identidades emitidas en el mismo orden. */
export function updateFormDraft(id: string, request: UpdateFormDraftRequest): Promise<FormDraftUpdatedResponse> {
  return api.put(`${formPath(id)}/draft`, request);
}

/** Comprueba qué se publica en el diálogo «Publicar en WhatsApp» sin escribir nada (T8 y T25). */
export function checkFormPublication(id: string, signal?: AbortSignal): Promise<PublicationCheckResponse> {
  return api.post(`${formPath(id)}/publication-checks`, undefined, { signal });
}

/** Acepta la publicación (202) con el `contentHash` comprobado; la misma `Idempotency-Key` repite el mismo intento. */
export function createFormPublication(
  id: string,
  request: CreateFormPublicationRequest,
  idempotencyKey: string,
): Promise<FormPublicationAcceptedResponse> {
  return api.post(`${formPath(id)}/publications`, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function fetchFormPublication(id: string, publicationId: string, signal?: AbortSignal): Promise<FormPublicationResponse> {
  return api.get(publicationPath(id, publicationId), { signal });
}

/** «Consultar publicación»: consulta el estado en Meta sin repetir un POST ni pedir `Idempotency-Key`. */
export function refreshFormPublication(id: string, publicationId: string): Promise<FormPublicationResponse> {
  return api.post(`${publicationPath(id, publicationId)}/check`);
}

/** «Salió» o «No salió» sobre una publicación en `NeedsReview` (175). */
export function resolveFormPublication(
  id: string,
  publicationId: string,
  request: ResolveFormPublicationRequest,
): Promise<FormPublicationResponse> {
  return api.post(`${publicationPath(id, publicationId)}/resolution`, request);
}

/** «Descartar esta publicación» sobre una en `Unconfirmed` (225). */
export function discardFormPublication(id: string, publicationId: string): Promise<FormPublicationResponse> {
  return api.post(`${publicationPath(id, publicationId)}/discard`);
}

/** Enlace temporal de la vista oficial de Meta (176). */
export function fetchFormPreview(id: string, versionId: string, signal?: AbortSignal): Promise<FormPreviewLinkResponse> {
  return api.get(`${formPath(id)}/versions/${encodeURIComponent(versionId)}/preview`, { signal });
}

/** Formularios que usan un catálogo (E14, §5). */
export function fetchCatalogUsedBy(
  catalogId: string,
  { page, pageSize, sort, search }: CatalogUsedByQuery,
  signal?: AbortSignal,
): Promise<PagedResultOfFormCatalogUsedByRow> {
  return api.get(`${base}/catalogs/${encodeURIComponent(catalogId)}/used-by?${toSearch({ page, pageSize, sort, search })}`, { signal });
}
