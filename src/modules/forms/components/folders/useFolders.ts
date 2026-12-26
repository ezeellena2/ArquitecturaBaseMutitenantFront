/** Las lecturas del menú y del contenido de una carpeta. Las comparten la compu y el teléfono, para que muestren lo mismo. */
import { queryOptions, useQuery } from "@tanstack/react-query";
import { isNotFoundError, isPermissionLossError } from "@/shared/api/errorMessage";
import { fetchFormFolderMenu, fetchFormFolderPanel, formFolderMenuQueryKey, formFolderPanelQueryKey } from "../../api/folders";
import type { FormFolderMenuResponse } from "../../api/types";

const noFolders: FormFolderMenuResponse = { canManageFolders: false, folders: [] };

/**
 * Que ya no exista o que se haya perdido el acceso también es una respuesta: reemplaza lo que se veía. Cualquier otro
 * fallo al releer deja a la vista la última respuesta, así que tampoco trae de vuelta lo que se retiró.
 */
async function readUnlessWithdrawn<T, W>(read: Promise<T>, withdrawn: (error: unknown) => W): Promise<T | W> {
  try {
    return await read;
  } catch (error) {
    if (isNotFoundError(error) || isPermissionLossError(error)) return withdrawn(error);
    throw error;
  }
}

const folderMenuOptions = queryOptions({
  queryKey: formFolderMenuQueryKey,
  queryFn: ({ signal }) => readUnlessWithdrawn(fetchFormFolderMenu(signal), () => noFolders),
  meta: { silent: true },
});

/** Las carpetas del menú lateral y de «Más». */
export function useFolderMenu() {
  const { data, error, refetch } = useQuery(folderMenuOptions);
  return { menu: data, error: data ? null : error, retry: () => void refetch() };
}

/** El nombre y el ícono que ya trajo el menú, para el encabezado mientras se lee la carpeta. Solo mira la caché. */
export function useMenuFolder(folderId: string) {
  const { data } = useQuery({ ...folderMenuOptions, enabled: false });
  return data?.folders.find((folder) => folder.id === folderId);
}

const folderPanelOptions = (folderId: string) => queryOptions({
  queryKey: formFolderPanelQueryKey(folderId),
  queryFn: ({ signal }) => readUnlessWithdrawn(fetchFormFolderPanel(folderId, signal),
    (reason) => (isNotFoundError(reason) ? "gone" as const : "forbidden" as const)),
  meta: { silent: true },
});

/**
 * Cómo se llaman hoy una carpeta raíz y su subcarpeta, según lo que ya leyeron el menú y el panel: `null` si ya no están y
 * `undefined` si todavía no se sabe. Solo mira la caché.
 */
export function useCurrentFolderNames(rootId: string, subfolderId: string | undefined) {
  const { data: panel } = useQuery({ ...folderPanelOptions(rootId), enabled: false });
  const { data: menu } = useQuery({ ...folderMenuOptions, enabled: false });
  const nameIn = (folders: readonly { readonly id: string; readonly name: string }[], id: string | undefined) => folders.find((folder) => folder.id === id)?.name ?? null;
  return {
    root: menu ? nameIn(menu.folders, rootId) : undefined,
    subfolder: panel === undefined ? undefined : typeof panel === "object" ? nameIn(panel.subfolders, subfolderId) : null,
  };
}

/** El contenido de una carpeta raíz, para el panel de la compu y la hoja del teléfono. */
export function useFolderPanel(folderId: string) {
  const { data, error, refetch } = useQuery(folderPanelOptions(folderId));
  return {
    folder: typeof data === "object" ? data : undefined,
    withdrawn: typeof data === "string" ? data : undefined,
    error: data === undefined ? error : null,
    retry: () => void refetch(),
  };
}

export type FolderPanelReading = ReturnType<typeof useFolderPanel>;
