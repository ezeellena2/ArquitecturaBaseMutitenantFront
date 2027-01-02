import { useState } from "react";
import { defaultPageSize, pageSizes } from "@/shared/api/pageSizes";
import { DataTable, type DataTableProps } from "./DataTable";
import { Pagination } from "./Pagination";

type PagedTableProps<TRow> = Omit<DataTableProps<TRow>, "rowGroups"> & {
  /** La página en la dirección (`usePagination`). Sin esto, la guarda la tabla: un diálogo o la parte de una ficha. */
  page?: { readonly page: number; readonly pageSize: number; readonly setPage: (page: number) => void; readonly setPageSize: (pageSize: number) => void };
  /** Nombre del paginado cuando hay dos en la misma pantalla. */
  paginationLabel?: string;
};

/// Una lista que llega entera (paginado-y-listados.md): la pantalla la filtra y la ordena, y acá se muestra de a diez. Con
/// diez filas o menos no hay pie. Lo que crece sin tope se pagina en el back con `usePagedQuery`.
export function PagedTable<TRow>({ rows, page: control, paginationLabel, ...table }: PagedTableProps<TRow>) {
  const [local, setLocal] = useState({ page: 1, pageSize: defaultPageSize as number });
  const pageSize = control?.pageSize ?? local.pageSize;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  // Si se fueron filas, la última página que tiene.
  const page = Math.min(control?.page ?? local.page, totalPages);
  return <>
    <DataTable {...table} rows={rows.slice((page - 1) * pageSize, page * pageSize)} />
    {rows.length > pageSizes[0] && table.error === undefined && !table.isLoading ? <Pagination label={paginationLabel}
      page={page} pageSize={pageSize} totalCount={rows.length} totalPages={totalPages} hasPrevious={page > 1} hasNext={page < totalPages}
      onPageChange={control?.setPage ?? ((next) => setLocal({ page: next, pageSize }))}
      onPageSizeChange={control?.setPageSize ?? ((next) => setLocal({ page: 1, pageSize: next }))} /> : null}
  </>;
}
