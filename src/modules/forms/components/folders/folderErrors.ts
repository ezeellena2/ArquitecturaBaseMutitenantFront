/** Qué quiere decir cada rechazo del servidor, en un solo lugar: todos los diálogos de carpetas lo muestran igual. */
import type { TFunction } from "i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { fetchFormFolderOptions } from "../../api/folders";
import { chunkIds } from "../../lib/catalogItemBatches";

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : undefined);

/** Dónde va lo que rechazó el servidor: debajo del nombre, debajo del ícono o, si no es de un dato, en la franja. */
export function folderFieldErrors(error: unknown, t: TFunction): { readonly name?: string; readonly icon?: string; readonly general: string | null } {
  if (!error) return { general: null };
  const fields = error instanceof ApiError ? error.errors : undefined;
  const name = codeOf(error) === "Forms.Folder.NameTaken" ? t("forms:folders.dialogs.nameTaken") : fields?.name?.[0];
  const icon = fields?.icon?.[0];
  return { name, icon, general: name || icon ? null : apiErrorMessage(error, t) };
}

export const isFolderMissing = (error: unknown) => codeOf(error) === "Forms.Folder.NotFound";
export const isFormMissing = (error: unknown) => codeOf(error) === "Forms.Definition.NotFound";
/** Ya no existe la carpeta, el formulario o el catálogo del diálogo. Otro 404, como el de una propuesta, dice su propio texto. */
export const isTargetGone = (error: unknown) =>
  isFolderMissing(error) || isFormMissing(error) || codeOf(error) === "Forms.Catalog.NotFound";

/** Cuáles de estas carpetas ya no existen: el 404 de un guardado no dice cuál falta. */
export async function findMissingFolders(ids: readonly string[]): Promise<string[]> {
  const pages = await Promise.all(chunkIds(ids).map((batch) => fetchFormFolderOptions({ ids: batch, pageSize: 100 })));
  const found = new Set(pages.flatMap((page) => page.items.map((folder) => folder.id)));
  return ids.filter((id) => !found.has(id));
}

/** Los formularios que el servidor dice que ya no existen, de los que nombraba el pedido. */
export function missingFormsOf(error: unknown): readonly unknown[] {
  const ids = isFormMissing(error) && error instanceof ApiError ? error.problem.formIds : undefined;
  return Array.isArray(ids) ? ids : [];
}
