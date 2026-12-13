import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { Ban, BookOpen, ChevronDown, Copy, Eye, FilePlus2, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { FilterBar, type FilterBarFilter } from "@/shared/ui/FilterBar";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { Pagination, type PaginationProps } from "@/shared/ui/Pagination";
import { RowActions, type RowAction } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { homeOf } from "@/tenancy/access";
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
import { canStartAuthoring, startAuthoring } from "../assistant/startAuthoring";
import {
  createFormColumns,
  createFormOverviewColumns,
  createOwnEntryColumns,
  formOverviewPhoneRow,
  formOwnEntryPhoneRow,
  formPath,
  formPendingColumn,
  formPendingField,
  formPhoneRow,
  formReactivatePath,
} from "../columns";
import { CopyFormDialog } from "../components/CopyFormDialog";
import { DeactivateFormDialog, RemoveFormDialog, RemoveFormProposalDialog } from "../components/LifecycleDialogs";
import { isFormActivePublished, isFormDeactivated, openPublicationReason, removeDisabledReason } from "../lib/formLifecycle";
import { canCreateFormRecords, canDecideFormApprovals, canReadFormRecords, canReadForms, formApprovalQueuePath, formEntryPath, formsPath,
  templateLibraryPath } from "../registration";

const formFilterKeys = ["status"] as const;
const overviewFilterKeys = ["status"] as const;
/** «Estado» (79 y 262): sin nada elegido, los activos (publicados y borradores); «Dados de baja», aparte (E17). */
const statusFilters = ["Published", "Drafts", "Deactivated"] as const;
/** Quien solo ve respuestas filtra Activos o Dados de baja (E17): si no, no llegaría a las respuestas de un dado de baja. */
const overviewStatusFilters = ["Deactivated"] as const;
const deactivatedValue = "Deactivated";
const allValue = "all";
const pendingApprovalStatus = "pendingApproval";
const noFilters = [] as const;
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

function entryPhoneButton(form: { id: string; name: string }, action: RowAction | undefined, t: TFunction, inHeader = false): ReactNode {
  if (!action) return undefined;
  const name = t("forms:forms.actions.entryForm", { name: form.name });
  const className = inHeader ? "h-11 min-w-20 rounded-[0.625rem]" : undefined;
  return action.disabledReason
    ? <Button type="button" variant="outline" className={className} aria-label={name} disabledReason={action.disabledReason}>{action.label}</Button>
    : <Button variant="outline" className={className} asChild><Link to={formEntryPath(form.id)} aria-label={name}>{action.label}</Link></Button>;
}

/** Lo elegido en el ⋮ de una fila que se abre sobre la lista (M-FRM-Formularios-17: «Copiar», «Dar de baja» y «Borrar»). */
interface FormListAction {
  readonly kind: "copy" | "deactivate" | "remove";
  readonly form: FormSummaryResponse;
  /** El ⋮ de la fila, que recupera el foco cuando se cierra el diálogo. */
  readonly trigger: HTMLButtonElement | null;
}

/**
 * El diálogo de lo elegido en el ⋮, sobre la lista, con `listAction` y su cierre: «Dar de baja» y «Borrar», LifecycleDialogs
 * (E17 F3), con el foco de vuelta en el ⋮ de la fila; «Copiar», CopyFormDialog (E17 F4), que al terminar abre la copia.
 */
function FormListActionDialog({ action, onClose }: { readonly action: FormListAction; readonly onClose: () => void }): ReactNode {
  if (action.kind === "deactivate") return <DeactivateFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
  if (action.kind === "remove") return <RemoveFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
  return <CopyFormDialog form={action.form} returnFocusTo={action.trigger} onClose={onClose} />;
}

/**
 * El ⋮ de una fila (FRM-Formularios-17, 261), por estado y permiso: Editar (o Ver, sin «Administrar formularios»),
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
      : { ...option("view"), icon: Eye, onSelect: () => navigate(formPath(form.id)) },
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

function FormsListLayout<TRow extends { id: string }>({
  summary,
  canDesign,
  canAuthor,
  columns,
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
  summary: ReactNode;
  canDesign: boolean;
  canAuthor?: boolean;
  columns: readonly Column<TRow>[];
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
  const authoring = canAuthor ? <Button asChild variant="outline">
    <Link to={homeOf("business")} {...startAuthoring(t("forms:authoring.formPrompt"), "Form")}>{t("forms:authoring.start")}</Link>
  </Button> : null;

  return (
    <Page
      title={t("forms:nav.forms")}
      // Tablero FRM-Formularios «Cargando» y «Error»: sin resumen mientras la lista no llegó, aunque filter-counts respondiera.
      summary={result.isPending || result.error ? undefined : summary}
      phoneBody="flush"
      fab={canDesign ? { label: newLabel, onClick: () => setChooseSource(true) } : undefined}
      actions={canDesign ? <>{authoring}<DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button">
          <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{newLabel}<ChevronDown aria-hidden="true" className="size-3.5" />
        </Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link to={newFormPath}><FilePlus2 aria-hidden="true" />{fromScratch}</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to={templateLibraryPath}><BookOpen aria-hidden="true" />{fromTemplate}</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu></> : undefined}
    >
      <div className="flex flex-col gap-3 md:gap-3.5">
        {emptyList && !phone ? null : (
          <FilterBar
            sort={emptyList ? undefined : { columns, value: sort, onChange: onSortChange }}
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
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable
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
      </div>
      {canDesign && phone ? <Dialog open={chooseSource} onOpenChange={setChooseSource}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
          <DialogHeader><DialogTitle>{newLabel}</DialogTitle></DialogHeader>
          <DialogBody>
            <Button asChild variant="outline"><Link to={newFormPath}>{fromScratch}</Link></Button>
            {authoring}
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
    }),
    queryKey: formsQueryKey,
    queryFn: fetchForms,
    meta: { silent: true, blocksView: true },
  });

  const counts = useQuery({
    queryKey: formFilterCountsQueryKey,
    queryFn: ({ signal }) => fetchFormFilterCounts(signal),
    meta: { silent: true },
  });

  const entryOf = (form: FormSummaryResponse) => canCreate && isFormActivePublished(form)
    ? entryAction(form, t, navigate) : undefined;
  const rowActions = (form: FormSummaryResponse, phone = false) => {
    const entry = phone ? undefined : entryOf(form);
    const existing = canDesign || canPublish ? formRowActions(form, {
      canManage: canDesign, canPublish, t, formatInteger: format.formatInteger, navigate, open: setListAction,
    }) : [];
    if (!entry && existing.length === 0) return null;
    return (
    <RowActions
      label={t("forms:form.moreActions", { name: form.name })}
      title={form.name}
      actions={entry ? [entry, ...existing] : existing}
    />
    );
  };
  // Solo con «Ver formularios» el ⋮ diría solo «Ver», lo mismo que el clic en la fila: no va («Solo lectura» de FRM-Formularios-17).
  const whatsAppConnected = forms.data?.items[0]?.whatsAppConnected;
  const columns: Column<FormSummaryResponse>[] = createFormColumns(t, { canReadRecords, whatsAppConnected });
  if (canDecide) columns.push(formPendingColumn(t));
  if (canDesign || canPublish || forms.data?.items.some(entryOf)) {
    columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: (form) => rowActions(form) });
  }
  const effectiveSort = normalizeSort(pagination.sort, allowedSortFields, canDecide);
  const filtered = Boolean(query.status || pagination.search);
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
    : undefined;
  const pendingTotal = !query.search && !forms.isPlaceholderData ? forms.data?.totalCount : undefined;
  const summary = query.status !== pendingApprovalStatus ? statusSummary
    : pendingTotal === undefined ? undefined : t("forms:approval.formsSummary", countOf(format, pendingTotal));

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
      canAuthor={canStartAuthoring(me, "forms.manage")}
      columns={columns}
      rows={forms.data?.items ?? []}
      mobileRow={(form) => formPhoneRow(form, t, { canReadRecords, canDecide, whatsAppConnected, actions: rowActions(form, true), entry: entryPhoneButton(form, entryOf(form), t) })}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[statusFilter]}
      filtered={filtered}
      emptyList={emptyList}
      onClear={filters.clear}
      result={forms}
      paginationProps={paginationProps}
    />
    {/* Con `?proposal=<id>` de un borrado que propone el asistente, la confirmación abre sobre el formulario que nombra (E17 F6). */}
    {listAction ? <FormListActionDialog action={listAction} onClose={() => setListAction(null)} /> : <RemoveFormProposalDialog canManage={canDesign} />}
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
    }),
    queryKey: formsOverviewQueryKey,
    queryFn: fetchFormsOverview,
    meta: { silent: true, blocksView: true },
  });

  // El resumen cuenta los del estado elegido sin la búsqueda: «4 activos» o «1 dado de baja» (FRM-Formularios-17).
  const statusFirstPage: FormsOverviewQuery = { page: 1, pageSize: 10, sort: "name", status: query.status };
  const unfilteredTotal = useQuery({
    queryKey: formsOverviewQueryKey(statusFirstPage),
    queryFn: ({ signal }) => fetchFormsOverview(statusFirstPage, signal),
    enabled: Boolean(query.search),
    meta: { silent: true },
  });

  const rows = overview.data?.items ?? [];
  const columns = createFormOverviewColumns(t);
  if (canDecide) columns.push(formPendingColumn(t));
  const entryOf = (form: FormOverviewResponse) => canCreate ? entryAction(form, t, navigate) : undefined;
  if (rows.some(entryOf)) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: (form) => {
    const action = entryOf(form);
    return action ? <RowActions label={t("forms:form.moreActions", { name: form.name })} title={form.name} actions={[action]} /> : null;
  } });
  const effectiveSort = normalizeSort(pagination.sort, validOverviewSortFields, canDecide);
  const filtered = Boolean(query.status || pagination.search);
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
  const total =
    query.search || overview.isPlaceholderData ? unfilteredTotal.data?.totalCount : overview.data?.totalCount;
  // Sin activos, el resumen espera a saber si hay dados de baja, para no decir «Sin formularios» y cambiarlo enseguida.
  const summary = total !== undefined && !(noActive && deactivated.isPending)
    ? query.status === pendingApprovalStatus
      ? t("forms:approval.formsSummary", countOf(format, total))
      : query.status === deactivatedValue
      ? t("forms:forms.summaryDeactivated", countOf(format, total))
      : total === 0 && !hasDeactivated
        ? t("forms:forms.summaryEmpty")
        : t("forms:forms.summaryActive", countOf(format, total))
    : undefined;

  const statusFilter = statusFilterOf(t, query.status ?? undefined, (value) => filters.setFilter("status", value), [
    { value: deactivatedValue, label: t("forms:forms.filters.deactivated") },
    ...pendingFilter(t, canDecide),
  ]);

  return (
    <FormsListLayout<FormOverviewResponse>
      summary={summary}
      canDesign={false}
      columns={columns}
      rows={rows}
      mobileRow={(form) => formOverviewPhoneRow(form, t, entryPhoneButton(form, entryOf(form), t), canDecide)}
      sort={effectiveSort}
      onSortChange={pagination.setSort}
      searchValue={pagination.search ?? ""}
      onSearchChange={pagination.setSearch}
      filterItems={[statusFilter]}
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
    }),
    queryKey: formEntriesQueryKey,
    queryFn: fetchFormEntries,
    meta: { silent: true, blocksView: true },
  });
  const rows = result.data?.items ?? [];
  const columns = createOwnEntryColumns(t);
  if (rows.some((row) => !row.deactivatedAtUtc)) columns.push({ id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: (form) => {
    const action = entryAction(form, t, navigate);
    return action ? <RowActions label={t("forms:form.moreActions", { name: form.name })} title={form.name} actions={[action]} /> : null;
  } });
  const filtered = Boolean(query.status || pagination.search);
  const noActive = !filtered && !result.isPlaceholderData && result.data?.totalCount === 0;
  const deactivatedPage: FormEntryListQuery = { page: 1, pageSize: 10, sort: "name", status: "deactivated" };
  const deactivated = useQuery({
    queryKey: formEntriesQueryKey(deactivatedPage), queryFn: ({ signal }) => fetchFormEntries(deactivatedPage, signal),
    enabled: noActive, meta: { silent: true },
  });
  const emptyList = noActive && deactivated.data?.totalCount === 0 && !canDecide;
  const total = result.isPlaceholderData ? undefined : result.data?.totalCount;
  const summary = total === undefined || query.search || (noActive && deactivated.isPending)
    ? undefined
    : query.status === "deactivated" ? t("forms:forms.summaryDeactivated", countOf(format, total))
      : emptyList ? t("forms:forms.summaryEmpty") : t("forms:forms.summaryActive", countOf(format, total));

  return <FormsListLayout<FormEntryListItem>
    summary={summary} canDesign={false} columns={columns} rows={rows}
    mobileRow={(form) => formOwnEntryPhoneRow(form, t, entryPhoneButton(form, entryAction(form, t, navigate), t, true))}
    sort={query.sort} onSortChange={pagination.setSort} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
    filterItems={[statusFilterOf(t, query.status, (value) => filters.setFilter("status", value), [
      { value: "deactivated", label: t("forms:forms.filters.deactivated") },
      ...pendingFilter(t, canDecide),
    ])]}
    filtered={filtered} emptyList={emptyList} onClear={filters.clear} result={result} paginationProps={paginationProps}
  />;
}

/**
 * Listado «Formularios» (tableros FRM-Formularios-17 y M-FRM-Formularios-17, E14 F2, E15 F2 y E17 F2):
 * con `forms.read` lee `GET /api/organization/forms` (+ `filter-counts`), con «Dados de baja» en «Estado» y el ⋮ de cada
 * fila; quien solo tiene `formrecords.read` lee `GET /api/organization/forms/overview`, filtra Activos o Dados de baja y su
 * nombre abre «Respuestas» (275).
 */
function FormsApprovalsView({ canCreate }: { canCreate: boolean }) {
  const { t } = useTranslation(["forms", "common"]);
  const { filters, pagination, result, paginationProps } = usePagedQuery({
    filterKeys: canCreate ? overviewFilterKeys : noFilters,
    toQuery: ({ page, pageSize, search }): FormWorkflowSearchQuery => ({ page, pageSize, search }),
    queryKey: pendingFormApprovalsQueryKey,
    queryFn: fetchPendingFormApprovals,
    meta: { silent: true, blocksView: true },
  });
  type PendingForm = PagedPendingFormApprovals["items"][number];
  const columns: Column<PendingForm>[] = [
    { id: "name", header: t("forms:forms.columns.name"), type: "custom", mobile: "primary",
      cell: (form) => <Link className="font-medium hover:underline" to={formApprovalQueuePath(form.id)}>{form.name}</Link> },
    formPendingColumn(t, false),
  ];
  const filtered = Boolean(pagination.search);
  return <FormsListLayout
    summary={undefined} canDesign={false} columns={columns} rows={result.data?.items ?? []}
    mobileRow={(form) => <ListCard to={formApprovalQueuePath(form.id)} title={form.name} fields={[formPendingField(form, t, true)]} />}
    searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
    sort={undefined} onSortChange={pagination.setSort} filtered={filtered}
    filterItems={canCreate ? [statusFilterOf(t, pendingApprovalStatus, (value) => filters.setFilter("status", value), [
      { value: "deactivated", label: t("forms:forms.filters.deactivated") }, ...pendingFilter(t, true),
    ])] : []}
    emptyList={!canCreate && !filtered && !result.isPlaceholderData && result.data?.totalCount === 0}
    emptyTitle={!filtered ? t("forms:approval.noPending") : undefined}
    onClear={() => pagination.setSearch("")} result={result} paginationProps={paginationProps}
  />;
}

export function FormsPage({ me }: ModuleContentProps) {
  const [params] = useSearchParams();
  const canCreate = canCreateFormRecords(me);
  const canDecide = canDecideFormApprovals(me);
  if (canReadForms(me)) return <FormsDefinitionsView me={me} />;
  if (canReadFormRecords(me)) return <FormsOverviewView me={me} />;
  if (canCreate && (!canDecide || params.get("status") !== pendingApprovalStatus)) return <FormsOwnEntriesView canDecide={canDecide} />;
  return <FormsApprovalsView canCreate={canCreate} />;
}
