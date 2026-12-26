import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { FilterBarFilter } from "@/shared/ui/FilterBar";
import { folderOptionLabel, formFolderOptions, type FormFolderScope } from "../../api/folders";
import { useFoldersById } from "../../hooks/useFoldersById";

const allFoldersValue = "all";
const withoutFolderValue = "none";

export interface FolderFilterParams {
  readonly folderId?: string;
  readonly withoutFolder?: boolean;
}

/** Convierte el valor de query string `folder` (`none` o un GUID) a `{ folderId, withoutFolder }`. */
export function parseFolderFilter(raw: string | undefined): FolderFilterParams {
  if (!raw || raw === allFoldersValue) return {};
  if (raw === withoutFolderValue) return { withoutFolder: true };
  return { folderId: raw };
}

/**
 * Filtro «Carpeta» para `FilterBar` en los listados de formularios y catálogos (CM3, E26). Las opciones se piden al abrirlo,
 * con lo que esa lista puede traer (`scope`). La carpeta aplicada se lee por su id: llega en la dirección desde el panel, un
 * enlace o el historial, y puede no estar en la primera página de opciones, haberse borrado o ser de otra organización.
 */
export function useFolderFilter(scope: FormFolderScope, value: string | undefined, onChange: (next: string | undefined) => void): FilterBarFilter {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState(false);
  const { items, knownItems, remote } = useResourceOptions(formFolderOptions({ scope }), open);
  const { folderId, withoutFolder } = parseFolderFilter(value);
  const applied = useFoldersById(folderId ? [folderId] : []);

  function appliedLabel(): string | undefined {
    if (withoutFolder) return t("folders.filter.without");
    if (!folderId) return undefined;
    const folder = applied.byId.get(folderId) ?? (applied.isSuccess ? undefined : knownItems.find((item) => item.id === folderId));
    if (folder) return folderOptionLabel(folder);
    return t(applied.isSuccess ? "folders.filter.unavailable" : "folders.filter.chosen");
  }

  // «Sin carpeta» no la manda el servidor: sola en la lista, taparía que está buscando, que falló o que nada coincide.
  const offersWithout = !remote.search.trim() && (items.length > 0 || (!remote.loading && !remote.error));
  return {
    key: "folder",
    label: t("folders.filter.label"),
    menuLabel: t("folders.filter.menuLabel"),
    value: folderId ?? (withoutFolder ? withoutFolderValue : ""),
    active: Boolean(folderId || withoutFolder),
    onOpenChange: setOpen,
    remote: { ...remote, onRetry: () => { remote.onRetry(); void applied.refetch(); } },
    selectedLabel: appliedLabel(),
    onChange: (next) => onChange(next === allFoldersValue ? undefined : next),
    options: [
      { value: allFoldersValue, label: t("folders.filter.all") },
      ...(offersWithout ? [{ value: withoutFolderValue, label: t("folders.filter.without") }] : []),
      ...items.map((item) => ({ value: item.id, label: folderOptionLabel(item) })),
    ],
  };
}
