import type { QueryClient } from "@tanstack/react-query";
import { catalogQueryKey, catalogsQueryRoot, updateCatalog } from "../api/catalogs";
import type { FormCatalogResponse, FormCatalogRow } from "../api/types";

/** La fila que se vio al elegir «Dar de baja» o «Reactivar». `description` solo va si distinguía a dos con el mismo nombre. */
export type CatalogSeen = Pick<FormCatalogRow, "id" | "name" | "isActive"> & { readonly description?: string | null };

/** La fila no trae la versión: se lee el catálogo y se comprueba que siga siendo el que se vio, para no cambiar otro estado. */
export function isCatalogAsSeen(catalog: FormCatalogResponse, seen: CatalogSeen): boolean {
  return catalog.id === seen.id && catalog.name === seen.name && catalog.isActive === seen.isActive
    && (seen.description === undefined || (catalog.description ?? null) === seen.description)
    && catalog.canManage && !catalog.isProposal;
}

/** El mismo `PUT` del editor, con lo guardado como está y la versión leída. */
export function toggleCatalogActive(catalog: FormCatalogResponse) {
  return updateCatalog(catalog.id, { version: catalog.version, isActive: !catalog.isActive, name: catalog.name, description: catalog.description ?? null });
}

/** El editor arranca con la ficha guardada en memoria: la vieja se saca, así no guarda con una versión anterior. */
export function refreshCatalogs(client: QueryClient, id: string) {
  client.removeQueries({ queryKey: catalogQueryKey(id), type: "inactive" });
  return client.invalidateQueries({ queryKey: catalogsQueryRoot });
}
