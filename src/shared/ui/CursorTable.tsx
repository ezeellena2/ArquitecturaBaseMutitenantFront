import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useAppChrome } from "./app/AppChrome";
import { DataTable, type DataTableProps } from "./DataTable";
import { LoadMore } from "./LoadMore";
import { CursorPagination } from "./Pagination";
import { Surface } from "./Surface";
import type { ComponentProps } from "react";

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
  readonly cursorPage: Omit<ComponentProps<typeof CursorPagination>["page"], "items"> & { readonly items: readonly TRow[] };
}

type CursorTableProps<TRow> = Omit<DataTableProps<TRow>, "rows" | "isLoading" | "isFetching" | "error" | "onRetry"> & {
  list: CursorTableList<TRow>;
  /** El tamaño de página de la dirección (`usePagination`), si la pantalla deja elegirlo. */
  pageSize?: number;
  onPageSizeChange?: (pageSize: number) => void;
  /** Adentro de una sección, que ya es su caja. */
  bare?: boolean;
};

/// Un listado por cursor (paginado-y-listados.md), como las auditorías de la organización y de Plataforma: la tabla de
/// `useCursorList` en su superficie, con «Anterior» y «Siguiente» en la compu; en el teléfono, de borde a borde y con «Cargar más». La carga, la relectura, el
/// error con «Reintentar» y la tanda siguiente salen de la lista; las columnas, la fila del teléfono, la fila abierta y
/// el vacío los pone cada pantalla.
export function CursorTable<TRow>({ list, pageSize, onPageSizeChange, bare = false, ...table }: CursorTableProps<TRow>) {
  const { t } = useTranslation();
  const { phone } = useAppChrome();
  const content = <>
    <DataTable {...table} rows={phone ? list.items : list.cursorPage.items} isLoading={list.isPending} isFetching={list.isFetching}
      error={list.error ? apiErrorMessage(list.error, t) : undefined} failure={list.error} onRetry={() => { void list.refetch(); }} />
    {phone
      ? <LoadMore hasMore={!list.error && list.hasNextPage} isLoading={list.isFetchingNextPage} onLoadMore={() => { void list.fetchNextPage(); }} />
      : list.error ? null : <CursorPagination page={list.cursorPage} pageSize={pageSize} onPageSizeChange={onPageSizeChange} />}
  </>;
  return bare ? content : <Surface className="overflow-hidden" phoneFlush>{content}</Surface>;
}
