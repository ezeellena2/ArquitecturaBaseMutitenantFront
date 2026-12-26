import type { FormAssignedFoldersResponse } from "../api/types";

/**
 * Lo marcado y desmarcado en «Carpetas…» sobre lo asignado cuando la persona tocó algo por primera vez. Se guarda con esa base y su
 * revisión: si otra persona la cambió mientras tanto, el servidor avisa en lugar de perder su cambio.
 */
export interface FolderSelection {
  readonly base: FormAssignedFoldersResponse;
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

/** Lo que cambia sobre una base: sumar lo que ya está o sacar lo que no está no cambia nada. Sin cambios, `null`. */
export function selectionOn(base: FormAssignedFoldersResponse, added: readonly string[], removed: readonly string[]): FolderSelection | null {
  const selection = {
    base,
    added: [...new Set(added)].filter((id) => !base.folderIds.includes(id)),
    removed: removed.filter((id) => base.folderIds.includes(id)),
  };
  return selection.added.length > 0 || selection.removed.length > 0 ? selection : null;
}

/** Lo que queda asignado al guardar. */
export function selectedFolders({ base, added, removed }: FolderSelection): string[] {
  return [...base.folderIds.filter((id) => !removed.includes(id)), ...added];
}

export function toggleFolder({ base, added, removed }: FolderSelection, id: string): FolderSelection | null {
  const flip = (ids: readonly string[]) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  return base.folderIds.includes(id) ? selectionOn(base, added, flip(removed)) : selectionOn(base, flip(added), removed);
}
