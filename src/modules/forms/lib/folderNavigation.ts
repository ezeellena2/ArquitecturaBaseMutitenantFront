/** Qué pantalla abre un formulario desde una carpeta y cómo esa pantalla recuerda de cuál se vino. */
import type { QueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useLocation } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useBreadcrumbTrail, type BreadcrumbTrailItem } from "@/shared/hooks/useBreadcrumbLeaf";
import { activeOrganization } from "@/tenancy/access";
import { catalogsQueryRoot } from "../api/catalogs";
import { formFoldersQueryRoot } from "../api/folders";
import { formsDefinitionsQueryRoot } from "../api/forms";
import type { FormFolderMenuFormItem } from "../api/types";
import { formPath } from "../columns";
import { useCurrentFolderNames } from "../components/folders/useFolders";
import { formApprovalQueuePath, formEntryPath, formRecordsPath } from "../registration";

export interface FolderBreadcrumbContext {
  /** La organización donde se armó: el historial del navegador sigue vivo al cambiar de organización. */
  readonly organizationId: string | null;
  readonly rootId: string;
  readonly rootName: string;
  readonly subfolderId?: string;
  readonly subfolderName?: string;
}

export interface FolderRouteState {
  readonly fromFolder?: FolderBreadcrumbContext;
}

/** Ruta principal al abrir un formulario desde el panel de carpetas (CM5). */
export function formFolderTargetHref(form: Pick<FormFolderMenuFormItem, "id" | "openTarget">): string {
  switch (form.openTarget) {
    case "Records":
      return formRecordsPath(form.id);
    case "Approvals":
      return formApprovalQueuePath(form.id);
    case "Entry":
      return formEntryPath(form.id);
    case "Design":
    default:
      return formPath(form.id);
  }
}

/** Arma el estado de la ruta («vengo de esta carpeta») con la organización activa, para el panel y la hoja del teléfono. */
export function useFolderRouteState(): (folder: Omit<FolderBreadcrumbContext, "organizationId">) => FolderRouteState {
  const { data: user } = useCurrentUser();
  const organizationId = activeOrganization(user)?.id ?? null;
  return useCallback((folder) => ({ fromFolder: { ...folder, organizationId } }), [organizationId]);
}

/**
 * Aplica migas contextuales `Inicio / <Carpeta> [/ <Subcarpeta>] / <Formulario>` si se entró desde el menú de carpetas. Va en la
 * pantalla dueña de la ruta y las recuerda mientras siga montada: filtrar, abrir una respuesta o pasar a la carga cambia la
 * dirección sin repetir de dónde se vino.
 */
export function useFolderBreadcrumb(): FolderRouteState | undefined {
  const { state } = useLocation();
  const { data: user } = useCurrentUser();
  const arrived = (state as FolderRouteState | null | undefined)?.fromFolder;
  const [origin, setOrigin] = useState(arrived);
  if (arrived && arrived !== origin) setOrigin(arrived);
  // «Atrás» después de cambiar de organización trae el estado de la anterior: sus nombres no se muestran en esta.
  const context = origin && user && origin.organizationId === (activeOrganization(user)?.id ?? null) ? origin : undefined;
  // El nombre guardado vale hasta la primera lectura: después puede haber cambiado, o la carpeta ya no estar en el menú.
  const current = useCurrentFolderNames(context?.rootId ?? "", context?.subfolderId);
  const root = current.root === undefined ? context?.rootName : current.root;
  const subfolder = context?.subfolderId && (current.subfolder === undefined ? context.subfolderName : current.subfolder);
  const items: BreadcrumbTrailItem[] | undefined = context && root
    ? [{ label: root }, ...(subfolder ? [{ label: subfolder }] : [])]
    : undefined;
  useBreadcrumbTrail(items);
  return context && root ? { fromFolder: context } : undefined;
}

/** Invalida menú, paneles, selectores y badges de carpetas en formularios y catálogos. */
export function invalidateFolderCaches(client: QueryClient): Promise<void[]> {
  return Promise.all([
    client.invalidateQueries({ queryKey: formFoldersQueryRoot }),
    client.invalidateQueries({ queryKey: formsDefinitionsQueryRoot }),
    client.invalidateQueries({ queryKey: catalogsQueryRoot }),
  ]);
}
