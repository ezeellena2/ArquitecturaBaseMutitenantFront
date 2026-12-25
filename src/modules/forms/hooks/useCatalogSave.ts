import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  catalogConflictQueryKey, catalogItemsQueryRoot, catalogQueryKey, catalogsQueryRoot, fetchCatalog, fetchCatalogItems, updateCatalog,
} from "../api/catalogs";
import type {
  FormCatalogFieldIdentity, FormCatalogItemRow, FormCatalogResponse, PagedResultOfFormCatalogItemRow, UpdateFormCatalogRequest,
} from "../api/types";
import { isCatalogConflict } from "../errors";
import { savedItemAfter, type CatalogSentSnapshot } from "../lib/catalogDraft";
import { savedFieldsAfter } from "../lib/catalogFields";
import type { CatalogData } from "./useCatalogData";
import type { CatalogDraft } from "./useCatalogDraft";

/** Lo guardado ahora, para la revisión lado a lado de un 409 (138): la ficha y la página que se ve. */
export interface CatalogConflict {
  readonly fresh: FormCatalogResponse;
  readonly freshItems: readonly FormCatalogItemRow[];
}

/** Lo que suma un catálogo con filtros al guardar: sus filtros y su persona de ejemplo, y cómo quedan para la caché. */
export interface CatalogSaveExtra {
  readonly request: Partial<UpdateFormCatalogRequest>;
  readonly view: Partial<FormCatalogResponse>;
}

/**
 * Guardar un catálogo: «Guardar cambios» manda el `PUT` con la versión de la lectura con la que arrancó el editor y, al
 * entrar, deja lo guardado en la caché de las páginas leídas (la tabla no se vacía ni la pantalla sube, 160). Lo que sigue
 * al guardado va en el `onSuccess` del pedido, así «Reintentar» del aviso termina igual (errores). Un 409 abre la revisión
 * con lo guardado ahora, leído por TanStack Query; si esa lectura falla, el 409 se ve en su cartel de siempre.
 */
export function useCatalogSave(id: string | undefined, data: CatalogData, draft: CatalogDraft) {
  const queryClient = useQueryClient();
  const { saved, itemsQuery } = data;
  // La versión con la que se guarda es la de la lectura con la que arrancó el editor, que se arma con la ficha ya leída
  // (`SavedCatalogEditor`); una relectura no la cambia (concurrencia). Después de guardar o de «Ver lo nuevo», la nueva.
  const [version, setVersion] = useState<number | undefined>(saved?.version);
  const [saveError, setSaveError] = useState<unknown>(undefined);
  // Sube con cada guardado que no entró, lo haya frenado la pantalla o el servidor: la ficha lleva a la pestaña del error.
  const [rejections, setRejections] = useState(0);
  const reject = () => setRejections((round) => round + 1);
  // La revisión de un 409: abierta o no, y su vuelta, que sube con cada 409 así cada uno lee de nuevo lo guardado ahora.
  const [conflictRound, setConflictRound] = useState(0);
  const [conflictOpen, setConflictOpen] = useState(false);

  const conflictQuery = useQuery({
    queryKey: catalogConflictQueryKey(id ?? "", conflictRound, itemsQuery),
    queryFn: async ({ signal }): Promise<CatalogConflict> => {
      const [fresh, freshItems] = await Promise.all([fetchCatalog(id!, signal), fetchCatalogItems(id!, itemsQuery, signal)]);
      return { fresh, freshItems: freshItems.items };
    },
    enabled: Boolean(id) && conflictOpen,
    staleTime: Infinity,
    gcTime: 0,
    // Si no se puede leer, lo dice el cartel del 409 (`conflictUnreadable`), no un aviso aparte.
    meta: { silent: true },
  });

  // «Guardar cambios» y «Dar de baja» o «Reactivar» son el mismo `PUT` (C3); cada uno con su pedido, para su «Guardando…».
  const update = useMutation({ mutationFn: (request: UpdateFormCatalogRequest) => updateCatalog(id!, request) });
  const activation = useMutation({ mutationFn: (request: UpdateFormCatalogRequest) => updateCatalog(id!, request) });

  // Después de guardar: lo guardado pasa a la caché de la ficha y de cada página o búsqueda leída, no solo de la que se ve: lo
  // cambiado en otra página o antes de buscar se ve con su valor nuevo al volver, sin pasar por el viejo mientras se relee.
  // Desde la E13, también los campos (con el id que respondió el servidor para cada nuevo) y «En WhatsApp», hasta que la
  // relectura traiga lo demás (los valores contados y lo que no entra).
  function keepSavedInView(request: UpdateFormCatalogRequest, nextVersion: number, view: Partial<FormCatalogResponse>,
    sent: CatalogSentSnapshot, identities: readonly FormCatalogFieldIdentity[] = [], fields = draft.fields) {
    if (!saved) return;
    const sourceName = (sourceId: string | null) => fields.fields.find((field) => field.sourceCatalogId === sourceId)?.sourceCatalogName ?? null;
    queryClient.setQueryData<FormCatalogResponse>(catalogQueryKey(saved.id), (previous) => {
      const base = previous ?? saved;
      return {
        ...base, name: request.name ?? base.name, description: request.description ?? null, isActive: request.isActive ?? base.isActive,
        version: nextVersion,
        ...(request.fields ? { fields: savedFieldsAfter(request.fields, identities, base.fields, sourceName) } : {}),
        ...(request.presentation ? { presentation: { title: [...(request.presentation.title ?? [])], description: [...(request.presentation.description ?? [])] } } : {}),
        ...view,
      };
    });
    queryClient.setQueriesData<PagedResultOfFormCatalogItemRow>({ queryKey: catalogItemsQueryRoot(saved.id) }, (current) => current && {
      ...current,
      items: current.items.filter((row) => !sent.deletes.has(row.id))
        .map((row) => savedItemAfter(row, sent.inputsByKey.get(row.id), sent.positions[row.id] ?? row.position)),
    });
  }

  /**
   * El `PUT` con lo pendiente y el `isActive` que corresponde. `false` si no salió (falta el nombre o un valor no se puede
   * leer: queda marcado en su campo). `onSaved` recibe la versión que respondió, también si entró con «Reintentar».
   */
  function send(mutation: typeof update, isActive: boolean, extra: CatalogSaveExtra | undefined, onSaved?: (version: number) => void,
    onSettled?: () => void): boolean {
    if (!saved || update.isPending || activation.isPending) return false;
    setSaveError(undefined);
    if (!draft.attempt()) { reject(); return false; }
    const request = draft.buildRequest(version, isActive, extra?.request);
    if (!request) { reject(); return false; }
    // Lo que se ve al mandar: al responder 2xx se saca solo esto y se conserva lo escrito mientras se guardaba (KAN-152).
    const sent = draft.captureSent(request);
    const sentFields = draft.fields;
    mutation.mutate(request, {
      onSuccess: (result) => {
        keepSavedInView(request, result.version, extra?.view ?? {}, sent, result.fieldIdentityMap ?? [], sentFields);
        setVersion(result.version);
        draft.commitSaved(sent, result);
        void queryClient.invalidateQueries({ queryKey: catalogsQueryRoot });
        onSaved?.(result.version);
      },
      onError: (error) => {
        setSaveError(error);
        draft.applyServerErrors(error);
        reject();
        if (isCatalogConflict(error)) {
          setConflictRound((round) => round + 1);
          setConflictOpen(true);
        }
      },
      onSettled,
    });
    return true;
  }

  /** «Guardar cambios». Un catálogo con filtros suma `extra`. */
  function save(extra?: CatalogSaveExtra, onSaved?: (version: number) => void) {
    send(update, saved?.isActive ?? true, extra, onSaved);
  }

  /**
   * «Dar de baja» o «Reactivar» el catálogo, desde el ⋮ de la banda (209): el mismo guardado, con lo pendiente y su versión,
   * y lo que rechaza va donde va lo de guardar. `false` si no salió.
   */
  function setCatalogActive(isActive: boolean, extra: CatalogSaveExtra | undefined, onSaved?: (version: number) => void, onSettled?: () => void) {
    return send(activation, isActive, extra, onSaved, onSettled);
  }

  /** Un rechazo del `POST` de un catálogo nuevo: cada error en su campo. */
  function rejected(error: unknown) {
    setSaveError(error);
    draft.applyServerErrors(error);
  }

  function resetDraft(nextVersion?: number) {
    draft.reset();
    setSaveError(undefined);
    const target = nextVersion ?? saved?.version;
    if (target !== undefined) setVersion(target);
  }

  function discard(nextVersion?: number) {
    if (update.isPending || activation.isPending) return;
    resetDraft(nextVersion);
  }

  /** «Ver lo nuevo»: relee el catálogo y su página y suelta lo escrito, con la versión nueva; devuelve lo leído. */
  async function seeNew(): Promise<FormCatalogResponse | undefined> {
    if (!id) return undefined;
    setConflictOpen(false);
    await queryClient.invalidateQueries({ queryKey: catalogQueryKey(id) });
    const fresh = await queryClient.fetchQuery({ queryKey: catalogQueryKey(id), queryFn: ({ signal }) => fetchCatalog(id, signal) });
    resetDraft(fresh.version);
    return fresh;
  }

  return {
    save,
    saving: update.isPending,
    saveError,
    rejections,
    rejected,
    discard,
    conflict: conflictOpen ? conflictQuery.data ?? null : null,
    /** Lo guardado ahora no se pudo leer: el 409 va en el cartel de siempre, con «Ver lo nuevo» y «Seguir editando». */
    conflictUnreadable: conflictOpen && conflictQuery.isError,
    seeNew,
    /** «Seguir editando»: cierra la revisión y limpia el conflicto, conservando lo escrito y la versión de la que partió. */
    continueEditing: () => {
      setConflictOpen(false);
      setSaveError(undefined);
    },
    setCatalogActive,
    activating: activation.isPending,
  };
}
