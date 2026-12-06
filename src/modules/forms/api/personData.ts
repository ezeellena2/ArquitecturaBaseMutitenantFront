import { api } from "@/shared/api/httpClient";
import type { PagedResource, ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { OrganizationUserState, PagedRequest, VersionResponse } from "@/shared/api/types";
import { catalogsQueryRoot, formsQueryRoot } from "./catalogs";
import type {
  CreateFormPersonDataRequest,
  FormMemberPersonDataResponse,
  FormPersonDataCatalogRow,
  FormPersonDataChoiceRow,
  FormPersonDataOptionRow,
  FormPersonDataRow,
  FormPersonDataStatusFilter,
  PagedResultOfFormPersonDataCatalogRow,
  PagedResultOfFormPersonDataChoiceRow,
  PagedResultOfFormPersonDataOptionRow,
  PagedResultOfFormPersonDataRow,
  PagedResultOfFormPersonDataValuesRow,
  UpdateFormPersonDataRequest,
  UpdateMemberPersonDataRequest,
} from "./types";

const base = "/api/organization/forms/person-data";

/** «Datos» (E16): el orden, la búsqueda y el estado del dato (`All`, `Active` o `Inactive`, precisión 1). */
export type PersonDataQuery = PagedRequest & { status?: FormPersonDataStatusFilter };
/** «Personas»: el estado de la persona, como en Usuarios, y el orden por un dato con `sortAttributeId` (264). */
export type PersonDataValuesQuery = PagedRequest & { status?: OrganizationUserState; sortAttributeId?: string };

/**
 * Los datos de las personas, sus valores y sus listas para elegir cuelgan de esta raíz: una escritura la invalida entera, y también
 * `catalogOffersQueryRoot`, porque la vista previa y el máximo por persona dependen de los valores.
 */
export const personDataQueryRoot = [...formsQueryRoot, "person-data"] as const;
export const personDataListQueryKey = (query: PersonDataQuery) => [...personDataQueryRoot, "list", query] as const;
export const personDataValuesQueryKey = (query: PersonDataValuesQuery) => [...personDataQueryRoot, "values", query] as const;
/** La pestaña «Datos» de la ficha de una persona. */
export const memberPersonDataQueryKey = (memberId: string) => [...personDataQueryRoot, "members", memberId] as const;

const paged = ({ page, pageSize, sort, search }: PagedRequest) => ({ page, pageSize, sort, search });
const personDataPath = (id: string) => `${base}/${encodeURIComponent(id)}`;
const memberPath = (memberId: string) => `${base}/members/${encodeURIComponent(memberId)}`;

export function fetchPersonData(query: PersonDataQuery, signal?: AbortSignal): Promise<PagedResultOfFormPersonDataRow> {
  return api.get(`${base}?${toSearch({ ...paged(query), status: query.status })}`, { signal });
}

/** «+ Agregar dato»: 201 con la fila nueva; la `Idempotency-Key` evita un dato repetido si se reintenta. */
export function createPersonData(request: CreateFormPersonDataRequest, idempotencyKey: string): Promise<FormPersonDataRow> {
  return api.post(base, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

/**
 * Editar, «Dar de baja» y «Reactivar» mandan el mismo `PUT` con la versión que se leyó; cambiar la fuente de un dato con
 * valores pide `confirmValueRemoval` (`ValueRemovalNotConfirmed` trae `count`).
 */
export function updatePersonData(id: string, request: UpdateFormPersonDataRequest): Promise<VersionResponse> {
  return api.put(personDataPath(id), request);
}

/** La tabla de valores: pide `formpersondata.manage` y `users.read`; cada valor va por la identidad del dato (precisión 1). */
export function fetchPersonDataValues(query: PersonDataValuesQuery, signal?: AbortSignal): Promise<PagedResultOfFormPersonDataValuesRow> {
  return api.get(`${base}/values?${toSearch({ ...paged(query), status: query.status, sortAttributeId: query.sortAttributeId })}`, { signal });
}

/** Los datos activos de la organización y los valores de una persona, con la versión de su fila (`null` si no tiene). */
export function fetchMemberPersonData(memberId: string, signal?: AbortSignal): Promise<FormMemberPersonDataResponse> {
  return api.get(memberPath(memberId), { signal });
}

/** Guarda por delta: un dato ausente se conserva y `null` lo limpia; `version` es `null` la primera vez. */
export function updateMemberPersonData(memberId: string, request: UpdateMemberPersonDataRequest): Promise<VersionResponse> {
  return api.put(memberPath(memberId), request);
}

/** Una lista para elegir de estas rutas: de a páginas y con búsqueda en el servidor, sin orden (lo fija el back). */
function lookup<T extends { id: string }, TPage extends PagedResource<T>>(path: string, queryKeyRoot: readonly unknown[]): ResourceOptions<T, TPage> {
  return {
    queryKeyRoot,
    id: (item) => item.id,
    queryFn: ({ page, pageSize, search }, signal) => api.get(`${base}/${path}?${toSearch({ page, pageSize, search })}`, { signal }),
  };
}

/**
 * Los catálogos a mano activos que pueden ser la fuente de un dato, con sus opciones activas (precisión 2). Cuelga de los
 * catálogos, porque cambia cuando se guarda uno.
 */
export const personDataCatalogOptions = lookup<FormPersonDataCatalogRow, PagedResultOfFormPersonDataCatalogRow>("catalogs", [...catalogsQueryRoot, "person-data-sources"]);
/** Los datos activos de tipo catálogo, para «Dato de la persona» de un filtro según quien lo recibe (pide `forms.manage`). */
export const personDataOptions = lookup<FormPersonDataOptionRow, PagedResultOfFormPersonDataOptionRow>("options", [...personDataQueryRoot, "options"]);
/** Las opciones activas de la fuente de un dato, para cargarlo en la ficha (pide `users.manage`). */
export const personDataChoiceOptions = (id: string) =>
  lookup<FormPersonDataChoiceRow, PagedResultOfFormPersonDataChoiceRow>(`${encodeURIComponent(id)}/options`, [...personDataQueryRoot, "choices", id]);
