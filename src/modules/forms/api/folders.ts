/**
 * Las rutas de carpetas (E26) y sus claves de caché. El menú, los paneles y los selectores cuelgan de una sola raíz, así un guardado los
 * refresca juntos.
 */
import { api } from "@/shared/api/httpClient";
import { organizationFormPath, organizationFormsPath } from "@/shared/api/recordFiles";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { VersionResponse } from "@/shared/api/types";
import { catalogsQueryRoot, formsQueryRoot } from "./catalogs";
import { formsDefinitionsQueryRoot } from "./forms";
import type {
  CreateFormFolderRequest,
  FormAssignedFoldersResponse,
  FormFolderCreatedResponse,
  FormFolderDetailResponse,
  FormFolderMenuResponse,
  FormFolderOptionRow,
  FormFolderPanelResponse,
  MoveFormFolderRequest,
  PagedResultOfFormFolderFormOptionRow,
  PagedResultOfFormFolderOptionRow,
  UpdateAssignedFoldersRequest,
  UpdateFormFolderFormsRequest,
  UpdateFormFolderRequest,
} from "./types";

const base = `${organizationFormsPath}/folders`;
const folderPath = (id: string) => `${base}/${encodeURIComponent(id)}`;
const catalogPath = (id: string) => `${organizationFormsPath}/catalogs/${encodeURIComponent(id)}`;

/** Para qué se pide la lista: quien no administra ve solo las carpetas que en ese listado tienen algo suyo (E26). */
export type FormFolderScope = "forms" | "catalogs";

export interface FormFolderOptionsQuery {
  readonly page?: number;
  readonly pageSize?: number;
  readonly search?: string;
  readonly scope?: FormFolderScope;
  readonly rootsOnly?: boolean;
  readonly excludeFolderId?: string;
  /** Hasta 100: trae las ya elegidas aunque no estén en la página ni en la búsqueda del selector. */
  readonly ids?: readonly string[];
}

export interface FormFolderFormsQuery {
  readonly page?: number;
  readonly pageSize?: number;
  readonly search?: string;
}

/** Toda escritura en carpetas invalida esta raíz (menú, paneles, detalles y opciones). */
export const formFoldersQueryRoot = [...formsQueryRoot, "folders"] as const;
export const formFolderMenuQueryKey = [...formFoldersQueryRoot, "menu"] as const;
export const formFolderPanelQueryKey = (id: string) => [...formFoldersQueryRoot, "panel", id] as const;
export const formFolderDetailQueryKey = (id: string) => [...formFoldersQueryRoot, "detail", id] as const;
export const formFolderOptionsQueryRoot = [...formFoldersQueryRoot, "options"] as const;
export const formFolderAssignableFormsQueryRoot = (id: string) => [...formFoldersQueryRoot, "assignable-forms", id] as const;
export const formAssignedFoldersQueryKey = (formId: string) => [...formsDefinitionsQueryRoot, "detail", formId, "folders"] as const;
export const catalogAssignedFoldersQueryKey = (catalogId: string) => [...catalogsQueryRoot, "detail", catalogId, "folders"] as const;

export function fetchFormFolderMenu(signal?: AbortSignal): Promise<FormFolderMenuResponse> {
  return api.get(`${base}/menu`, { signal });
}

export function fetchFormFolderPanel(id: string, signal?: AbortSignal): Promise<FormFolderPanelResponse> {
  return api.get(`${folderPath(id)}/panel`, { signal });
}

export function fetchFormFolderDetail(id: string, signal?: AbortSignal): Promise<FormFolderDetailResponse> {
  return api.get(folderPath(id), { signal });
}

export function fetchFormFolderOptions(query: FormFolderOptionsQuery, signal?: AbortSignal): Promise<PagedResultOfFormFolderOptionRow> {
  return api.get(`${base}/options${toSearch(query, true)}`, { signal });
}

export function formFolderOptions(
  params: { readonly scope?: FormFolderScope; readonly rootsOnly?: boolean; readonly excludeFolderId?: string } = {},
): ResourceOptions<FormFolderOptionRow> {
  const { scope, rootsOnly, excludeFolderId } = params;
  return {
    queryKeyRoot: [...formFolderOptionsQueryRoot, scope ?? "any", rootsOnly ? "roots" : "all", excludeFolderId ?? ""],
    lookupKeyRoot: formFolderOptionsQueryRoot,
    id: (item) => item.id,
    queryFn: ({ page, pageSize, search }, signal) =>
      fetchFormFolderOptions({ page, pageSize, search: search || undefined, scope, rootsOnly: rootsOnly || undefined, excludeFolderId }, signal),
  };
}

export function createFormFolder(request: CreateFormFolderRequest, idempotencyKey: string): Promise<FormFolderCreatedResponse> {
  return api.post(base, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function updateFormFolder(id: string, request: UpdateFormFolderRequest): Promise<VersionResponse> {
  return api.put(folderPath(id), request);
}

export function moveFormFolder(id: string, request: MoveFormFolderRequest): Promise<VersionResponse> {
  return api.put(`${folderPath(id)}/parent`, request);
}

export function deleteFormFolder(id: string, version: number): Promise<void> {
  return api.delete<void>(`${folderPath(id)}${toSearch({ version }, true)}`);
}

export function fetchFormFolderAssignableForms(
  id: string,
  query: FormFolderFormsQuery,
  signal?: AbortSignal,
): Promise<PagedResultOfFormFolderFormOptionRow> {
  return api.get(`${folderPath(id)}/forms${toSearch(query, true)}`, { signal });
}

export function updateFormFolderForms(id: string, request: UpdateFormFolderFormsRequest): Promise<VersionResponse> {
  return api.put(`${folderPath(id)}/forms`, request);
}

export function fetchFormAssignedFolders(formId: string, signal?: AbortSignal): Promise<FormAssignedFoldersResponse> {
  return api.get(`${organizationFormPath(formId)}/folders`, { signal });
}

export function updateFormAssignedFolders(formId: string, request: UpdateAssignedFoldersRequest): Promise<FormAssignedFoldersResponse> {
  return api.put(`${organizationFormPath(formId)}/folders`, request);
}

export function fetchCatalogAssignedFolders(catalogId: string, signal?: AbortSignal): Promise<FormAssignedFoldersResponse> {
  return api.get(`${catalogPath(catalogId)}/folders`, { signal });
}

export function updateCatalogAssignedFolders(catalogId: string, request: UpdateAssignedFoldersRequest): Promise<FormAssignedFoldersResponse> {
  return api.put(`${catalogPath(catalogId)}/folders`, request);
}

/** Etiqueta única para selectores y filtros: «Padre / Subcarpeta» o el nombre de la carpeta raíz. */
export function folderOptionLabel(folder: Pick<FormFolderOptionRow, "name" | "parentName">): string {
  return folder.parentName ? `${folder.parentName} / ${folder.name}` : folder.name;
}
