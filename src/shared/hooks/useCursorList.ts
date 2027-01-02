import { keepPreviousData, useInfiniteQuery, type QueryKey, type QueryMeta } from "@tanstack/react-query";
import { useMemo, useState } from "react";

/// Una tanda, como `CursorResult` del back: el cursor de la siguiente puede no venir.
interface CursorPage<T> {
  readonly items: readonly T[];
  readonly nextCursor?: string | null;
  readonly hasMore: boolean;
}

interface CursorListOptions {
  /** Lo que la consulta le dice al manejo global de errores (`silent`, `blocksView`), como en `usePagedQuery`. */
  readonly meta?: QueryMeta;
  readonly enabled?: boolean;
  /** Permite exigir una lectura nueva al volver a una combinación de filtros ya consultada. */
  readonly staleTime?: number;
  /** Una lista privada de otro dueño nunca se usa como placeholder. Los filtros conservan el valor habitual. */
  readonly retainPreviousData?: boolean;
  /** Relee al abrir y a pedido, incluso con datos recientes. Retomar la pestaña o la conexión no pide nada. */
  readonly explicitRefresh?: boolean;
}

/// La única forma de listar por cursor (paginado-y-listados.md): lo que solo crece, como la auditoría, de a tandas con el
/// cursor opaco del back, sin total ni número de página, para «Cargar más» (`LoadMore`). El cursor no vive en la URL:
/// quien lo llama pone sus filtros en `queryKey`, y al cambiarlos vuelve a la primera tanda conservando la lista
/// anterior mientras llega la nueva (`placeholderData: keepPreviousData`, como `usePagedQuery`). Cada tanda conserva su
/// tipo, con lo que el back suma junto a las filas (los meses de los ingresos de la auditoría de Plataforma, 272).
/// `cursorPage` es la tanda a la vista en la compu, con «Anterior» y «Siguiente» (`CursorPagination`). Vuelve a la primera
/// al cambiar la clave, y una tanda ya leída no se pide de nuevo.
export function useCursorList<TPage extends CursorPage<unknown>>(
  queryKey: QueryKey,
  fetchPage: (after: string | null, signal: AbortSignal) => Promise<TPage>,
  { meta, enabled, staleTime, retainPreviousData = true, explicitRefresh }: CursorListOptions = {},
) {
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined,
    placeholderData: retainPreviousData ? keepPreviousData : undefined,
    enabled,
    ...(staleTime !== undefined ? { staleTime } : {}),
    ...(explicitRefresh ? {
      refetchOnMount: "always" as const,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    } : {}),
    meta,
  });
  const items = useMemo((): TPage["items"][number][] => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);

  const key = JSON.stringify(queryKey);
  const [position, setPosition] = useState({ key, index: 0 });
  const pages = query.data?.pages ?? [];
  const index = position.key === key ? Math.min(position.index, Math.max(0, pages.length - 1)) : 0;
  const cursorPage = {
    number: index + 1,
    items: (pages[index]?.items ?? []) as TPage["items"],
    from: pages.slice(0, index).reduce((total, page) => total + page.items.length, 0) + 1,
    hasPrevious: index > 0,
    hasNext: index + 1 < pages.length || query.hasNextPage,
    previous: () => setPosition({ key, index: Math.max(0, index - 1) }),
    next: async () => {
      if (index + 1 < pages.length) { setPosition({ key, index: index + 1 }); return; }
      if (query.isFetching) return;
      const result = await query.fetchNextPage();
      // Si falló, sigue la misma página: la tabla muestra el error con «Reintentar».
      if (!result.isError && (result.data?.pages.length ?? 0) > index + 1) setPosition({ key, index: index + 1 });
    },
  };

  return { ...query, items, cursorPage };
}
