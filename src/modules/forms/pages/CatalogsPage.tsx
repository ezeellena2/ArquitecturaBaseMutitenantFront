import { useQuery } from "@tanstack/react-query";
import { Eye, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { catalogFilterCountsQueryKey, catalogsQueryKey, fetchCatalogFilterCounts, fetchCatalogs, type CatalogsQuery } from "../api/catalogs";
import type { FormCatalogRow, FormCatalogSource } from "../api/types";
import { canStartAuthoring, startAuthoring } from "../assistant/startAuthoring";
import { catalogPhoneRow, createCatalogColumns } from "../columns";
import { CatalogDeletionDialog, type CatalogDeletionTarget } from "../components/catalog/CatalogDeletionDialog";
import { catalogPath, catalogsPath } from "../registration";

const catalogFilterKeys = ["source", "status"] as const;
// Los filtros del tablero FRM-Catalogos, en su orden: todos primero y después cada origen o cada estado (262), sin cantidades.
const sources: readonly FormCatalogSource[] = ["Manual", "Members", "Contacts"];
const statuses = ["Active", "Inactive"] as const;
const allValue = "all";
const newCatalogPath = `${catalogsPath}/nuevo`;

/**
 * Catálogos (tableros FRM-Catalogos y M-FRM-Catalogos): la banda con cuántos hay y cuántos están activos, que cuenta
 * `filter-counts` sin la búsqueda ni los filtros; el buscador con «Origen» y «Estado» en la URL, «Ordenar por» último en la
 * barra, y la tabla paginada y ordenada por el back (264). «Nuevo catálogo» abre el editor, donde se eligen el origen y el
 * tipo (262), sin diálogo: en la compu en la banda y en el teléfono con el «+», los dos con «Administrar catálogos».
 */
export function CatalogsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const canManage = me.effectivePermissions.organization.includes("formcatalogs.manage");
  const canReadForms = me.effectivePermissions.organization.includes("forms.read");
  const { filters, pagination, query, result: catalogs, paginationProps } = usePagedQuery({
    filterKeys: catalogFilterKeys, defaultSort: "name",
    toQuery: (page, values): CatalogsQuery => ({ ...page,
      source: sources.find((source) => source === values.source),
      status: statuses.find((status) => status === values.status) }),
    queryKey: catalogsQueryKey, queryFn: fetchCatalogs, meta: { silent: true, blocksView: true },
  });
  const counts = useQuery({ queryKey: catalogFilterCountsQueryKey, queryFn: ({ signal }) => fetchCatalogFilterCounts(signal), meta: { silent: true } });
  const rows = catalogs.data?.items ?? [];
  const repeated = repeatedNames(rows, (row) => row.name);
  const identity = (row: FormCatalogRow) => repeated(row) && row.description ? `${row.name} · ${row.description}` : row.name;
  const ambiguous = repeatedNames(rows, identity);
  const columns = createCatalogColumns(t, format, { canReadForms, identity });
  const navigate = useNavigate();
  const [target, setTarget] = useState<CatalogDeletionTarget | null>(null);
  if (!canManage && target) setTarget(null);
  const list = useRef<HTMLDivElement>(null);
  const deletedIndex = useRef<number | null>(null);
  // La fila que abrió el diálogo desaparece. Esperamos la página definitiva sin inert, incluso al retroceder una página.
  useEffect(() => {
    const index = deletedIndex.current;
    if (index === null || catalogs.isFetching || catalogs.isPlaceholderData) return;
    const items = catalogs.data?.items ?? [];
    if (!catalogs.error && !items.length && catalogs.data?.totalCount) return;
    deletedIndex.current = null;
    if (document.activeElement !== document.body || !canManage || target) return;
    const next = items[Math.max(0, Math.min(index, items.length - 1))];
    const link = next && list.current?.querySelector<HTMLAnchorElement>(`a[href="${catalogPath(next.id)}"]`);
    (link ?? list.current?.querySelector<HTMLInputElement>('input[type="search"]')
      ?? document.querySelector<HTMLAnchorElement>(`a[href="${newCatalogPath}"]`))?.focus();
  }, [canManage, catalogs.data, catalogs.error, catalogs.isFetching, catalogs.isPlaceholderData, target]);
  const rowActions = (row: FormCatalogRow) => {
    if (!canManage || row.isProposal) return null;
    const { id, name, description } = row;
    const label = identity(row);
    const view = t("forms:catalog.deletion.view");
    const remove = t("forms:catalog.deletion.action");
    return <RowActions label={t("forms:catalog.actions.catalogMore", { name: label })} title={label} showMenuTitle={repeated(row)} actions={[
      { label: view, accessibleName: view, icon: Eye, onSelect: () => { void navigate(catalogPath(id)); } },
      { label: remove, accessibleName: remove, icon: Trash2, destructive: true,
        disabledReason: ambiguous(row) ? t("forms:catalog.deletion.ambiguous") : undefined,
        onSelect: (trigger) => setTarget({ id, name, label, description: repeated(row) ? description ?? null : undefined, trigger }) },
    ]} />;
  };
  if (canManage) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions });
  const filtered = Boolean(query.source || query.status || pagination.search);
  const totals = counts.data;
  // Sin ningún catálogo no hay nada que buscar, filtrar ni ordenar: en la compu no va la barra (FRM-Catalogos «Vacío»); en el
  // teléfono quedan la lupa y «Filtros» arriba, sin «Ordenar por» (M-FRM-Catalogos «Vacío»). Lo dice la lista, que sin
  // filtros cuenta todos: el resumen de `filter-counts` puede haber quedado viejo si su relectura falló. Tiene que ser la
  // respuesta de la consulta sin búsqueda, que llega con 300 ms de debounce, y no la anterior que queda a la vista mientras
  // carga: al limpiar unos filtros sin coincidencias, la barra no se va.
  const emptyList = !filtered && !query.search && !catalogs.isPlaceholderData && catalogs.data?.totalCount === 0;
  // «7 catálogos · 6 activos» (262); sin ninguno, «Sin catálogos». Mientras la lista carga o si falló, la banda va sin
  // resumen (FRM-Catalogos «Cargando» y «Error»), aunque filter-counts haya respondido.
  const summary = totals && !catalogs.isPending && !catalogs.error ? totals.all === 0 ? t("forms:catalogs.summaryEmpty") : <>
    <span>{t("forms:catalogs.summaryTotal", countOf(format, totals.all))}</span><SublineSeparator />
    <span>{t("forms:catalogs.summaryActive", countOf(format, totals.active))}</span>
  </> : undefined;

  return <Page title={t("forms:nav.catalogs")} summary={summary} phoneBody="flush"
    fab={canManage ? { label: t("forms:catalogs.new"), to: newCatalogPath } : undefined}
    actions={canManage ? <>
      {canStartAuthoring(me, "formcatalogs.manage") ? <Button asChild variant="outline">
        <Link {...startAuthoring(phone, t("forms:authoring.catalogPrompt"), "Catalog")}>{t("forms:authoring.start")}</Link>
      </Button> : null}
      <Button asChild><Link to={newCatalogPath}><Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("forms:catalogs.new")}</Link></Button>
    </> : undefined}>
    <div ref={list} className="flex flex-col gap-3 md:gap-3.5">
      {phone && canStartAuthoring(me, "formcatalogs.manage") ? <Button asChild variant="outline" className="mx-4 self-start">
        <Link {...startAuthoring(phone, t("forms:authoring.catalogPrompt"), "Catalog")}>{t("forms:authoring.start")}</Link>
      </Button> : null}
      {emptyList && !phone ? null : <FilterBar sort={emptyList ? undefined : { columns, value: pagination.sort, onChange: pagination.setSort }} screen={t("forms:nav.catalogs")}
        label={t("forms:catalogs.filters.label")} searchLabel={t("forms:catalogs.filters.search")}
        searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
        filters={[
          { key: "source", label: t("forms:catalogs.filters.source"), menuLabel: t("forms:catalogs.filters.sourceMenu"),
            value: query.source ?? "", active: query.source !== undefined,
            onChange: (value) => filters.setFilter("source", value === allValue ? undefined : value),
            options: [{ value: allValue, label: t("forms:catalogs.filters.allSources") },
              ...sources.map((source) => ({ value: source, label: format.formatEnum("FormCatalogSource", source) }))] },
          { key: "status", label: t("forms:catalogs.filters.status"), menuLabel: t("forms:catalogs.filters.statusMenu"),
            value: query.status ?? "", active: query.status !== undefined,
            onChange: (value) => filters.setFilter("status", value === allValue ? undefined : value),
            options: [{ value: allValue, label: t("forms:catalogs.filters.allStatuses") },
              { value: "Active", label: t("forms:catalogs.filters.active") }, { value: "Inactive", label: t("forms:catalogs.filters.inactive") }] },
        ]}
        clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} />}
      <Surface className="overflow-hidden" phoneFlush>
        <DataTable columns={columns} rows={rows} rowKey={(catalog) => catalog.id} sort={pagination.sort} onSortChange={pagination.setSort}
          mobileRow={(catalog) => catalogPhoneRow(catalog, t, format, rowActions(catalog), identity(catalog))}
          isLoading={catalogs.isPending} isFetching={catalogs.isFetching}
          // El motivo va debajo (el detail del back, o sin conexión y 5xx con el texto común), y un 429 hace esperar a «Reintentar».
          error={catalogs.error ? t("forms:catalogs.loadError") : undefined} errorDescription={catalogs.error ? apiErrorMessage(catalogs.error, t) : undefined}
          failure={catalogs.error} onRetry={() => { void catalogs.refetch(); }}
          emptyTitle={filtered ? t("forms:catalogs.empty.filtered") : t("forms:catalogs.empty.all")}
          emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
        {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
      </Surface>
    </div>
    {canManage && target && <CatalogDeletionDialog target={target} onClose={() => setTarget(null)}
      onDeleted={() => { deletedIndex.current = rows.findIndex((row) => row.id === target.id); }} />}
  </Page>;
}
