import type { QueryClient } from "@tanstack/react-query";
import { fetchForm, formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import type { FormDetailResponse } from "../api/types";

// La ficha de un formulario vive en la caché de `formQueryKey(id)`, la única copia que leen el editor y su encabezado. Su
// `version` es opaca (formularios.md): se compara solo por igualdad, nunca por mayor o menor.

function listChanged(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
}

/**
 * Una relectura de fondo sobre la ficha de la caché. Con la misma versión, la ficha entera, con la publicación al día. Con
 * otra, solo lo que no depende del borrador: la publicación, la versión activa, el bloqueo del prefijo, la baja y el retiro
 * de sus Flows (E17: dar de baja no cambia la versión del borrador) y lo que la persona puede hacer. Esa relectura pudo
 * salir antes de un guardado propio, y la versión no dice cuál de las dos es más nueva.
 */
function withRead(cached: FormDetailResponse | undefined, read: FormDetailResponse): FormDetailResponse {
  if (!cached || cached.version === read.version) return read;
  const { prefixLocked, activeVersion, publication, deactivated, retirement, canManage, canPublish, hasConnectedNumber } = read;
  return { ...cached, prefixLocked, activeVersion, publication, deactivated, retirement, canManage, canPublish, hasConnectedNumber, whatsAppConnected: read.whatsAppConnected };
}

/** La ficha que eligió la persona («Ver lo nuevo», «Usar lo guardado», «Conservar mis cambios») reemplaza a la de la caché. */
export function putFormInCache(queryClient: QueryClient, fresh: FormDetailResponse): void {
  queryClient.setQueryData(formQueryKey(fresh.id), fresh);
  listChanged(queryClient);
}

/**
 * El resultado de un guardado propio. Reemplaza a la ficha de la caché si tiene la versión que respondió o una de las que
 * reemplazaron los guardados propios (`replaced`, las versiones de las que partieron). Con otra, es una relectura con el
 * cambio de otra persona, que guardó después: queda, y el próximo guardado responde 409.
 */
export function putSavedFormInCache(queryClient: QueryClient, saved: FormDetailResponse, replaced: ReadonlySet<number>): void {
  queryClient.setQueryData<FormDetailResponse>(formQueryKey(saved.id), (cached) =>
    !cached || cached.version === saved.version || replaced.has(cached.version) ? saved : cached);
  listChanged(queryClient);
}

/** Una relectura de fondo: la consulta de la publicación o la que sincroniza «Ya se está publicando» (`withRead`). */
export function putFormReadInCache(queryClient: QueryClient, read: FormDetailResponse): void {
  queryClient.setQueryData<FormDetailResponse>(formQueryKey(read.id), (cached) => withRead(cached, read));
  listChanged(queryClient);
}

/** La relectura de fondo como `queryFn` de `formQueryKey(id)`, con la misma regla (`withRead`). */
export async function fetchFormRead(queryClient: QueryClient, id: string, signal?: AbortSignal): Promise<FormDetailResponse> {
  const read = await fetchForm(id, signal);
  return withRead(queryClient.getQueryData<FormDetailResponse>(formQueryKey(id)), read);
}
