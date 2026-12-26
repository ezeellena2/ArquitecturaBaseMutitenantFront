import { api } from "@/shared/api/httpClient";
import { organizationFormPath as formPath, organizationFormsPath as base } from "@/shared/api/recordFiles";
import { toSearch } from "@/shared/api/toSearch";
import type { PagedRequest } from "@/shared/api/types";
import { formsQueryRoot } from "./catalogs";
import type {
  CopyFormRequest,
  CreateFormPublicationRequest,
  CreateFormRequest,
  FormAppPublicationResponse,
  FormCopyProposalResponse,
  FormDeactivationResponse,
  FormDetailResponse,
  FormDraftUpdatedResponse,
  FormFilterCountsResponse,
  FormLifecycleResponse,
  FormOverviewStatusFilter,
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

/**
 * El listado «Formularios» (E14, E15 y E17; 79, 262 y 264): página, búsqueda, orden (incluidos los de respuestas; por el estado,
 * los dados de baja al final) y el filtro «Estado» sin cantidades, con «Dados de baja» (`Deactivated`); `All` son los activos.
 */
export type FormsQuery = PagedRequest & { status?: FormStatusFilter; folderId?: string; withoutFolder?: boolean };
/**
 * El listado «Formularios» cuando quien consulta tiene `formrecords.read` sin `forms.read` (`GET /api/organization/forms/overview`,
 * E15), con el filtro «Activos» o «Dados de baja» (E17); sin `status`, todos.
 */
export type FormsOverviewQuery = PagedRequest & { status?: FormOverviewStatusFilter; folderId?: string; withoutFolder?: boolean };
/** Los formularios que usan un catálogo (`GET /api/organization/forms/catalogs/{id}/used-by`, pide `forms.read`). */
export type CatalogUsedByQuery = PagedRequest;

/** Las definiciones de formularios, sus publicaciones y «Lo usan» cuelgan de esta subraíz bajo `formsQueryRoot`. */
export const formsDefinitionsQueryRoot = [...formsQueryRoot, "definitions"] as const;
export const formsQueryKey = (query: FormsQuery) => [...formsDefinitionsQueryRoot, "list", query] as const;
export const formsOverviewQueryKey = (query: FormsOverviewQuery) => [...formsDefinitionsQueryRoot, "overview", query] as const;
export const formFilterCountsQueryKey = [...formsDefinitionsQueryRoot, "filter-counts"] as const;
export const formQueryKey = (id: string) => [...formsDefinitionsQueryRoot, "detail", id] as const;
export const formPublicationCheckQueryKey = (id: string) => [...formQueryKey(id), "publication-check"] as const;
export const formPublicationQueryKey = (id: string, publicationId: string) =>
  [...formsDefinitionsQueryRoot, "detail", id, "publications", publicationId] as const;
export const formPreviewQueryKey = (id: string, versionId: string) =>
  [...formsDefinitionsQueryRoot, "detail", id, "versions", versionId, "preview"] as const;
/** Lo que muestran «Dar de baja» y «Borrar», leído al abrirlos (E17); cuelga del detalle, así lo relee quien lo invalida. */
export const formLifecycleQueryKey = (id: string) => [...formQueryKey(id), "lifecycle"] as const;
/** El nombre y el prefijo que propone «Copiar» (E17), leídos al abrir el diálogo. */
export const formCopyProposalQueryKey = (id: string) => [...formQueryKey(id), "copy-proposal"] as const;
export const catalogUsedByQueryRoot = (catalogId: string) => [...formsDefinitionsQueryRoot, "used-by", catalogId] as const;
export const catalogUsedByQueryKey = (catalogId: string, query: CatalogUsedByQuery) => [...catalogUsedByQueryRoot(catalogId), query] as const;

const publicationPath = (id: string, publicationId: string) => `${formPath(id)}/publications/${encodeURIComponent(publicationId)}`;

export function fetchForms({ page, pageSize, sort, search, status, folderId, withoutFolder }: FormsQuery, signal?: AbortSignal): Promise<PagedResultOfFormSummaryResponse> {
  return api.get(`${base}?${toSearch({ page, pageSize, sort, search, status, folderId, withoutFolder: withoutFolder || undefined })}`, { signal });
}

/** Formularios publicados con el nombre de su versión activa para quien solo tiene `formrecords.read` (E15, 79), y su baja (E17). */
export function fetchFormsOverview(
  { page, pageSize, sort, search, status, folderId, withoutFolder }: FormsOverviewQuery,
  signal?: AbortSignal,
): Promise<PagedResultOfFormOverviewResponse> {
  return api.get(`${base}/overview?${toSearch({ page, pageSize, sort, search, status, folderId, withoutFolder: withoutFolder || undefined })}`, { signal });
}

/** `{ all, deactivated }` para el resumen del listado («4 activos · 1 dado de baja», 262). */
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

/** Publica en la app (200) o acepta el envío a WhatsApp (202) con la huella comprobada y la misma clave para reintentar. */
export function createFormPublication(
  id: string,
  request: CreateFormPublicationRequest,
  idempotencyKey: string,
): Promise<FormAppPublicationResponse | FormPublicationAcceptedResponse> {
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

/**
 * Los envíos abiertos, su último vencimiento, las respuestas (`null` sin `formrecords.read`) y el retiro de los Flows en WhatsApp,
 * para los diálogos «Dar de baja» y «Borrar» (E17).
 */
export function fetchFormLifecycle(id: string, signal?: AbortSignal): Promise<FormLifecycleResponse> {
  return api.get(`${formPath(id)}/lifecycle`, { signal });
}

/** `lifecycle` como lo leen sus diálogos y la ⓘ de un dado de baja: al abrirlos y nunca de la caché, sin reintentos (E17). */
export function formLifecycleQuery(id: string) {
  return {
    queryKey: formLifecycleQueryKey(id),
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchFormLifecycle(id, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { silent: true },
  };
}

/** «Dar de baja» (E17): sin cuerpo, versión ni `Idempotency-Key`; dos a la vez dan `Forms.Definition.AlreadyDeactivated`. */
export function deactivateForm(id: string): Promise<FormDeactivationResponse> {
  return api.post(`${formPath(id)}/deactivation`);
}

/** «Borrar» (E17) con la versión leída: 204; con respuestas da `HasRecords` y con envíos abiertos, `HasOpenSends`. */
export function deleteForm(id: string, version: number): Promise<void> {
  return api.delete<void>(`${formPath(id)}?${toSearch({ version })}`);
}

/** El nombre «… (copia)» y el primer prefijo libre que propone «Copiar» (E17). */
export function fetchFormCopyProposal(id: string, signal?: AbortSignal): Promise<FormCopyProposalResponse> {
  return api.get(`${formPath(id)}/copy-proposal`, { signal });
}

/** «Copiar» (E17): 201 con el detalle del borrador nuevo; la misma `Idempotency-Key` repite la misma copia al reintentar. */
export function copyForm(id: string, request: CopyFormRequest, idempotencyKey: string): Promise<FormDetailResponse> {
  return api.post(`${formPath(id)}/copies`, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

/** Formularios que usan un catálogo (E14, §5). */
export function fetchCatalogUsedBy(
  catalogId: string,
  { page, pageSize, sort, search }: CatalogUsedByQuery,
  signal?: AbortSignal,
): Promise<PagedResultOfFormCatalogUsedByRow> {
  return api.get(`${base}/catalogs/${encodeURIComponent(catalogId)}/used-by?${toSearch({ page, pageSize, sort, search })}`, { signal });
}
