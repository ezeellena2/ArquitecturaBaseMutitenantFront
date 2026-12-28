import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { DataTable, type DataTableProps } from "./DataTable";
import { LoadMore } from "./LoadMore";
import { Surface } from "./Surface";

/** Lo que la tabla usa de `useCursorList`: las filas de las tandas leídas, sus estados y cómo pedir la siguiente. */
interface CursorTableList<TRow> {
  readonly items: readonly TRow[];
  readonly isPending: boolean;
  readonly isFetching: boolean;
  readonly error: unknown;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly refetch: () => Promise<unknown>;
  readonly fetchNextPage: () => Promise<unknown>;
}

type CursorTableProps<TRow> = Omit<DataTableProps<TRow>, "rows" | "isLoading" | "isFetching" | "error" | "onRetry"> & {
  list: CursorTableList<TRow>;
};

/// Un listado por cursor (paginado-y-listados.md), como las auditorías de la organización y de Plataforma: la tabla de
/// `useCursorList` en su superficie, de borde a borde en el teléfono, con «Cargar más» abajo. La carga, la relectura, el
/// error con «Reintentar» y la tanda siguiente salen de la lista; las columnas, la fila del teléfono, la fila abierta y
/// el vacío los pone cada pantalla.
export function CursorTable<TRow>({ list, ...table }: CursorTableProps<TRow>) {
  const { t } = useTranslation();
  return <Surface className="overflow-hidden" phoneFlush>
    <DataTable {...table} rows={list.items} isLoading={list.isPending} isFetching={list.isFetching}
      error={list.error ? apiErrorMessage(list.error, t) : undefined} failure={list.error} onRetry={() => { void list.refetch(); }} />
    <LoadMore hasMore={!list.error && list.hasNextPage} isLoading={list.isFetchingNextPage} onLoadMore={() => { void list.fetchNextPage(); }} />
  </Surface>;
}
