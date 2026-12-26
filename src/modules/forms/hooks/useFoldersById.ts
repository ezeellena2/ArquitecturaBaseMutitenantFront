import { useQueries } from "@tanstack/react-query";
import { fetchFormFolderOptions, formFolderOptionsQueryRoot } from "../api/folders";
import { chunkIds } from "../lib/catalogItemBatches";

/**
 * Las carpetas ya elegidas, por su id: su nombre no depende de la página ni de la búsqueda del selector.
 * Quedan bajo la raíz de las opciones, así que también las encuentra `knownItems` de `useResourceOptions`.
 * Con la lectura terminada (`isSuccess`), un id que no está en `byId` ya no existe o dejó de ser visible.
 */
export function useFoldersById(ids: readonly string[], enabled = true) {
  const queries = useQueries({
    queries: chunkIds([...ids].sort()).map((batch) => ({
      queryKey: [...formFolderOptionsQueryRoot, "by-id", batch],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchFormFolderOptions({ ids: batch, pageSize: 100 }, signal),
      enabled,
      staleTime: 30_000,
      meta: { silent: true },
    })),
  });
  const items = queries.flatMap((query) => query.data?.items ?? []);
  return {
    items,
    byId: new Map(items.map((item) => [item.id, item] as const)),
    isPending: enabled && queries.some((query) => query.isPending),
    isSuccess: queries.every((query) => query.isSuccess),
    error: queries.find((query) => query.isError)?.error ?? null,
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  };
}
