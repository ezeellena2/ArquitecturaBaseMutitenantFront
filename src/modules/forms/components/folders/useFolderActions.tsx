import { FolderInput, FolderPlus, ListChecks, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { RowAction } from "@/shared/ui/RowActions";
import type { FormFolderPanelResponse, FormFolderPanelSubfolderItem } from "../../api/types";
import { DeleteFolderDialog } from "./DeleteFolderDialog";
import { FolderFormDialog } from "./FolderFormDialog";
import { FolderFormsDialog } from "./FolderFormsDialog";
import { MoveFolderDialog } from "./MoveFolderDialog";

/** Una carpeta raíz o una subcarpeta, con lo que piden sus acciones y los diálogos de cada una. */
export interface ManagedFolder {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly version: number;
  readonly systemKey: string | null;
  readonly parentFolderId: string | null;
  readonly parentName: string | null;
  readonly parentIcon: string | null;
  readonly hasSubfolders: boolean;
}

export function managedFolder(folder: FormFolderPanelResponse | FormFolderPanelSubfolderItem, parent?: FormFolderPanelResponse): ManagedFolder {
  return {
    id: folder.id,
    name: folder.name,
    icon: folder.icon,
    version: folder.version,
    systemKey: folder.systemKey ?? null,
    parentFolderId: parent?.id ?? null,
    parentName: parent?.name ?? null,
    parentIcon: parent?.icon ?? null,
    hasSubfolders: "subfolders" in folder && folder.subfolders.length > 0,
  };
}

type FolderActionKind = "edit" | "subfolder" | "forms" | "move" | "delete";

/**
 * Las acciones de una carpeta y de sus subcarpetas, con sus diálogos: las mismas en el panel de la compu y en la hoja del
 * teléfono. `onRootGone` avisa que la carpeta raíz se borró o quedó adentro de otra, y ya no hay panel que mostrar.
 */
export function useFolderActions(onRootGone: () => void) {
  const { t } = useTranslation("forms");
  const [open, setOpen] = useState<{ kind: FolderActionKind; folder: ManagedFolder; trigger: HTMLElement | null } | null>(null);

  function actionsOf(folder: ManagedFolder): RowAction[] {
    const isRoot = folder.parentFolderId === null;
    const locked = folder.systemKey ? t("folders.systemLocked") : undefined;
    const action = (kind: FolderActionKind, label: string, icon: RowAction["icon"], disabledReason?: string): RowAction => ({
      label,
      accessibleName: label,
      icon,
      disabledReason,
      destructive: kind === "delete",
      onSelect: (trigger) => setOpen({ kind, folder, trigger }),
    });
    return [
      action("edit", t("folders.edit"), Pencil),
      ...(isRoot ? [action("subfolder", t("folders.newSubfolder"), FolderPlus)] : []),
      action("forms", t("folders.assignForms"), ListChecks),
      action("move", t("folders.move"), FolderInput, locked ?? (folder.hasSubfolders ? t("folders.moveHasSubfolders") : undefined)),
      action("delete", t("folders.delete"), Trash2, locked),
    ];
  }

  function dialogOf({ kind, folder, trigger }: NonNullable<typeof open>) {
    const shared = { onClose: () => setOpen(null), returnFocusTo: trigger };
    const isRoot = folder.parentFolderId === null;
    switch (kind) {
      case "edit":
        return <FolderFormDialog mode="edit" folder={folder} {...shared} />;
      case "subfolder":
        return <FolderFormDialog mode="create" parentFolder={folder} {...shared} />;
      case "forms":
        return <FolderFormsDialog folder={folder} {...shared} />;
      case "move":
        return <MoveFolderDialog folder={folder} onMoved={(parentFolderId) => { if (isRoot && parentFolderId !== null) onRootGone(); }} {...shared} />;
      case "delete":
        return <DeleteFolderDialog folder={folder} onDeleted={() => { if (isRoot) onRootGone(); }} {...shared} />;
    }
  }

  return {
    actionsOf,
    addForms: (folder: ManagedFolder, trigger: HTMLElement | null) => setOpen({ kind: "forms", folder, trigger }),
    /** El diálogo de la acción elegida. En el teléfono va en lugar de la hoja, nunca encima. */
    dialog: open ? dialogOf(open) : null,
  };
}
