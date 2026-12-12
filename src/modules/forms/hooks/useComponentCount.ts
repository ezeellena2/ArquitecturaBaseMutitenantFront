import { useQuery } from "@tanstack/react-query";
import { checkFormPublication, formPublicationCheckQueryKey } from "../api/forms";
import type { FormDetailResponse } from "../api/types";

/**
 * Con menos preguntas y títulos, ninguna pantalla se acerca a 50 componentes: cada pregunta suma a lo sumo cuatro (ella y
 * tres «Mostrar si» anidados), y el aviso aparece desde 45.
 */
export const componentCountMinimumItems = 10;

type CountedForm = Pick<FormDetailResponse, "id" | "version" | "canPublish" | "questions" | "titles" | "whatsAppConnected">;

/**
 * Los componentes de la pantalla más cargada de WhatsApp, como los cuenta el servidor al comprobar la publicación. Se piden
 * una vez por versión guardada del borrador, así el número sigue a cada guardado sin repetir en el front cómo se arma el Flow.
 */
export function useComponentCount(form: CountedForm, appOnly: boolean): number | undefined {
  const enabled = !appOnly && form.whatsAppConnected !== false && form.canPublish
    && form.questions.length + form.titles.length >= componentCountMinimumItems;
  return useQuery({
    queryKey: [...formPublicationCheckQueryKey(form.id), "components", form.version],
    queryFn: ({ signal }) => checkFormPublication(form.id, signal),
    enabled,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { silent: true },
    select: (check) => check.componentCount,
  }).data;
}
