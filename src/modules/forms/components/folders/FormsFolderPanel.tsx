import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { panelEdgeButtonClass } from "@/layouts/components/menuRow";
import type { ModuleDynamicPanelProps } from "@/shared/modules/types";
import { Emoji } from "@/shared/ui/Emoji";
import { RowActions } from "@/shared/ui/RowActions";
import { FolderPanelContent } from "./FolderPanelContent";
import { managedFolder, useFolderActions, type ManagedFolder } from "./useFolderActions";
import { useFolderPanel, useMenuFolder } from "./useFolders";

/** Panel contiguo al menú con una carpeta raíz, en la compu (CM1, CM5 y CM6, E26). */
export function FormsFolderPanel({ panelId, onClose, onLeave }: ModuleDynamicPanelProps) {
  const { t } = useTranslation(["forms", "common"]);
  const reading = useFolderPanel(panelId);
  const inMenu = useMenuFolder(panelId);
  const { actionsOf, addForms, dialog } = useFolderActions(onClose);
  const { folder } = reading;
  const heading = folder ?? inMenu;
  const name = heading?.name ?? t("forms:folders.section");
  const renderMenu = (target: ManagedFolder) => (
    <RowActions label={t("forms:folders.moreActions", { name: target.name })} actions={actionsOf(target)} />
  );

  return (
    <nav
      aria-label={name}
      className="menu-panel relative flex h-full w-[16.4375rem] max-lg:w-48 shrink-0 flex-col border-r border-[var(--lado-borde)] bg-[var(--panel)] print:hidden"
    >
      <div className="menu-cabecera flex min-h-[3.71rem] shrink-0 items-center gap-2 border-b border-[var(--lado-borde)] py-2 pr-3 pl-5.5 text-base font-bold tracking-[-0.025em] text-[var(--t1)]">
        {heading ? <Emoji emoji={heading.icon} className="size-5 shrink-0" /> : null}
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        {/* El ⋮ toma los colores del marco: en una marca con el encabezado oscuro, los comunes lo borran al pasar por encima. */}
        <span className="contents [--borde:var(--lado-borde)] [--superficie:var(--lado-hover)]">
          {folder?.canManage ? renderMenu(managedFolder(folder)) : null}
        </span>
      </div>
      <button type="button" aria-label={t("common:layout.sidebar.closePanel", { name })} onClick={onClose} className={panelEdgeButtonClass}>
        <ChevronLeft className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <FolderPanelContent reading={reading} renderMenu={renderMenu} onAddForms={addForms} onOpenList={onLeave} onClose={onClose} />
      </div>
      {dialog}
    </nav>
  );
}
