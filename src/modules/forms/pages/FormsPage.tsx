import { useQuery, useQueryClient, type QueryKey, type UseQueryResult } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Ban, BookOpen, ChevronDown, Copy, Eye, FilePlus2, FileText, FolderOpen, Folders, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { FilterBar, type FilterBarFilter } from "@/shared/ui/FilterBar";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import type { SortableColumn } from "@/shared/ui/tableSort";
import { fetchFormEntries, formEntriesQueryKey } from "../api/entry";
import {
  fetchFormFilterCounts,
  fetchForms,
  fetchFormsOverview,
  formFilterCountsQueryKey,
  formsOverviewQueryKey,
  formsQueryKey,
  type FormsOverviewQuery,
  type FormsQuery,
} from "../api/forms";
import type { FormEntryListItem, FormEntryListQuery, FormOverviewResponse, FormSummaryResponse, FormWorkflowSearchQuery, PagedPendingFormApprovals } from "../api/types";
import { fetchPendingFormApprovals, pendingFormApprovalsQueryKey } from "../api/workflow";
import { canStartAuthoring } from "../assistant/startAuthoring";
import { useStartAuthoring } from "../assistant/useStartAuthoring";
import {
  compactRow,
  createApprovalColumns,
  createFormColumns,
  createFormOverviewColumns,
  createOwnEntryColumns,
  formDetail,
  formIdentity,
  formLinkIdentity,
  formOverviewSortColumns,
  formPath,
  formPendingLink,
  formReactivatePath,
  formSortColumns,
  formSummary,
  lastOwnEntry,
  ownEntrySortColumns,
} from "../columns";
import { CopyFormDialog } from "../components/CopyFormDialog";
import { AssignFoldersDialog } from "../components/folders/AssignFoldersDialog";
import { parseFolderFilter, useFolderFilter, type FolderFilterParams } from "../components/folders/useFolderFilter";
import { DeactivateFormDialog, RemoveFormDialog, RemoveFormProposalDialog } from "../components/LifecycleDialogs";
import { useChangedRow } from "../hooks/useChangedRow";
import { isFormActivePublished, isFormDeactivated, openPublicationReason, removeDisabledReason } from "../lib/formLifecycle";
import { canCreateFormRecords, canDecideFormApprovals, canReadFormRecords, canReadForms, formApprovalQueuePath, formEntryPath, formRecordsPath,
  formsPath, templateLibraryPath } from "../registration";

const formFilterKeys = ["status", "folder"] as const;
const overviewFilterKeys = ["status", "folder"] as const;
const approvalOnlyFilterKeys = ["folder"] as const;
/** «Estado» (79 y 262): sin nada elegido, los activos (publicados y borradores); «Dados de baja», aparte (E17). */
const statusFilters = ["Published", "Drafts", "Deactivated"] as const;
/** Quien solo ve respuestas filtra Activos o Dados de baja (E17): si no, no llegaría a las respuestas de un dado de baja. */
const overviewStatusFilters = ["Deactivated"] as const;
const deactivatedValue = "Deactivated";
const allValue = "all";
const pendingApprovalStatus = "pendingApproval";
const noSort: readonly SortableColumn[] = [];
const newFormPath = `${formsPath}/nuevo`;

const formsOnlySortFields = new Set(["name", "questionCount", "status", "appOnly", "updatedAtUtc"]);
const formsWithRecordsSortFields = new Set([
  "name",
  "status",
  "appOnly",
  "recordCount",
  "lastRecordNumber",
  "lastRecordAtUtc",
]);
const ownSorts: readonly NonNullable<FormEntryListQuery["sort"]>[] = [
  "name", "-name", "ownCount", "-ownCount", "lastOwnNumber", "-lastOwnNumber", "lastOwnAtUtc", "-lastOwnAtUtc",
];
const validOverviewSortFields = new Set([
  "name",
  "recordCount",
  "lastRecordNumber",
  "lastRecordAtUtc",
]);

function normalizeSort(sort: string | undefined, allowedFields: ReadonlySet<string>, canDecide: boolean): string {
  const fallback = canDecide ? "-pending" : "name";
  if (!sort) return fallback;
  const field = sort.startsWith("-") ? sort.slice(1) : sort;
  return (field === "pending" ? canDecide : allowedFields.has(field)) ? sort : fallback;
}

function pendingFilter(t: TFunction, canDecide: boolean) {
  return canDecide ? [{ value: pendingApprovalStatus, label: t("forms:approval.filterPending") }] : [];
}

function entryAction(
  form: Pick<FormEntryListItem, "id"> & Partial<Pick<FormEntryListItem, "canLoad" | "deactivatedAtUtc">>,
  t: TFunction,
  navigate: (to: string) => void,
): RowAction | undefined {
  if (form.canLoad === undefined || form.deactivatedAtUtc) return undefined;
  const label = t("forms:forms.actions.entry");
  return { label, accessibleName: label, icon: FilePlus2, onSelect: () => navigate(formEntryPath(form.id)),
    disabledReason: form.canLoad ? undefined : t("forms:forms.reasons.entryOnlyCustomers") };
}

/** El ⋮ de quien no ve los formularios: solo «Cargar», si puede. */
function entryRowActions(form: Pick<FormEntryListItem, "id" | "name"> & Parameters<typeof entryAction>[0], t: TFunction, navigate: (to: string) => void): ReactNode {
  const action = entryAction(form, t, navigate);
  return action ? <RowActions label={t("forms:form.moreActions", { name: form.name })} title={form.name} actions={[action]} /> : null;
}

/** Lo elegido en el ⋮ de una fila que se abre sobre la lista (M-FRM-Formularios-17: «Copiar», «Dar de baja» y «Borrar»). */
interface FormListAction {
  readonly kind: "copy" | "deactivate" | "remove" | "folders";
  readonly form: FormSummaryResponse;
  /** El ⋮ de la fila, que recupera el foco cuando se cierra el diálogo. */
  readonly trigger: HTMLButtonElement | null;
}

/**
 * El diálogo de lo elegido en el ⋮, sobre la lista, con `listAction` y su cierre: «Dar de baja» y «Borrar», LifecycleDialogs
 * (E17 F3), con el foco de vuelta en el ⋮ de la fila; «Copiar», CopyFormDialog (E17 F4), que al terminar abre la copia.
 */
function FormListActionDialog({ action, canManageFolders, onClose }: {
  readonly action: FormListAction;
  readonly canManageFolders: boolean;
  readonly onClose: () => void;
}): ReactNode {
  if (action.kind === "folders") {
    return (
      <AssignFoldersDialog
        kind="form"
        targetId={action.form.id}
        targetName={action.form.name}
        canManageFolders={canManageFolders}
        returnFocusTo={action.trigger}
        onClose={onClose}
      />
    );
  }
  if (action.kind === "deactivate") return <DeactivateFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
  if (action.kind === "remove") return <RemoveFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
  return <CopyFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
}

/**
 * El ⋮ de una fila (FRM-Formularios-17, 261), por estado y permiso: Editar (o Ver formulario, sin «Administrar formularios»),
 * Reactivar, Copiar, Dar de baja y, separado y en rojo, Borrar. Sin el permiso, la opción no se dibuja; lo que el estado no
 * deja usar queda apagado con su motivo (43): Borrar con respuestas (132), con envíos abiertos o con una publicación
 * abierta; Dar de baja y Reactivar, mientras se publica. «Reactivar» lleva al formulario y abre ahí su diálogo (131).
 */
function formRowActions(form: FormSummaryResponse, input: {
  readonly canManage: boolean;
  readonly canPublish: boolean;
  readonly t: TFunction;
  readonly formatInteger: (value: number) => string;
  readonly navigate: (to: string) => void;
  readonly open: (action: FormListAction) => void;
}): RowAction[] {
  const { canManage, canPublish, t, formatInteger, navigate, open } = input;
  const publishing = openPublicationReason(form.publication, t, formatInteger);
  const option = (key: "edit" | "view" | "copy" | "deactivate" | "reactivate" | "remove") => {
    const label = t(`forms:forms.actions.${key}`);
    return { label, accessibleName: label };
  };
  return [
    canManage
      ? { ...option("edit"), icon: Pencil, onSelect: () => navigate(formPath(form.id)) }
      : { ...option("view"), icon: FolderOpen, onSelect: () => navigate(formPath(form.id)) },
    {
      label: t("forms:folders.assignFolders"),
      accessibleName: t("forms:folders.assignFolders"),
      icon: Folders,
      hidden: !canManage,
      onSelect: (trigger) => open({ kind: "folders", form, trigger }),
    },
    { ...option("reactivate"), icon: RotateCcw, hidden: !canPublish || !isFormDeactivated(form), disabledReason: publishing,
      onSelect: () => navigate(formReactivatePath(form.id)) },
    { ...option("copy"), icon: Copy, hidden: !canManage, onSelect: (trigger) => open({ kind: "copy", form, trigger }) },
    { ...option("deactivate"), icon: Ban, hidden: !canPublish || !isFormActivePublished(form), disabledReason: publishing,
      onSelect: (trigger) => open({ kind: "deactivate", form, trigger }) },
    { ...option("remove"), icon: Trash2, destructive: true, hidden: !canManage,
      disabledReason: removeDisabledReason(form, t, formatInteger), onSelect: (trigger) => open({ kind: "remove", form, trigger }) },
  ];
}

/** «Estado» en la barra: «Activos» primero y separado, sin cantidades (262). */
function statusFilterOf(
  t: TFunction,
  value: string | undefined,
  onChange: (value: string | undefined) => void,
  options: readonly { value: string; label: string }[],
): FilterBarFilter {
  return {
    key: "status",
    label: t("forms:forms.filters.status"),
    menuLabel: t("forms:forms.filters.statusMenu"),
    value: value ?? "",
    active: value !== undefined,
    onChange: (next: string) => onChange(next === allValue ? undefined : next),
    options: [{ value: allValue, label: t("forms:forms.filters.active") }, ...options],
  };
}

/**
 * Cuántos hay en el estado elegido, sin la búsqueda ni la carpeta: la banda lo sigue diciendo mientras se busca o se filtra. En
 * ese caso sale de su primera página, que suele estar en la caché. Va `undefined` mientras carga y `null` si no se pudo contar.
 */
function useStatusTotal<TQuery extends { search?: string | null } & FolderFilterParams, TPage extends { totalCount: number }>(
  query: TQuery,
  result: Pick<UseQueryResult<TPage>, "data" | "isPlaceholderData">,
  firstPage: TQuery,
  queryKey: (query: TQuery) => QueryKey,
  fetchPage: (query: TQuery, signal?: AbortSignal) => Promise<TPage>,
): number | null | undefined {
  const narrowed = Boolean(query.search || query.folderId || query.withoutFolder);
  const whole = useQuery({
    queryKey: queryKey(firstPage),
    queryFn: ({ signal }) => fetchPage(firstPage, signal),
    enabled: narrowed,
    meta: { silent: true },
  });
  if (!narrowed && !result.isPlaceholderData) return result.data?.totalCount;
  return whole.data?.totalCount ?? (narrowed && whole.isError ? null : undefined);
}

function FormsListLayout<TRow extends { id: string }>({
  summary,
  canDesign,
  author,
  columns,
  sortColumns,
  rows,
  mobileRow,
  sort,
  onSortChange,
  searchValue,
  onSearchChange,
  filterItems,
  filtered,
  emptyList,
  onClear,
  result,
  paginationProps,
  emptyTitle,
}: {
  /** Lo que dice la banda. Mientras se cuenta va `undefined`; `null` es que no hay nada para decir. */
  summary: ReactNode;
  canDesign: boolean;
  author?: ModuleContentProps["me"];
  columns: readonly Column<TRow>[];
  sortColumns: readonly SortableColumn[];
  rows: readonly TRow[];
  mobileRow: (row: TRow) => ReactNode;
  sort: string | undefined;
  onSortChange: (sort: string) => void;
  searchValue: string;
  onSearchChange: (search: string) => void;
  filterItems: readonly FilterBarFilter[];
  filtered: boolean;
  emptyList: boolean;
  onClear: () => void;
  result: Pick<UseQueryResult, "isPending" | "isFetching" | "error" | "refetch">;
  paginationProps: PaginationProps | undefined;
  emptyTitle?: string;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const { phone } = useAppChrome();
  const [chooseSource, setChooseSource] = useState(false);
  const restoreFocus = useRestoreFocusOnClose(chooseSource);
  const newLabel = t("forms:forms.new");
  const fromScratch = t("forms:templateLibrary.fromScratch");
  const fromTemplate = t("forms:templateLibrary.fromTemplate");
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { link } = useStartAuthoring(author, phone, "Form");
  const authoring = (className?: string) => author ? <Button asChild variant="outline" className={className}>
    <Link {...link(t("forms:authoring.formPrompt"))}>{t("forms:authoring.start")}</Link>
  </Button> : null;
  const coverButton = "min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs";

  return (
    <Page
      title={t("forms:nav.forms")}
      // Tablero FRM-Formularios «Cargando» y «Error»: sin resumen mientras la lista no llegó, aunque filter-counts respondiera.
      // Si falló va `null`: en el teléfono, a quien no crea no le queda una banda vacía.
      summary={result.error || summary === null ? null : result.isPending ? undefined : summary}
      phoneBody="gray"
      cover={{
        leading: <FileText className="size-5" />,
        phoneAction: canDesign ? <Button type="button" variant="outline" className={coverButton} onClick={() => setChooseSource(true)}>{newLabel}</Button> : undefined,
      }}
      actions={canDesign && !phone ? <>
        {authoring("min-h-11 border-current/40 bg-transparent text-[var(--superficie)] hover:bg-current/10 hover:text-[var(--superficie)]")}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="outline" className={coverButton}>
            <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{newLabel}<ChevronDown aria-hidden="true" className="size-3.5" />
          </Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild><Link to={newFormPath}><FilePlus2 aria-hidden="true" />{fromScratch}</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to={templateLibraryPath}><BookOpen aria-hidden="true" />{fromTemplate}</Link></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </> : undefined}
    >
      <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
        {emptyList && !phone ? null : (
          <FilterBar
            phoneTools="compact"
            className="rounded-none border-0 md:p-4"
            sort={emptyList ? undefined : { columns: sortColumns, value: sort, onChange: onSortChange }}
            screen={t("forms:nav.forms")}
            label={t("forms:forms.filters.label")}
            searchLabel={t("forms:forms.filters.search")}
            searchValue={searchValue}
            onSearchChange={onSearchChange}
            filters={filterItems}
            clearLabel={t("common:actions.clearFilters")}
            onClear={onClear}
          />
        )}
        <DataTable
          preferList={narrow}
          columns={columns}
          rows={rows}
          rowKey={(form) => form.id}
          sort={sort}
          onSortChange={onSortChange}
          mobileRow={mobileRow}
          isLoading={result.isPending}
          isFetching={result.isFetching}
          error={result.error ? t("forms:forms.loadError") : undefined}
          errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
          failure={result.error}
          onRetry={() => { void result.refetch(); }}
          emptyTitle={emptyTitle ?? (filtered ? t("forms:forms.empty.filtered") : t("forms:forms.empty.all"))}
          emptyAction={
            filtered ? (
              <Button type="button" variant="outline" onClick={onClear}>
                {t("common:actions.clearFilters")}
              </Button>
            ) : undefined
          }
        />
        {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
      </Surface>
      {canDesign && phone ? <Dialog open={chooseSource} onOpenChange={setChooseSource}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
          <DialogHeader><DialogTitle>{newLabel}</DialogTitle></DialogHeader>
          <DialogBody>
            <Button asChild variant="outline"><Link to={newFormPath}>{fromScratch}</Link></Button>
            {authoring()}
            <Button asChild variant="outline"><Link to={templateLibraryPath}>{fromTemplate}</Link></Button>
          </DialogBody>
        </DialogContent>
      </Dialog> : null}
    </Page>
  );
}

function FormsDefinitionsView({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const navigate = useNavigate();
  const canDesign = me.effectivePermissions.organization.includes("forms.manage");
  const canPublish = me.effectivePermissions.organization.includes("forms.publish");
  const canReadRecords = canReadFormRecords(me);
  const canCreate = canCreateFormRecords(me);
  const canDecide = canDecideFormApprovals(me);
  const [listAction, setListAction] = useState<FormListAction | null>(null);
  const allowedSortFields = canReadRecords ? formsWithRecordsSortFields : formsOnlySortFields;

  const { filters, pagination, query, result: forms, paginationProps } = usePagedQuery({
    filterKeys: formFilterKeys,
    defaultSort: normalizeSort(undefined, allowedSortFields, canDecide),
    toQuery: (page, values): FormsQuery => ({
      ...page,
      sort: normalizeSort(page.sort, allowedSortFields, canDecide),
      status: canDecide && values.status === pendingApprovalStatus ? pendingApprovalStatus : statusFilters.find((entry) => entry === values.status),
      ...parseFolderFilter(values.folder),
    }),
    queryKey: formsQueryKey,
    queryFn: fetchForms,
    meta: { silent: true, blocksView: true },
  });
  const folderFilter = useFolderFilter("forms", filters.values.folder, (value) => filters.setFilter("folder", value));

  const counts = useQuery({
    queryKey: formFilterCountsQueryKey,
    queryFn: ({ signal }) => fetchFormFilterCounts(signal),
    meta: { silent: true },
  });

  const client = useQueryClient();
  const rows = forms.data?.items ?? [];
  const repeated = repeatedNames(rows, (form) => form.name);
  const label = (form: FormSummaryResponse) => repeated(form) ? `${form.name} · ${form.prefix}` : form.name;
  const origin = useListOrigin(forms.isSuccess && !forms.isPlaceholderData && !forms.isFetching);
  const { selection, open, close } = useQuickDetail(JSON.stringify(["forms", query, canReadRecords, canDecide]), forms.isFetching);
  const changed = useChangedRow(forms, listAction !== null, () => document.querySelector("main"));
  const openDetail = (form: FormSummaryResponse, trigger: HTMLElement | null) => open(form.id, trigger, rows.indexOf(form));
  const identity = (form: FormSummaryResponse) => formIdentity(form, label(form), canDecide ? formPendingLink(form, t) : null, t, (trigger) => openDetail(form, trigger));
  const entryOf = (form: FormSummaryResponse) => canCreate && isFormActivePublished(form)
    ? entryAction(form, t, navigate) : undefined;
  const rowActions = (form: FormSummaryResponse) => {
    const entry = entryOf(form);
    // Quien solo consulta ya tiene la ficha en el nombre: el ⋮ no diría otra cosa.
    if (!entry && !canDesign && !canPublish) return null;
    const viewDetail = t("common:actions.viewDetail");
    return (
      <RowActions
        label={t("forms:form.moreActions", { name: label(form) })}
        title={label(form)}
        showMenuTitle={repeated(form)}
        actions={[
          { label: viewDetail, accessibleName: viewDetail, icon: Eye, onSelect: (trigger) => openDetail(form, trigger) },
          ...(entry ? [entry] : []),
          ...(canDesign || canPublish ? formRowActions(form, {
            canManage: canDesign, canPublish, t, formatInteger: format.formatInteger, open: setListAction,
            navigate: (to) => { void navigate(to, { state: origin(form.id) }); },
          }) : []),
        ]}
      />
    );
  };
  const columns: Column<FormSummaryResponse>[] = createFormColumns(t, format, identity);
  if (canDesign || canPublish || rows.some(entryOf)) {
    columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions });
  }
  const effectiveSort = normalizeSort(pagination.sort, allowedSortFields, canDecide);
  const filtered = Boolean(query.status || query.folderId || query.withoutFolder || pagination.search);
  const deactivatedCount = counts.data?.deactivated ?? 0;
  // Sin activos pero con dados de baja, la barra queda: es por donde se llega a ellos (E17).
  const emptyList = !filtered && !query.search && !forms.isPlaceholderData && forms.data?.totalCount === 0 && deactivatedCount === 0;
  // «5 activos · 1 dado de baja» (FRM-Formularios-17); con «Dados de baja» elegido, solo esos.
  const statusSummary = counts.data
    ? query.status === deactivatedValue
      ? t("forms:forms.summaryDeactivated", countOf(format, counts.data.deactivated))
      : counts.data.all === 0 && deactivatedCount === 0
        ? t("forms:forms.summaryEmpty")
        : <>
          <span>{t("forms:forms.summaryActive", countOf(format, counts.data.all))}</span>
          {deactivatedCount > 0 ? <><SublineSeparator /><span>{t("forms:forms.summaryDeactivated", countOf(format, deactivatedCount))}</span></> : null}
        </>
    : counts.isError ? null : undefined;
  // Los que tienen algo por aprobar no están en `filter-counts`: se cuentan con su propia lista, solo si se eligió ese estado.
  const pendingTotal = useStatusTotal(query.status === pendingApprovalStatus ? query : {}, forms,
    { page: 1, pageSize: 10, sort: normalizeSort(undefined, allowedSortFields, canDecide), status: query.status }, formsQueryKey, fetchForms);
  const summary = query.status !== pendingApprovalStatus ? statusSummary
    : pendingTotal == null ? pendingTotal : t("forms:approval.formsSummary", countOf(format, pendingTotal));

  const statusFilter = statusFilterOf(t, query.status ?? undefined, (value) => filters.setFilter("status", value), [
    { value: "Published", label: t("forms:forms.filters.published") },
    { value: "Drafts", label: t("forms:forms.filters.drafts") },
    { value: deactivatedValue, label: t("forms:forms.filters.deactivated") },
    ...pendingFilter(t, canDecide),
  ]);

  return <>
    <FormsListLayout<FormSummaryResponse>
      summary={summary}
      canDesign={canDesign}
      author={canStartAuthoring(me, "forms.manage") ? me : undefined}
      columns={columns}
      sortColumns={formSortColumns(t, { canReadRecords, canDecide, whatsAppConnected: rows[0]?.whatsAppConnected })}
      rows={rows}
      mobileRow={(form) => compactRow(identity(form), formSummary(form, t, format), rowActions(form))}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[statusFilter, folderFilter]}
      filtered={filtered}
      emptyList={emptyList}
      onClear={filters.clear}
      result={forms}
      paginationProps={paginationProps}
    />
    {selection && !listAction && rows.some((form) => form.id === selection.id) ? <QuickDetail<FormSummaryResponse> selection={selection} onClose={close}
      title={t("forms:form.screen")} queryKey={formsQueryKey(query)} matches={(form) => form.id === selection.id} onMissing={() => forms.refetch()}
      // Las respuestas y lo que espera aprobación vienen en la fila y no en el formulario: se relee la misma página, que
      // también pone al día la lista.
      load={async (signal) => {
        const page = await fetchForms(query, signal);
        const form = page.items.find((item) => item.id === selection.id);
        if (form) client.setQueryData(formsQueryKey(query), page);
        return form;
      }}
      footer={(form) => <Button variant="outline" asChild className="min-h-11 max-md:w-full">
        <Link to={formPath(form.id)} state={origin(form.id)}>{t(canDesign ? "forms:forms.actions.edit" : "forms:forms.actions.view")}</Link>
      </Button>}>
      {(form) => formDetail(form, label(form), t, { canReadRecords, canDecide })}
    </QuickDetail> : null}
    {/* Con `?proposal=<id>` de un borrado que propone el asistente, la confirmación abre sobre el formulario que nombra (E17 F6). */}
    {listAction ? <FormListActionDialog action={listAction} canManageFolders={canDesign}
      onClose={() => { changed(listAction.form.id, listAction.trigger); setListAction(null); }} /> : <RemoveFormProposalDialog canManage={canDesign} />}
  </>;
}

function FormsOverviewView({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const navigate = useNavigate();
  const canCreate = canCreateFormRecords(me);
  const canDecide = canDecideFormApprovals(me);

  const { filters, pagination, query, result: overview, paginationProps } = usePagedQuery({
    filterKeys: overviewFilterKeys,
    defaultSort: normalizeSort(undefined, validOverviewSortFields, canDecide),
    toQuery: (page, values): FormsOverviewQuery => ({
      ...page,
      sort: normalizeSort(page.sort, validOverviewSortFields, canDecide),
      status: canDecide && values.status === pendingApprovalStatus ? pendingApprovalStatus : overviewStatusFilters.find((entry) => entry === values.status),
      ...parseFolderFilter(values.folder),
    }),
    queryKey: formsOverviewQueryKey,
    queryFn: fetchFormsOverview,
    meta: { silent: true, blocksView: true },
  });
  const folderFilter = useFolderFilter("forms", filters.values.folder, (value) => filters.setFilter("folder", value));

  // El resumen cuenta los del estado elegido sin la búsqueda: «4 activos» o «1 dado de baja» (FRM-Formularios-17).
  const total = useStatusTotal(query, overview,
    { page: 1, pageSize: 10, sort: normalizeSort(undefined, validOverviewSortFields, canDecide), status: query.status }, formsOverviewQueryKey, fetchFormsOverview);

  const rows = overview.data?.items ?? [];
  const identity = (form: FormOverviewResponse) => formLinkIdentity(form, formRecordsPath(form.id), canDecide ? formPendingLink(form, t) : null);
  const rowActions = (form: FormOverviewResponse) => canCreate ? entryRowActions(form, t, navigate) : null;
  const columns = createFormOverviewColumns(t, identity);
  if (rows.some(rowActions)) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions });
  const effectiveSort = normalizeSort(pagination.sort, validOverviewSortFields, canDecide);
  const filtered = Boolean(query.status || query.folderId || query.withoutFolder || pagination.search);
  const noActive = !filtered && !query.search && !overview.isPlaceholderData && overview.data?.totalCount === 0;
  // Sin activos, la barra se va solo si tampoco hay dados de baja: sin `filter-counts`, lo pregunta la primera página de
  // «Dados de baja», la misma que se lee al elegirlo (E17).
  const deactivatedFirstPage: FormsOverviewQuery = { page: 1, pageSize: 10, sort: "name", status: deactivatedValue };
  const deactivated = useQuery({
    queryKey: formsOverviewQueryKey(deactivatedFirstPage),
    queryFn: ({ signal }) => fetchFormsOverview(deactivatedFirstPage, signal),
    enabled: noActive,
    meta: { silent: true },
  });
  const hasDeactivated = (deactivated.data?.totalCount ?? 0) > 0;
  const emptyList = noActive && !hasDeactivated;
  // Sin activos, el resumen espera a saber si hay dados de baja, para no decir «Sin formularios» y cambiarlo enseguida.
  const summary = total == null ? total
    : noActive && deactivated.isPending ? undefined
    : query.status === pendingApprovalStatus ? t("forms:approval.formsSummary", countOf(format, total))
    : query.status === deactivatedValue ? t("forms:forms.summaryDeactivated", countOf(format, total))
    : total === 0 && !hasDeactivated ? t("forms:forms.summaryEmpty")
    : t("forms:forms.summaryActive", countOf(format, total));

  const statusFilter = statusFilterOf(t, query.status ?? undefined, (value) => filters.setFilter("status", value), [
    { value: deactivatedValue, label: t("forms:forms.filters.deactivated") },
    ...pendingFilter(t, canDecide),
  ]);

  return (
    <FormsListLayout<FormOverviewResponse>
      summary={summary}
      canDesign={false}
      columns={columns}
      sortColumns={formOverviewSortColumns(t, canDecide)}
      rows={rows}
      mobileRow={(form) => compactRow(identity(form), t("forms:records.phoneSummaryTotal", countOf(format, form.recordCount)), rowActions(form))}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[statusFilter, folderFilter]}
      filtered={filtered}
      emptyList={emptyList}
      onClear={filters.clear}
      result={overview}
      paginationProps={paginationProps}
    />
  );
}

function FormsOwnEntriesView({ canDecide }: { canDecide: boolean }) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const navigate = useNavigate();
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys: overviewFilterKeys,
    defaultSort: "name",
    toQuery: (page, values): FormEntryListQuery => ({
      ...page,
      sort: ownSorts.find((sort) => sort === page.sort) ?? "name",
      status: values.status === "deactivated" ? "deactivated" : undefined,
      ...parseFolderFilter(values.folder),
    }),
    queryKey: formEntriesQueryKey,
    queryFn: fetchFormEntries,
    meta: { silent: true, blocksView: true },
  });
  const folderFilter = useFolderFilter("forms", filters.values.folder, (value) => filters.setFilter("folder", value));
  const rows = result.data?.items ?? [];
  const identity = (form: FormEntryListItem) => formLinkIdentity(form, formRecordsPath(form.id));
  const rowActions = (form: FormEntryListItem) => entryRowActions(form, t, navigate);
  const columns = createOwnEntryColumns(t, identity);
  if (rows.some(rowActions)) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions });
  const filtered = Boolean(query.status || query.folderId || query.withoutFolder || pagination.search);
  const noActive = !filtered && !query.search && !result.isPlaceholderData && result.data?.totalCount === 0;
  const deactivatedPage: FormEntryListQuery = { page: 1, pageSize: 10, sort: "name", status: "deactivated" };
  const deactivated = useQuery({
    queryKey: formEntriesQueryKey(deactivatedPage), queryFn: ({ signal }) => fetchFormEntries(deactivatedPage, signal),
    enabled: noActive, meta: { silent: true },
  });
  const nothingElse = deactivated.data?.totalCount === 0 && !canDecide;
  const emptyList = noActive && nothingElse;
  const total = useStatusTotal(query, result, { page: 1, pageSize: 10, sort: "name", status: query.status }, formEntriesQueryKey, fetchFormEntries);
  const summary = total == null ? total
    : noActive && deactivated.isPending ? undefined
    : query.status === "deactivated" ? t("forms:forms.summaryDeactivated", countOf(format, total))
    : total === 0 && nothingElse ? t("forms:forms.summaryEmpty")
    : t("forms:forms.summaryActive", countOf(format, total));

  return <FormsListLayout<FormEntryListItem>
    summary={summary} canDesign={false} columns={columns} sortColumns={ownEntrySortColumns(t)} rows={rows}
    mobileRow={(form) => compactRow(identity(form), lastOwnEntry(form, t), rowActions(form))}
    sort={query.sort} onSortChange={pagination.setSort} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
    filterItems={[statusFilterOf(t, query.status, (value) => filters.setFilter("status", value), [
      { value: "deactivated", label: t("forms:forms.filters.deactivated") },
      ...pendingFilter(t, canDecide),
    ]), folderFilter]}
    filtered={filtered} emptyList={emptyList} onClear={filters.clear} result={result} paginationProps={paginationProps}
  />;
}

/**
 * Listado «Formularios» (tableros LC4-V4A-Formularios y su M-, E14 F2, E15 F2 y E17 F2):
 * con `forms.read` lee `GET /api/organization/forms` (+ `filter-counts`), con «Dados de baja» en «Estado», la ficha breve en el
 * nombre y el ⋮ de cada fila; quien solo tiene `formrecords.read` lee `GET /api/organization/forms/overview`, filtra Activos o Dados de baja y su
 * nombre abre «Respuestas» (275).
 */
function FormsApprovalsView({ canCreate }: { canCreate: boolean }) {
  const { t } = useTranslation(["forms", "common"]);
  const { filters, pagination, query, result, paginationProps } = usePagedQuery({
    filterKeys: canCreate ? overviewFilterKeys : approvalOnlyFilterKeys,
    toQuery: ({ page, pageSize, search }, values): FormWorkflowSearchQuery => ({
      page,
      pageSize,
      search,
      ...parseFolderFilter(values.folder),
    }),
    queryKey: pendingFormApprovalsQueryKey,
    queryFn: fetchPendingFormApprovals,
    meta: { silent: true, blocksView: true },
  });
  const folderFilter = useFolderFilter("forms", filters.values.folder, (value) => filters.setFilter("folder", value));
  type PendingForm = PagedPendingFormApprovals["items"][number];
  const identity = (form: PendingForm) => formLinkIdentity(form, formApprovalQueuePath(form.id));
  const filtered = Boolean(query.folderId || query.withoutFolder || pagination.search);
  return <FormsListLayout
    summary={null} canDesign={false} columns={createApprovalColumns(t, identity)} sortColumns={noSort} rows={result.data?.items ?? []}
    mobileRow={(form) => compactRow(identity(form), t("forms:approval.pendingCount", { count: form.pending ?? 0 }))}
    searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
    sort={undefined} onSortChange={pagination.setSort} filtered={filtered}
    filterItems={[
      ...(canCreate ? [statusFilterOf(t, pendingApprovalStatus, (value) => filters.setFilter("status", value), [
        { value: "deactivated", label: t("forms:forms.filters.deactivated") }, ...pendingFilter(t, true),
      ])] : []),
      folderFilter,
    ]}
    emptyList={!canCreate && !filtered && !result.isPlaceholderData && result.data?.totalCount === 0}
    emptyTitle={!filtered ? t("forms:approval.noPending") : undefined}
    onClear={filters.clear} result={result} paginationProps={paginationProps}
  />;
}

/** Abre el diseño, las respuestas propias o las aprobaciones según los permisos de la persona. */
export function FormsPage({ me }: ModuleContentProps) {
  const [params] = useSearchParams();
  const canCreate = canCreateFormRecords(me);
  const canDecide = canDecideFormApprovals(me);
  if (canReadForms(me)) return <FormsDefinitionsView me={me} />;
  if (canReadFormRecords(me)) return <FormsOverviewView me={me} />;
  if (canCreate && (!canDecide || params.get("status") !== pendingApprovalStatus)) return <FormsOwnEntriesView canDecide={canDecide} />;
  return <FormsApprovalsView canCreate={canCreate} />;
}
