import { ChevronDown, MoreHorizontal, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { menuGroupClass, menuListClass, menuRowClass, panelItemClass } from "@/layouts/components/menuRow";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Emoji } from "@/shared/ui/Emoji";
import { ForbiddenState } from "@/shared/ui/ForbiddenPage";
import { Skeleton } from "@/shared/ui/skeleton";
import type { FormFolderMenuFormItem, FormFolderPanelResponse, FormFolderPanelSubfolderItem } from "../../api/types";
import { formPath } from "../../columns";
import { formFolderTargetHref, useFolderRouteState, type FolderRouteState } from "../../lib/folderNavigation";
import { catalogsPath, formEntryPath, formsPath } from "../../registration";
import { CatalogsIcon, FormsIcon } from "../icons";
import { FolderReadFailure } from "./FolderDialogParts";
import { managedFolder, type ManagedFolder } from "./useFolderActions";
import type { FolderPanelReading } from "./useFolders";

/** La raíz o una de sus subcarpetas: las dos traen sus formularios igual. */
type FolderWithForms = FormFolderPanelResponse | FormFolderPanelSubfolderItem;

interface FolderLinks {
  /** Al entrar a un formulario: el panel de la compu sigue abierto y la hoja del teléfono se cierra. */
  readonly onOpenForm?: () => void;
  /** Al ir a un listado, que no lleva el panel de la carpeta (CM3). */
  readonly onOpenList: () => void;
}

export interface FolderPanelContentProps extends FolderLinks {
  readonly reading: FolderPanelReading;
  /** El ⋮ de una subcarpeta: su menú en la compu y otra vista de la misma hoja en el teléfono. */
  readonly renderMenu: (folder: ManagedFolder) => ReactNode;
  readonly onAddForms: (folder: ManagedFolder, trigger: HTMLElement) => void;
  readonly onClose: () => void;
}

// Las filas del panel de la compu, con blancos de 44 y la letra de la app en el teléfono. En la tablet el panel mide 192: con menos
// aire entran enteras palabras como «Mayoristas» o «vacaciones».
const fittedRow = "max-md:min-h-11 max-md:text-[0.96875rem] md:max-lg:gap-1.5 md:max-lg:pr-1 md:max-lg:pl-2";
const rowClass = (active = false) => cn(menuRowClass(active), fittedRow);
const nestedItemClass = "py-1.5 first:pt-0 last:pb-0";
const listPath = (path: string, folderId: string) => `${path}?folder=${encodeURIComponent(folderId)}`;

/** Reconoce la fila del formulario abierto. Si está en dos lugares de la carpeta, es la del lugar donde se abrió, mientras siga ahí. */
function useOpenForm(root: FormFolderPanelResponse): (folder: FolderWithForms, form: FormFolderMenuFormItem) => boolean {
  const { pathname, state } = useLocation();
  // Filtrar o abrir una respuesta cambia la dirección sin repetir de dónde se vino.
  const arrived = (state as FolderRouteState | null | undefined)?.fromFolder;
  const [origin, setOrigin] = useState(arrived);
  if (arrived && arrived !== origin) setOrigin(arrived);

  const isOpen = (form: FormFolderMenuFormItem) => pathname === formPath(form.id) || pathname.startsWith(`${formPath(form.id)}/`);
  const source = origin?.rootId === root.id
    ? [root, ...root.subfolders].find((folder) => folder.id === (origin.subfolderId ?? root.id) && folder.forms.some(isOpen))
    : undefined;
  return (folder, form) => isOpen(form) && (source === undefined || source === folder);
}

function FolderFormRow({ form, active, linkState, onOpenForm }: {
  readonly form: FormFolderMenuFormItem;
  readonly active: boolean;
  readonly linkState: FolderRouteState;
  readonly onOpenForm?: () => void;
}) {
  const { t } = useTranslation("forms");
  return (
    <div className="flex items-center gap-1 md:max-lg:gap-0">
      <Link to={formFolderTargetHref(form)} state={linkState} onClick={onOpenForm} aria-current={active ? "page" : undefined}
        className={cn(rowClass(active), "min-w-0 flex-1")}>
        <FormsIcon className="size-4.5 shrink-0" />
        <span className="min-w-0 flex-1">{form.name}</span>
      </Link>
      {/* Quien solo carga ya entra a la carga por el nombre. */}
      {form.canAddRecord && form.openTarget !== "Entry" ? (
        <Link to={formEntryPath(form.id)} state={linkState} onClick={onOpenForm}
          aria-label={t("folders.addRecord", { name: form.name })} title={t("folders.addRecord", { name: form.name })}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-[0.5rem] text-[var(--t2)] hover:bg-[var(--lado-hover)] hover:text-[var(--marca-tx)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:size-11">
          <Plus className="size-4 max-md:size-5" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

/** Los formularios de la raíz o de una subcarpeta y, si no entran todos, el listado filtrado por ella. */
function FolderFormItems({ folder, isOpen, linkState, itemClass, onOpenForm, onOpenList }: FolderLinks & {
  readonly folder: FolderWithForms;
  readonly isOpen: ReturnType<typeof useOpenForm>;
  readonly linkState: FolderRouteState;
  readonly itemClass: string;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  return (
    <>
      {folder.forms.map((form) => (
        <li key={form.id} className={itemClass}>
          <FolderFormRow form={form} active={isOpen(folder, form)} linkState={linkState} onOpenForm={onOpenForm} />
        </li>
      ))}
      {folder.hasMoreForms ? (
        <li className={itemClass}>
          <Link to={listPath(formsPath, folder.id)} onClick={onOpenList} className={rowClass()}>
            <MoreHorizontal className="size-4.5 shrink-0" aria-hidden="true" />
            {t("folders.allFormsLink", countOf(format, folder.totalFormCount))}
          </Link>
        </li>
      ) : null}
    </>
  );
}

function AddFormsRow({ label, onAdd }: { readonly label?: string; readonly onAdd: (trigger: HTMLElement) => void }) {
  const { t } = useTranslation("forms");
  return (
    <button type="button" aria-label={label} onClick={(event) => onAdd(event.currentTarget)} className={cn(rowClass(), "w-full text-left")}>
      <Plus className="size-4.5 shrink-0" aria-hidden="true" />
      {t("folders.addForms")}
    </button>
  );
}

function FolderContents({ root, renderMenu, onAddForms, onOpenForm, onOpenList }: Omit<FolderPanelContentProps, "reading" | "onClose"> & {
  readonly root: FormFolderPanelResponse;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const isOpen = useOpenForm(root);
  const routeState = useFolderRouteState();
  const [folded, setFolded] = useState<Readonly<Record<string, boolean>>>({});
  const place = { rootId: root.id, rootName: root.name };
  const catalogs = root.catalogCount ?? 0;
  return (
    <>
      {root.forms.length === 0 && root.subfolders.length === 0 && catalogs === 0 ? (
        <p className="px-5.5 pt-4 pb-2 text-sm text-[var(--t2)] wrap-anywhere">{t("folders.panelEmpty", { name: root.name })}</p>
      ) : null}
      <ul className={menuListClass}>
        <FolderFormItems folder={root} isOpen={isOpen} linkState={routeState(place)} itemClass={panelItemClass}
          onOpenForm={onOpenForm} onOpenList={onOpenList} />
        {root.subfolders.map((sub) => {
          const unfolded = !folded[sub.id];
          const subfolder = managedFolder(sub, root);
          return (
            <li key={sub.id} className={panelItemClass}>
              <div className="flex items-center">
                <button type="button" aria-expanded={unfolded} onClick={() => setFolded((current) => ({ ...current, [sub.id]: unfolded }))}
                  className={cn(menuGroupClass, fittedRow, "min-w-0 flex-1 pr-1 text-left")}>
                  <Emoji emoji={sub.icon} className="size-4.5 shrink-0" />
                  <span className="min-w-0 flex-1">{sub.name}</span>
                  <ChevronDown aria-hidden="true" className={cn("size-3.5 text-[var(--t3)]", !unfolded && "-rotate-90")} />
                </button>
                {root.canManage ? renderMenu(subfolder) : null}
              </div>
              {unfolded && (sub.forms.length > 0 || root.canManage) ? (
                <ul className={cn(menuListClass, "mt-2 ml-4.5 border-l border-[var(--lado-guia)] pl-2.5 md:max-lg:ml-2.5 md:max-lg:pl-1")}>
                  <FolderFormItems folder={sub} isOpen={isOpen} linkState={routeState({ ...place, subfolderId: sub.id, subfolderName: sub.name })}
                    itemClass={nestedItemClass} onOpenForm={onOpenForm} onOpenList={onOpenList} />
                  {sub.forms.length === 0 ? (
                    <li className={nestedItemClass}>
                      <AddFormsRow label={t("folders.addFormsTo", { name: sub.name })} onAdd={(trigger) => onAddForms(subfolder, trigger)} />
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </li>
          );
        })}
        {catalogs > 0 ? (
          <li className={panelItemClass}>
            <Link to={listPath(catalogsPath, root.id)} onClick={onOpenList} className={rowClass()}>
              <CatalogsIcon className="size-4.5 shrink-0" />
              {t("folders.catalogsLink", countOf(format, catalogs))}
            </Link>
          </li>
        ) : null}
        {root.canManage ? (
          <li className={panelItemClass}><AddFormsRow onAdd={(trigger) => onAddForms(managedFolder(root), trigger)} /></li>
        ) : null}
      </ul>
    </>
  );
}

/**
 * Lo que hay en una carpeta raíz (CM1, CM5 y CM6): sus formularios, sus subcarpetas plegables, sus catálogos y «Agregar
 * formularios». Es lo mismo en el panel de la compu y en la hoja del teléfono, con la carga, el error y lo que ya no está.
 */
export function FolderPanelContent({ reading, onClose, ...contents }: FolderPanelContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  if (reading.folder) return <FolderContents root={reading.folder} {...contents} />;
  if (reading.withdrawn === "forbidden") return <ForbiddenState />;
  if (reading.withdrawn === "gone") {
    return (
      <div role="status" className="flex flex-col items-start gap-2 px-5.5 py-4 text-sm text-[var(--t2)]">
        <p>{t("forms:folders.notInMenu")}</p>
        <Button type="button" variant="outline" size="sm" className="max-md:h-11" onClick={onClose}>{t("common:actions.close")}</Button>
      </div>
    );
  }
  if (reading.error) {
    return (
      <div className="flex flex-col gap-2 px-5.5 py-4 text-sm text-[var(--t2)]">
        <p>{t("forms:folders.loadError")}</p>
        <FolderReadFailure error={reading.error} onRetry={reading.retry} />
      </div>
    );
  }
  return (
    <div role="status" aria-label={t("common:states.loading")} className="flex flex-col gap-2 px-5.5 py-4">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-5/6" />
      <Skeleton className="h-8 w-4/6" />
    </div>
  );
}
