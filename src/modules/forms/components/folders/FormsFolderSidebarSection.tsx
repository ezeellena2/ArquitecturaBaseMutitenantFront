import { ChevronRight, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { menuListClass, menuRowClass, sidebarItemClass } from "@/layouts/components/menuRow";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { cn } from "@/shared/lib/utils";
import type { ModuleSidebarExtensionProps } from "@/shared/modules/types";
import { Emoji } from "@/shared/ui/Emoji";
import { FolderFormDialog } from "./FolderFormDialog";
import { useFolderMenu } from "./useFolders";

/**
 * Las carpetas en el menú lateral de la compu (CM1, E26): entre los módulos y Administración, por orden alfabético y con
 * «Nueva carpeta» al final para quien las administra. Con el menú contraído queda el ícono, y el nombre es para el lector.
 */
export function FormsFolderSidebarSection({ collapsed, activePanelId, onTogglePanel }: ModuleSidebarExtensionProps) {
  const { t } = useTranslation(["forms", "common"]);
  const { menu, error, retry } = useFolderMenu();
  const wait = useRetryAfterOf(error);
  const [creator, setCreator] = useState<HTMLElement | null>(null);
  const rowClass = (open = false) => cn(menuRowClass(open), collapsed ? "mx-auto w-11 justify-center px-0" : "w-full text-left");
  const labelClass = collapsed ? "sr-only" : "min-w-0 flex-1";
  const titleOf = (label: string) => (collapsed ? label : undefined);

  if (error) {
    const failure = t("forms:folders.menuRetry");
    return (
      <div className={sidebarItemClass}>
        {/* El aviso es solo el texto: el botón cambia cada segundo con la espera de un límite de uso. */}
        <p role="alert" className={collapsed ? "sr-only" : "px-2 pb-1 text-xs text-[var(--t3)]"}>{t("forms:folders.menuLoadError")}</p>
        <button type="button" title={titleOf(failure)} disabled={wait.isRunning} onClick={retry} className={cn(rowClass(), "disabled:opacity-60")}>
          <RotateCcw className="size-4.5 shrink-0" aria-hidden="true" />
          <span className={labelClass}>{wait.label ?? (collapsed ? failure : t("common:actions.retry"))}</span>
        </button>
      </div>
    );
  }
  if (!menu || (!menu.canManageFolders && menu.folders.length === 0)) return null;

  return (
    <>
      <ul aria-label={t("forms:folders.section")} className={menuListClass}>
        {menu.folders.map((folder) => {
          const open = activePanelId === folder.id;
          return (
            <li key={folder.id} className={sidebarItemClass}>
              <button type="button" aria-expanded={open} title={titleOf(folder.name)} onClick={(event) => onTogglePanel(folder.id, event.currentTarget)}
                className={rowClass(open)}>
                <Emoji emoji={folder.icon} className="size-4.5 shrink-0" />
                <span className={labelClass}>{folder.name}</span>
                {collapsed ? null : <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
        {menu.folders.length === 0 && !collapsed ? (
          <li className={cn(sidebarItemClass, "text-xs text-[var(--t3)]")}><span className="px-2">{t("forms:folders.menuEmpty")}</span></li>
        ) : null}
        {menu.canManageFolders ? (
          <li className={sidebarItemClass}>
            <button type="button" title={titleOf(t("forms:folders.new"))} onClick={(event) => setCreator(event.currentTarget)} className={rowClass()}>
              <Plus className="size-4.5 shrink-0" aria-hidden="true" />
              <span className={labelClass}>{t("forms:folders.new")}</span>
            </button>
          </li>
        ) : null}
      </ul>
      {creator ? (
        <FolderFormDialog mode="create" returnFocusTo={creator} onCreated={(created) => onTogglePanel(created.id, creator)} onClose={() => setCreator(null)} />
      ) : null}
    </>
  );
}
