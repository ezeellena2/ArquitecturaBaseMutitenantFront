import type { QueryClient } from "@tanstack/react-query";
import { formQueryKey, formsDefinitionsQueryRoot } from "../api/forms";
import type { FormDetailResponse } from "../api/types";

/**
 * Pone la ficha de un formulario en la caché, la única copia que leen el editor y su encabezado, sin bajarla nunca de
 * versión: una respuesta que llega tarde (un guardado anterior, una consulta lenta de la publicación) no pisa una ficha más
 * nueva. Con la misma versión manda la que llega, que trae la publicación al día. La lista de formularios se vuelve a leer.
 */
export function putFormInCache(queryClient: QueryClient, fresh: FormDetailResponse): void {
  queryClient.setQueryData<FormDetailResponse>(formQueryKey(fresh.id), (cached) =>
    cached && cached.version > fresh.version ? cached : fresh);
  void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
}
