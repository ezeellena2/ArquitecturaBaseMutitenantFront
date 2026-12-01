import { useQueries, useQuery, type QueryKey, type QueryMeta, type UseQueryOptions } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { isRateLimitError } from "@/shared/api/errorMessage";
import type { PageSize } from "@/shared/api/pageSizes";

/** Tamaño fijo por página para acumular chats y mensajes sin tope en 100 (KAN-28). */
export const chatPageSize: PageSize = 50;

/**
 * Combina páginas ordenadas (de la 1 en adelante) quitando duplicados por `id`.
 * Si llegan mensajes o chats nuevos entre páginas y corren el desplazamiento, prevalece la primera aparición (página más reciente).
 */
export function mergeUniqueById<T extends { readonly id: string }>(pages: readonly (readonly T[])[]): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const items of pages) {
    for (const item of items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

interface PagedAccumulationOptions<TData, TItem extends { readonly id: string }> {
  /** Identifica el conjunto actual (bandeja, filtros, búsqueda o conversación): si cambia, vuelve a 1 página. */
  readonly resetKey: string;
  readonly pageSize?: PageSize;
  readonly queryKey: (page: number, pageSize: PageSize) => QueryKey;
  readonly queryFn: (page: number, pageSize: PageSize, signal: AbortSignal) => Promise<TData>;
  readonly selectItems: (data: TData) => readonly TItem[];
  readonly hasNext: (data: TData) => boolean;
  readonly enabled?: boolean;
  readonly refetchInterval?: number | false;
  readonly refetchIntervalInBackground?: boolean;
  /** Solo la página 1 puede mostrar datos anteriores mientras cambian los filtros. */
  readonly placeholderData?: UseQueryOptions<TData, Error, TData, QueryKey>["placeholderData"];
  readonly meta?: QueryMeta;
}

/**
 * Acumula páginas numeradas (`1, 2, 3…`) sobre `useQuery` (la 1) y `useQueries` (las siguientes) para bandejas e hilos de WhatsApp:
 * cada «Cargar más» / «Ver mensajes anteriores» suma la página siguiente sin reemplazar las anteriores ni cortar en 100.
 */
export function usePagedAccumulation<TData, TItem extends { readonly id: string }>({
  resetKey,
  pageSize = chatPageSize,
  queryKey,
  queryFn,
  selectItems,
  hasNext,
  enabled = true,
  refetchInterval,
  refetchIntervalInBackground = false,
  placeholderData,
  meta,
}: PagedAccumulationOptions<TData, TItem>) {
  const [loaded, setLoaded] = useState({ key: resetKey, pages: 1 });
  const pageCount = loaded.key === resetKey ? loaded.pages : 1;

  // La página 1 va con su propio `useQuery`, que conserva su observador cuando cambian la búsqueda o los filtros: así
  // `placeholderData` recibe la página anterior y la lista no se vacía mientras carga («lo que carga no mueve lo que ya
  // se ve»). En `useQueries`, cada clave nueva arma un observador sin datos previos y el placeholder no hacía nada.
  const first = useQuery<TData, Error, TData, QueryKey>({
    queryKey: queryKey(1, pageSize),
    queryFn: ({ signal }) => queryFn(1, pageSize, signal),
    enabled,
    refetchInterval,
    refetchIntervalInBackground,
    placeholderData,
    meta,
  });
  const extras = useQueries({
    queries: Array.from({ length: pageCount - 1 }, (_, index): UseQueryOptions<TData, Error, TData, QueryKey> => {
      const page = index + 2;
      return {
        queryKey: queryKey(page, pageSize),
        queryFn: ({ signal }) => queryFn(page, pageSize, signal),
        enabled,
        refetchInterval: false,
        refetchIntervalInBackground,
        meta,
      };
    }),
  });
  const queries = [first, ...extras];

  const last = queries[pageCount - 1];
  const lastWithData = [...queries].reverse().find((query) => query.data !== undefined)?.data;
  const failedExtra = extras.find((query) => query.isError);
  const items = mergeUniqueById(queries.map((query) => (query.data ? selectItems(query.data) : [])));
  const isLoadingMore = pageCount > 1 && ((last?.data === undefined && (last?.isFetching ?? false)) || (failedExtra?.isFetching ?? false));
  const hasMore = !first.isPlaceholderData && lastWithData !== undefined && hasNext(lastWithData);

  // KAN-124: el sondeo solo relee la página 1. Si entra o sale un ítem de ella (llegó un mensaje nuevo o subió una
  // conversación de otra página) con más páginas cargadas, releemos las posteriores para que no quede un hueco en el
  // borde. Un cambio de orden dentro de la página 1 no corre el borde: la firma ordena los ids para no releerlas.
  const firstReadyData = first.isPlaceholderData ? undefined : first.data;
  const firstSignature = firstReadyData
    ? JSON.stringify(selectItems(firstReadyData).map((item) => item.id).sort())
    : undefined;
  const extraQueriesRef = useRef(extras);
  const seenFirstRef = useRef<{ readonly key: string; readonly signature: string } | null>(null);

  useEffect(() => {
    extraQueriesRef.current = extras;
  });

  useEffect(() => {
    if (!enabled || firstSignature === undefined) return;
    const previous = seenFirstRef.current;
    seenFirstRef.current = { key: resetKey, signature: firstSignature };
    if (!previous || previous.key !== resetKey || previous.signature === firstSignature) return;
    for (const query of extraQueriesRef.current) {
      // Un 429 nunca se reintenta solo; lo reintenta la persona con «Cargar más».
      if (isRateLimitError(query.error)) continue;
      void query.refetch();
    }
  }, [enabled, resetKey, firstSignature]);

  function loadMore() {
    if (isLoadingMore) return;
    if (failedExtra) {
      void failedExtra.refetch();
      return;
    }
    if (hasMore) setLoaded({ key: resetKey, pages: pageCount + 1 });
  }

  return {
    firstPage: first.data,
    firstPageUpdateCount: first.dataUpdatedAt,
    items,
    hasMore,
    isLoadingMore,
    isFetching: queries.some((query) => query.isFetching),
    isPlaceholderData: first.isPlaceholderData,
    isError: first.isError,
    error: first.error,
    refetchFirst: () => first.refetch(),
    loadMore,
  };
}
