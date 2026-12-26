import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Eye, Folders, FolderOpen, Link2, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { apiErrorMessage, isConcurrencyConflict, toastActionError } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { focusIdentity, useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { catalogFilterCountsQueryKey, catalogQueryKey, catalogsQueryKey, fetchCatalog, fetchCatalogFilterCounts, fetchCatalogs, type CatalogsQuery } from "../api/catalogs";
import type { FormCatalogRow, FormCatalogSource } from "../api/types";
import { canStartAuthoring, startAuthoring } from "../assistant/startAuthoring";
import { catalogDetail, catalogIdentity, catalogPath, catalogSortColumns, catalogSummary, catalogUsedByPath, compactRow, createCatalogColumns } from "../columns";
import { CatalogDeactivationDialog, type CatalogDeactivationTarget } from "../components/catalog/CatalogDeactivationDialog";
import { CatalogDeletionDialog, type CatalogDeletionTarget } from "../components/catalog/CatalogDeletionDialog";
import { AssignFoldersDialog } from "../components/folders/AssignFoldersDialog";
import { parseFolderFilter, useFolderFilter } from "../components/folders/useFolderFilter";
import { isCatalogAsSeen, refreshCatalogs, toggleCatalogActive, type CatalogSeen } from "../lib/catalogActivation";
import { catalogsPath } from "../registration";

const catalogFilterKeys = ["source", "status", "folder"] as const;
// Los filtros del tablero FRM-Catalogos, en su orden: todos primero y después cada origen o cada estado (262), sin cantidades.
const sources: readonly FormCatalogSource[] = ["Manual", "Members", "Contacts"];
const statuses = ["Active", "Inactive"] as const;
const allValue = "all";
const newCatalogPath = `${catalogsPath}/nuevo`;

type CatalogDialog =
  | { kind: "deactivate"; target: CatalogDeactivationTarget }
  | { kind: "remove"; target: CatalogDeletionTarget }
  | { kind: "folders"; target: { id: string; name: string; trigger: HTMLElement | null } };
/** La fila que se cambió, para devolverle el foco cuando la lista termina de releerse. */
interface ChangedRow { readonly id: string; readonly index: number; readonly trigger: HTMLElement | null }

/**
 * Catálogos (tableros LC4-V4A-Catalogos y su M-): la banda con cuántos hay y cuántos están activos, que cuenta
 * `filter-counts` sin la búsqueda ni los filtros, y «Nuevo catálogo», que abre el editor sin diálogo (262). La fila lleva el
 * nombre y su origen o su excepción; el nombre abre la ficha breve y el ⋮, lo que se puede hacer con «Administrar catálogos».
 */
export function CatalogsPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const client = useQueryClient();
  const navigate = useNavigate();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const canManage = me.effectivePermissions.organization.includes("formcatalogs.manage");
  const canManageFolders = me.effectivePermissions.organization.includes("forms.manage");
  const canReadForms = me.effectivePermissions.organization.includes("forms.read");
  const { filters, pagination, query, result: catalogs, paginationProps } = usePagedQuery({
    filterKeys: catalogFilterKeys, defaultSort: "name",
    toQuery: (page, values): CatalogsQuery => ({ ...page,
      source: sources.find((source) => source === values.source),
      status: statuses.find((status) => status === values.status),
      ...parseFolderFilter(values.folder) }),
    queryKey: catalogsQueryKey, queryFn: fetchCatalogs, meta: { silent: true, blocksView: true },
  });
  const folderFilter = useFolderFilter("catalogs", filters.values.folder, (value) => filters.setFilter("folder", value));
  const counts = useQuery({ queryKey: catalogFilterCountsQueryKey, queryFn: ({ signal }) => fetchCatalogFilterCounts(signal), meta: { silent: true } });
  const rows = catalogs.data?.items ?? [];
  const repeated = repeatedNames(rows, (row) => row.name);
  const label = (row: FormCatalogRow) => repeated(row) && row.description ? `${row.name} · ${row.description}` : row.name;
  const ambiguous = repeatedNames(rows, label);
  const origin = useListOrigin(catalogs.isSuccess && !catalogs.isPlaceholderData && !catalogs.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["catalogs", query, canManage, canReadForms]), catalogs.isFetching);
  const [dialog, setDialog] = useState<CatalogDialog | null>(null);
  if (!canManage && dialog) setDialog(null);
  const list = useRef<HTMLDivElement>(null);
  const changedRow = useRef<ChangedRow | null>(null);
  // La relectura deja la lista inerte y suelta el foco. Esperamos la página definitiva, incluso al retroceder una página, y
  // vuelve al ⋮ de la fila si sigue; si no, a la vecina, al buscador o a «Nuevo catálogo».
  useEffect(() => {
    const row = changedRow.current;
    if (!row || catalogs.isFetching || catalogs.isPlaceholderData) return;
    if (!catalogs.error && !catalogs.data?.items.length && catalogs.data?.totalCount) return;
    changedRow.current = null;
    if (document.activeElement !== document.body || !canManage || dialog) return;
    if (row.trigger?.isConnected) row.trigger.focus();
    else if (list.current?.querySelector("button[data-detail-id], input[type=search]")) focusIdentity(row.id, row.index);
    else document.querySelector<HTMLAnchorElement>(`a[href="${newCatalogPath}"]`)?.focus();
  }, [canManage, catalogs.data, catalogs.error, catalogs.isFetching, catalogs.isPlaceholderData, dialog]);
  const changed = (id: string, trigger: HTMLElement | null) => {
    changedRow.current = { id, trigger, index: Math.max(0, rows.findIndex((row) => row.id === id)) };
  };

  const reactivate = useMutation({
    mutationFn: async ({ seen }: { seen: CatalogSeen; trigger: HTMLElement | null }) => {
      const catalog = await fetchCatalog(seen.id);
      return isCatalogAsSeen(catalog, seen) ? toggleCatalogActive(catalog) : null;
    },
    onSuccess: (result, { seen, trigger }) => {
      if (result) toastSuccess(t("forms:catalog.reactivated"));
      else toastError(t("forms:catalog.activation.changed"));
      changed(seen.id, trigger);
      void refreshCatalogs(client, seen.id);
    },
    onError: (error, { seen }) => {
      if (isConcurrencyConflict(error)) toastError(t("forms:catalog.activation.changed"));
      else toastActionError(error, t);
      void refreshCatalogs(client, seen.id);
    },
  });

  const openDetail = (row: FormCatalogRow, trigger: HTMLElement | null) => open(row.id, trigger, rows.indexOf(row));
  const openCatalog = (row: FormCatalogRow, to = catalogPath(row.id)) => { void navigate(to, { state: origin(row.id) }); };
  const identity = (row: FormCatalogRow) => catalogIdentity(row, label(row), format, (trigger) => openDetail(row, trigger));
  const rowActions = (row: FormCatalogRow) => {
    // Quien solo consulta ya tiene la ficha en el nombre.
    if (!canManage) return null;
    const { id, name, isActive } = row;
    const saved = !row.isProposal;
    // La descripción viaja solo si es lo que distingue a dos con el mismo nombre.
    const description = repeated(row) ? row.description ?? null : undefined;
    const option = (text: string, action: Omit<RowAction, "label" | "accessibleName">): RowAction => ({ label: text, accessibleName: text, ...action });
    return <RowActions label={t("forms:catalog.actions.catalogMore", { name: label(row) })} title={label(row)} showMenuTitle={repeated(row)}
      pending={reactivate.isPending && reactivate.variables.seen.id === id} actions={[
        option(t("common:actions.viewDetail"), { icon: Eye, onSelect: (trigger) => openDetail(row, trigger) }),
        option(t("forms:folders.assignFolders"), {
          icon: Folders,
          hidden: !saved,
          onSelect: (trigger) => setDialog({ kind: "folders", target: { id, name: label(row), trigger } }),
        }),
        option(t("forms:catalog.actions.usedBy"), { icon: Link2, hidden: !saved || !canReadForms, onSelect: () => openCatalog(row, catalogUsedByPath(id)) }),
        saved && isActive
          ? option(t("forms:catalog.actions.editCatalog"), { icon: Pencil, onSelect: () => openCatalog(row) })
          : option(t(saved ? "forms:catalog.deletion.view" : "forms:catalog.actions.reviewProposal"), { icon: FolderOpen, onSelect: () => openCatalog(row) }),
        option(t("forms:catalog.actions.deactivate"), { icon: Ban, hidden: !saved || !isActive,
          onSelect: (trigger) => setDialog({ kind: "deactivate", target: { id, name, isActive, description, label: label(row), trigger } }) }),
        option(t("forms:catalog.actions.reactivateCatalog"), { icon: RotateCcw, hidden: !saved || isActive,
          onSelect: (trigger) => { if (!reactivate.isPending) reactivate.mutate({ seen: { id, name, isActive, description }, trigger }); } }),
        option(t("forms:catalog.deletion.action"), { icon: Trash2, destructive: true, hidden: !saved,
          disabledReason: ambiguous(row) ? t("forms:catalog.deletion.ambiguous") : undefined,
          onSelect: (trigger) => setDialog({ kind: "remove", target: { id, name, label: label(row), description, trigger } }) }),
      ]} />;
  };
  const columns: Column<FormCatalogRow>[] = createCatalogColumns(t, identity);
  if (canManage) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions });

  const filtered = Boolean(query.source || query.status || query.folderId || query.withoutFolder || pagination.search);
  const totals = counts.data;
  // Sin ningún catálogo no hay nada que buscar, filtrar ni ordenar: en la compu no va la barra; en el teléfono quedan el
  // buscador y «Filtros», sin «Ordenar por». Lo dice la lista, que sin filtros cuenta todos: el resumen de `filter-counts`
  // puede haber quedado viejo si su relectura falló. Tiene que ser la respuesta de la consulta sin búsqueda, que llega con
  // 300 ms de debounce, y no la anterior que queda a la vista mientras carga.
  const emptyList = !filtered && !query.search && !catalogs.isPlaceholderData && catalogs.data?.totalCount === 0;
  // «7 catálogos · 6 activos» (262); sin ninguno, «Sin catálogos». Mientras la lista carga o si falló, la banda va sin
  // resumen, aunque filter-counts haya respondido. Si alguno falló va `null`: en el teléfono, a quien solo consulta no le
  // queda una banda vacía.
  const summary = catalogs.error || (counts.isError && !totals) ? null : !totals || catalogs.isPending ? undefined
    : totals.all === 0 ? t("forms:catalogs.summaryEmpty") : <>
      <span>{t("forms:catalogs.summaryTotal", countOf(format, totals.all))}</span><SublineSeparator />
      <span>{t("forms:catalogs.summaryActive", countOf(format, totals.active))}</span>
    </>;
  const create = canManage ? <Button asChild variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs">
    <Link to={newCatalogPath} state={origin("")}>{phone ? null : <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />}{t("forms:catalogs.new")}</Link>
  </Button> : null;

  return <>
    <Page title={t("forms:nav.catalogs")} summary={summary} phoneBody="gray"
      cover={{ leading: <Folders className="size-5" />, phoneAction: create }} actions={phone ? undefined : create}>
      <div ref={list}>
        <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
          {emptyList && !phone ? null : <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={t("forms:nav.catalogs")}
            sort={emptyList ? undefined : { columns: catalogSortColumns(t, canReadForms), value: pagination.sort, onChange: pagination.setSort }}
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
              folderFilter,
            ]}
            clearLabel={t("common:actions.clearFilters")} onClear={filters.clear} />}
          <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(catalog) => catalog.id} sort={pagination.sort} onSortChange={pagination.setSort}
            mobileRow={(catalog) => compactRow(identity(catalog), catalogSummary(catalog, t), rowActions(catalog))}
            isLoading={catalogs.isPending} isFetching={catalogs.isFetching}
            // El motivo va debajo (el detail del back, o sin conexión y 5xx con el texto común), y un 429 hace esperar a «Reintentar».
            error={catalogs.error ? t("forms:catalogs.loadError") : undefined} errorDescription={catalogs.error ? apiErrorMessage(catalogs.error, t) : undefined}
            failure={catalogs.error} onRetry={() => { void catalogs.refetch(); }}
            emptyTitle={filtered ? t("forms:catalogs.empty.filtered") : t("forms:catalogs.empty.all")}
            emptyAction={filtered ? <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button> : undefined} />
          {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
          {canStartAuthoring(me, "formcatalogs.manage") ? <div className="flex justify-end border-t border-[var(--borde)] px-4 py-1">
            <Button asChild variant="link" className="min-h-11 px-0">
              <Link {...startAuthoring(phone, t("forms:authoring.catalogPrompt"), "Catalog")}><Sparkles aria-hidden="true" />{t("forms:authoring.start")}</Link>
            </Button>
          </div> : null}
        </Surface>
      </div>
    </Page>
    {selection && !dialog && rows.some((row) => row.id === selection.id) ? <QuickDetail selection={selection} onClose={close}
      title={t("forms:catalog.screen")} queryKey={catalogQueryKey(selection.id)} load={(signal) => fetchCatalog(selection.id, signal)}
      matches={(catalog) => catalog.id === selection.id} onMissing={() => refreshCatalogs(client, selection.id)}
      onRead={(catalog, at) => {
        const row = rows.find((item) => item.id === catalog.id);
        if (row && !catalogs.isFetching && at > Math.max(catalogs.dataUpdatedAt, catalogs.errorUpdatedAt)
          && (row.name !== catalog.name || row.isActive !== catalog.isActive || row.usable !== catalog.usable)) void catalogs.refetch();
      }}
      footer={(catalog) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={catalogPath(catalog.id)} state={origin(catalog.id)}>
          {t(catalog.isProposal && catalog.canManage ? "forms:catalog.actions.reviewProposal" : catalog.canManage && catalog.isActive ? "forms:catalog.actions.editCatalog" : "forms:catalog.deletion.view")}
        </Link>
      </Button>}>
      {(catalog) => {
        const row = rows.find((item) => item.id === catalog.id);
        return catalogDetail(catalog, row && row.name === catalog.name ? label(row) : catalog.name, t, format, canReadForms);
      }}
    </QuickDetail> : null}
    {canManage && dialog?.kind === "deactivate" ? <CatalogDeactivationDialog target={dialog.target} onClose={() => setDialog(null)}
      onDone={() => changed(dialog.target.id, dialog.target.trigger)} /> : null}
    {canManage && dialog?.kind === "remove" ? <CatalogDeletionDialog target={dialog.target} onClose={() => setDialog(null)}
      onDeleted={() => changed(dialog.target.id, null)} /> : null}
    {canManage && dialog?.kind === "folders" ? <AssignFoldersDialog kind="catalog" targetId={dialog.target.id} targetName={dialog.target.name}
      canManageFolders={canManageFolders} returnFocusTo={dialog.target.trigger}
      onClose={() => { changed(dialog.target.id, dialog.target.trigger); setDialog(null); }} /> : null}
  </>;
}
