import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { ApiError } from "@/shared/api/ApiError";
import { publishAccessError } from "@/shared/api/accessErrorStore";
import { isNotFoundError } from "@/shared/api/errorMessage";
import {
  fetchFormRecord,
  fetchFormRecordNavigation,
  formRecordDetailQueryKey,
  formRecordNavigationQueryKey,
  formRecordsByFormQueryRoot,
} from "../api/records";
import type { FormRecordFiltersRequest, FormRecordNavigationRequest, SearchFormRecordsRequest } from "../api/types";
import { clearFormRecordState } from "../lib/recordFilters";

export interface RecordReadingInput {
  readonly scopeKey: string;
  readonly formId: string;
  readonly recordId: string | null;
  readonly apiSort: Pick<SearchFormRecordsRequest, "sort" | "sortFieldId" | "sortCatalogFieldId">;
  readonly apiFilters: FormRecordFiltersRequest | undefined;
  /**
   * Si ya se puede ubicar la respuesta. La pantalla completa espera las columnas del formulario, que traducen el orden de
   * la dirección (`field:<id>`) al del contrato: sin ellas, la anterior y la siguiente saldrían de otro orden.
   */
  readonly navigationReady?: boolean;
}

/**
 * La lectura de una respuesta, para la vista rápida y la pantalla completa (E15): el detalle en la versión con que se
 * cargó (266) y dónde va con los filtros y el orden de la planilla (la anterior, la siguiente y «2 de 4»), que viajan
 * solo en el cuerpo del pedido, nunca en la dirección.
 * - Lo que llega tarde de otra respuesta no se muestra: el detalle vale solo si es el de `recordId`.
 * - Un 404 del detalle la da por no encontrada aunque estuviera leída de antes.
 * - Un 403 retira todo, como la planilla: borra lo privado en memoria, saca las consultas del formulario y lo publica.
 * - Si falla dónde va, la respuesta leída queda a la vista: `navigationError` va aparte de `loadError`, con su
 *   `retryNavigation`.
 */
export function useRecordReading({ scopeKey, formId, recordId, apiSort, apiFilters, navigationReady = true }: RecordReadingInput) {
  const queryClient = useQueryClient();
  const enabled = Boolean(formId && recordId);

  const detailQuery = useQuery({
    queryKey: formRecordDetailQueryKey(formId, recordId ?? ""),
    queryFn: ({ signal }) => fetchFormRecord(formId, recordId ?? "", signal),
    enabled,
    meta: { silent: true },
  });

  const navigationRequest = useMemo<FormRecordNavigationRequest>(
    () => ({ ...apiSort, ...(apiFilters ? { filters: apiFilters } : {}) }),
    [apiSort, apiFilters],
  );

  const navigationQuery = useQuery({
    queryKey: formRecordNavigationQueryKey(formId, recordId ?? "", navigationRequest),
    queryFn: ({ signal }) => fetchFormRecordNavigation(formId, recordId ?? "", navigationRequest, signal),
    enabled: enabled && navigationReady,
    meta: { silent: true },
  });

  const forbiddenError = [detailQuery.error, navigationQuery.error].find(
    (error): error is ApiError => error instanceof ApiError && error.status === 403,
  );

  useEffect(() => {
    if (!forbiddenError || !formId) return;
    clearFormRecordState(scopeKey, formId);
    queryClient.removeQueries({ queryKey: formRecordsByFormQueryRoot(formId) });
    publishAccessError(forbiddenError);
  }, [forbiddenError, scopeKey, formId, queryClient]);

  const loaded = detailQuery.data;
  const loadedId: unknown = loaded?.id;
  // Un 404 al volver a leerla la da por faltante aunque haya quedado leída de antes: lo que el servicio ya no devuelve
  // no sigue a la vista. Un 404 solo de dónde va es otra cosa (`navigationError`) y no la esconde.
  const missing = isNotFoundError(detailQuery.error);
  const detail = !missing && recordId && typeof loadedId === "string" && loadedId.toLowerCase() === recordId.toLowerCase() ? loaded : undefined;
  // Lo que no es la respuesta pedida (una dirección escrita a mano que cae en otra ruta, como `?respuesta=columns`) se
  // lee como no encontrada y no queda cargando.
  const notFound = !detail && (missing || loaded !== undefined);
  const navigation = forbiddenError ? undefined : navigationQuery.data;

  return {
    detail,
    navigation,
    previousId: navigation?.previousId ?? null,
    nextId: navigation?.nextId ?? null,
    forbidden: forbiddenError !== undefined,
    notFound,
    loadError: !detail && !notFound && !forbiddenError ? detailQuery.error : null,
    retry: () => {
      void detailQuery.refetch();
      void navigationQuery.refetch();
    },
    // Con la respuesta a la vista, si no se pudo ubicar en la lista, ↑ ↓ se apagan y al lado va el aviso con «Reintentar».
    // Un 404 es una respuesta que los filtros dejan afuera: no tiene anterior ni siguiente, y reintentar no cambiaría nada.
    navigationError: detail && !navigation && !forbiddenError && !isNotFoundError(navigationQuery.error) ? navigationQuery.error : null,
    retryNavigation: () => {
      void navigationQuery.refetch();
    },
  };
}

/**
 * ↑ y ↓ del teclado recorren las respuestas mientras la vista rápida está abierta, salvo donde la flecha ya es de otro: un
 * campo, una lista, un menú, un desplegable o un diálogo encima.
 */
export function useRecordArrowKeys(
  enabled: boolean,
  previousId: string | null,
  nextId: string | null,
  onSelect: (recordId: string) => void,
): void {
  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (ownsArrowKeys(event.target)) return;
      const target = event.key === "ArrowUp" ? previousId : event.key === "ArrowDown" ? nextId : null;
      if (!target) return;
      event.preventDefault();
      onSelect(target);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [enabled, previousId, nextId, onSelect]);
}

function ownsArrowKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(
    "input, textarea, select, [contenteditable='true'], [role='listbox'], [role='menu'], [role='combobox'], [aria-modal='true'], [data-radix-popper-content-wrapper]",
  ) !== null;
}
