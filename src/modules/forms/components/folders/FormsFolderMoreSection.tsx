import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { GroupTitle, SettingsGroup, SettingsItem } from "@/shared/ui/app/SettingsGroup";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Emoji } from "@/shared/ui/Emoji";
import { IconButton } from "@/shared/ui/IconButton";
import { MoreVerticalIcon } from "@/shared/ui/icons";
import type { RowAction } from "@/shared/ui/RowActions";
import type { FormFolderMenuRootItem } from "../../api/types";
import { FolderReadFailure } from "./FolderDialogParts";
import { FolderFormDialog } from "./FolderFormDialog";
import { FolderPanelContent } from "./FolderPanelContent";
import { managedFolder, useFolderActions, type ManagedFolder } from "./useFolderActions";
import { useFolderMenu, useFolderPanel } from "./useFolders";

type FolderHeading = Pick<FormFolderMenuRootItem, "id" | "name" | "icon">;

/** Las acciones de una carpeta dentro de su propia hoja. Las comunes (`PhoneActionsSheet`) abren otra, que quedaría encima. */
function FolderActionsMenu({ label, actions, onSelect }: {
  readonly label: string;
  readonly actions: readonly RowAction[];
  readonly onSelect: (action: RowAction) => void;
}) {
  return (
    <div role="menu" aria-label={label} className="flex min-h-0 flex-col overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {actions.map((action, index) => (
        <Button key={action.label} type="button" role="menuitem" variant="icon" autoFocus={index === 0} disabledReason={action.disabledReason}
          onClick={() => onSelect(action)}
          className={cn("h-auto min-h-13.5 w-full justify-start rounded-none border-0 border-t border-[var(--borde)] px-5 text-left text-[1.03125rem] font-normal whitespace-normal first:border-t-0 focus-visible:ring-2 focus-visible:ring-[var(--foco)] focus-visible:ring-inset aria-disabled:opacity-100",
            action.destructive && "border-t-8 border-[var(--s2)]",
            action.disabledReason ? "text-[var(--t3)] hover:text-[var(--t3)]"
              : action.destructive ? "text-[var(--peligro)] hover:text-[var(--peligro)]" : "text-[var(--t1)]")}>
          {action.label}
        </Button>
      ))}
    </div>
  );
}

/**
 * La hoja de una carpeta raíz en el teléfono. El ⋮ cambia su vista a las acciones y la que se elige la reemplaza por su
 * diálogo, así nunca hay dos a la vez. Al terminar se vuelve acá, salvo que la carpeta se haya borrado o ya no sea raíz.
 */
function FolderSheet({ heading, onClose }: { readonly heading: FolderHeading; readonly onClose: () => void }) {
  const { t } = useTranslation(["forms", "common"]);
  const reading = useFolderPanel(heading.id);
  const { actionsOf, addForms, dialog } = useFolderActions(onClose);
  // La carpeta de las acciones: al volver, su ⋮ recupera el foco.
  const [acted, setActed] = useState<{ readonly id: string; readonly choosing: boolean } | null>(null);
  if (dialog) return dialog;

  const { folder } = reading;
  const managed = folder?.canManage ? [managedFolder(folder), ...folder.subfolders.map((sub) => managedFolder(sub, folder))] : [];
  const choosing = acted?.choosing ? managed.find((target) => target.id === acted.id) : undefined;
  const title = choosing ?? folder ?? heading;
  const back = () => setActed((current) => current && { ...current, choosing: false });
  const menuLabel = (target: ManagedFolder) => t("forms:folders.moreActions", { name: target.name });
  const renderMenu = (target: ManagedFolder) => (
    <IconButton label={menuLabel(target)} aria-haspopup="menu" autoFocus={acted?.id === target.id}
      onClick={() => setActed({ id: target.id, choosing: true })} className="size-11 rounded-full text-[var(--t1)]">
      <MoreVerticalIcon className="size-5" />
    </IconButton>
  );

  return (
    <Dialog open onOpenChange={(open) => { if (!open) (choosing ? back : onClose)(); }}>
      {/* El encabezado queda a la vista: con muchos formularios se desplaza solo la lista. */}
      <DialogContent aria-describedby={undefined} onInteractOutside={choosing ? back : undefined}
        className="grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden">
        <DialogHeader className="flex-row items-start justify-start">
          <DialogTitle className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
            <Emoji emoji={title.icon} className="size-5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">{title.name}</span>
          </DialogTitle>
          {managed[0] && !choosing ? renderMenu(managed[0]) : null}
        </DialogHeader>
        {choosing ? (
          <FolderActionsMenu label={menuLabel(choosing)} actions={actionsOf(choosing)} onSelect={(action) => { back(); action.onSelect(null); }} />
        ) : (
          <DialogBody className="overflow-y-auto px-0 pt-0 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <FolderPanelContent reading={reading} renderMenu={renderMenu} onOpenForm={onClose} onOpenList={onClose} onClose={onClose}
              onAddForms={(target) => { setActed({ id: target.id, choosing: false }); addForms(target, null); }} />
          </DialogBody>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Las carpetas en «Más», en el teléfono (M-CM1, E26). Tocar una abre su hoja. */
export function FormsFolderMoreSection() {
  const { t } = useTranslation(["forms", "common"]);
  const { menu, error, retry } = useFolderMenu();
  const [heading, setHeading] = useState<FolderHeading | null>(null);
  const [creating, setCreating] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  // Al irse la hoja, también si la carpeta se borró desde su diálogo, el foco vuelve a la fila que la abrió.
  useEffect(() => {
    if (heading === null) opener.current?.focus();
  }, [heading]);
  const rememberOpener = () => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; };

  const list = error || (menu && (menu.canManageFolders || menu.folders.length > 0)) ? (
    <div>
      <GroupTitle>{t("forms:folders.section")}</GroupTitle>
      <SettingsGroup label={t("forms:folders.section")}>
        {error ? (
          <li className="flex flex-col gap-2 px-4 py-3.5 text-[var(--t2)]">
            <p>{t("forms:folders.menuLoadError")}</p>
            <FolderReadFailure error={error} onRetry={retry} />
          </li>
        ) : null}
        {menu?.folders.map((folder) => (
          <SettingsItem
            key={folder.id}
            title={folder.name}
            leading={<Emoji emoji={folder.icon} className="size-5 shrink-0" />}
            onClick={() => { rememberOpener(); setHeading(folder); }}
          />
        ))}
        {menu?.folders.length === 0 ? <SettingsItem title={<span className="text-[var(--t3)]">{t("forms:folders.menuEmpty")}</span>} /> : null}
        {menu?.canManageFolders ? (
          <SettingsItem
            title={t("forms:folders.new")}
            leading={<Plus className="size-5 shrink-0 text-[var(--marca-tx)]" aria-hidden="true" />}
            onClick={() => { rememberOpener(); setCreating(true); }}
          />
        ) : null}
      </SettingsGroup>
    </div>
  ) : null;

  // La hoja abierta no depende de la lista: si alguien borra la única carpeta que se veía, lo dice ella.
  return (
    <>
      {list}
      {heading ? <FolderSheet heading={heading} onClose={() => setHeading(null)} /> : null}
      {creating ? <FolderFormDialog mode="create" onCreated={setHeading} onClose={() => setCreating(false)} /> : null}
    </>
  );
}
