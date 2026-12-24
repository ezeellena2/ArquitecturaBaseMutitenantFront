import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, IdCard, Pencil, Plus, RotateCcw, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import {
  assistantActionKey, assistantProposalParam, useAssistantProposal, useAssistantProposalQuery, useDropAssistantProposal, useLoadAssistantProposalOnce,
} from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { toastSuccess } from "@/shared/ui/sonner";
import { Surface } from "@/shared/ui/Surface";
import { catalogOffersQueryRoot } from "../api/catalogs";
import {
  fetchPersonData, fetchPersonDataValues, personDataListQueryKey, personDataQueryRoot, personDataValuesQueryKey, updatePersonData, type PersonDataQuery, type PersonDataValuesQuery,
} from "../api/personData";
import type { FormPersonDataRow, FormPersonDataValuesRow } from "../api/types";
import {
  createPeopleColumns, createPersonDataColumns, personDataDetail, personDataPhoneRow, personDataSortColumns, personPhoneRow,
} from "../components/personData/PersonDataColumns";
import { PersonDataDialog, type PersonDataDialogProposal } from "../components/personData/PersonDataDialog";
import { activePersonDataPageSize, peopleNameSort, peopleSort, peopleWithoutData, personDataLimits } from "../lib/personData";
import { personDataCreateAction, personDataEditAction, personDataProposalBase, toProposedPersonData } from "../lib/personDataProposal";

const noFilters = [] as const;
const activeQuery: PersonDataQuery = { page: 1, pageSize: activePersonDataPageSize, status: "Active" };
/** La ficha de una persona, donde se cargan sus valores (la pestaña «Datos», F3). */
const memberPath = (memberId: string) => `/org/usuarios/${encodeURIComponent(memberId)}`;
const barInBox = "rounded-none border-0 md:p-4";
const box = "overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3";

/**
 * Un dato como está guardado, buscado por su nombre o su clave y elegido por su identidad (no hay lectura por id): puede estar
 * dado de baja o fuera de la página que se ve. `null` si ya no está.
 */
async function fetchSavedData(id: string, search: string, signal: AbortSignal): Promise<FormPersonDataRow | null> {
  const found = await fetchPersonData({ page: 1, pageSize: activePersonDataPageSize, search }, signal);
  return found.items.find((item) => item.id === id) ?? null;
}

/**
 * «Datos de las personas» (LC4-V4A-Datos), en Administración, con `formpersondata.manage`. «Datos» es una lista compacta con su
 * ficha breve; con el tope de activos, «Agregar dato» y «Reactivar» quedan apagados con su motivo (211). «Personas» compara
 * valores, así que sigue siendo una tabla con una columna por dato activo; pide además `users.read`, y su ⋮, `users.manage`.
 * La pestaña y el orden de cada lista viven en la dirección: «Datos» con el prefijo `datos.`.
 */
export function PersonDataPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const granted = me.effectivePermissions.organization;
  const canReadPeople = granted.includes("users.read");
  const canEditPeople = granted.includes("users.manage");
  const client = useQueryClient();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [params] = useSearchParams();
  const updateParams = useQueryUpdate();
  const tab = params.get("tab") === "people" ? "people" : "data";
  const [editing, setEditing] = useState<{ row: FormPersonDataRow | null; trigger: HTMLElement | null; proposal?: PersonDataDialogProposal } | null>(null);

  // La propuesta del asistente (B13, F7): agregar o editar un dato abre su diálogo con lo propuesto, sin guardar. Editar espera
  // el dato como está guardado, para aplicar lo propuesto sobre él.
  const proposalRead = useAssistantProposalQuery(params.get(assistantProposalParam)).data;
  const editTarget = proposalRead?.kind === "action" && proposalRead.state === "new"
    && assistantActionKey(proposalRead.action, proposalRead.version) === personDataEditAction ? proposalRead.target ?? null : null;
  const target = useQuery({
    queryKey: [...personDataQueryRoot, "proposal-target", editTarget?.id ?? ""],
    queryFn: ({ signal }) => fetchSavedData(editTarget!.id, editTarget!.label, signal),
    enabled: editTarget !== null, staleTime: Infinity, meta: { silent: true },
  });
  const targetRow = editTarget ? target.data ?? undefined : undefined;
  const editBase = useMemo(() => targetRow && personDataProposalBase(targetRow, (type) => format.formatEnum("FormPersonDataType", type)), [targetRow, format]);
  const createProposal = useAssistantProposal(personDataCreateAction, toProposedPersonData);
  const editProposal = useAssistantProposal(personDataEditAction, toProposedPersonData, editBase);
  const proposed = createProposal.status === "ready" ? { row: null, proposal: createProposal }
    : editProposal.status === "ready" && targetRow ? { row: targetRow, proposal: editProposal } : undefined;
  useLoadAssistantProposalOnce(proposed && { proposalId: proposed.proposal.proposalId, ...proposed },
    (ready) => setEditing({ row: ready.row, trigger: null, proposal: ready.proposal }));
  const dropProposal = useDropAssistantProposal();
  const closeDialog = () => {
    // Cerrado, el diálogo de la propuesta no vuelve a abrir: la pantalla queda como siempre.
    if (editing?.proposal) dropProposal();
    setEditing(null);
  };

  const data = usePagedQuery({
    filterKeys: noFilters, prefix: "datos.",
    toQuery: ({ page, pageSize, sort, search }): PersonDataQuery => ({ page, pageSize, sort, search }),
    queryKey: personDataListQueryKey, queryFn: fetchPersonData, meta: { silent: true, blocksView: true },
  });
  // Los datos activos en su posición: las columnas de «Personas», el tope y el resumen.
  const active = useQuery({ queryKey: personDataListQueryKey(activeQuery), queryFn: ({ signal }) => fetchPersonData(activeQuery, signal), meta: { silent: true } });
  const activeData = active.data?.items ?? [];
  const activeIds = activeData.map((item) => item.id);
  const people = usePagedQuery({
    filterKeys: noFilters, defaultSort: peopleNameSort,
    toQuery: ({ page, pageSize, sort, search }): PersonDataValuesQuery => ({ page, pageSize, search, ...peopleSort(sort, activeIds).query }),
    queryKey: personDataValuesQueryKey, queryFn: fetchPersonDataValues, enabled: canReadPeople && active.isSuccess && tab === "people", meta: { silent: true },
  });
  const peopleTableSort = peopleSort(people.pagination.sort, activeIds).table;

  const full = active.data !== undefined && active.data.totalCount >= personDataLimits.active;
  const fullReason = full ? t("forms:personData.full", { max: format.formatInteger(personDataLimits.active) }) : undefined;
  const openNew = () => setEditing({ row: null, trigger: null });

  const list = data.result;
  const rows = list.data?.items ?? [];
  const { selection, open, close } = useQuickDetail(JSON.stringify(["personData", tab, data.query]), list.isFetching);
  const showDetail = (item: FormPersonDataRow, trigger: HTMLElement | null) => open(item.id, trigger, rows.indexOf(item));
  const selected = rows.find((item) => item.id === selection?.id);

  const [deactivating, setDeactivating] = useState<{ row: FormPersonDataRow; trigger: HTMLElement | null } | null>(null);
  // La relectura deja la lista inerte y suelta el foco: al terminar, vuelve al ⋮ de la fila.
  const changedTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (list.isFetching || !changedTrigger.current) return;
    if (document.activeElement === document.body && changedTrigger.current.isConnected) changedTrigger.current.focus();
    changedTrigger.current = null;
  }, [list.isFetching]);
  // El mismo `PUT` de «Editar», con lo guardado y su versión: ni el tipo ni el catálogo cambian, así que no borra valores.
  const setActive = useMutation({
    mutationFn: ({ row, isActive }: { row: FormPersonDataRow; isActive: boolean; trigger: HTMLElement | null }) => updatePersonData(row.id,
      { name: row.name, type: row.type, catalogId: row.catalogId, isActive, version: row.version, confirmValueRemoval: false }),
    onSuccess: (_result, { row, isActive }) => toastSuccess(t(isActive ? "forms:personData.reactivated" : "forms:personData.deactivated", { name: row.name })),
    onError: (error) => toastActionError(error, t),
    onSettled: (_result, _error, { trigger }) => {
      changedTrigger.current = trigger;
      setDeactivating(null);
      // También si lo rechazó: otra persona pudo cambiarlo, y la fila tiene que traer su versión nueva.
      void client.invalidateQueries({ queryKey: personDataQueryRoot });
      void client.invalidateQueries({ queryKey: catalogOffersQueryRoot });
    },
  });

  const dataActions = (item: FormPersonDataRow) => <RowActions label={t("forms:personData.rowActions", { name: item.name })} title={item.name}
    pending={setActive.isPending && setActive.variables.row.id === item.id}
    actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: IdCard, onSelect: (trigger) => showDetail(item, trigger) },
      { label: t("forms:personData.edit"), accessibleName: t("forms:personData.edit"), icon: Pencil, onSelect: (trigger) => setEditing({ row: item, trigger }) },
      { label: t("forms:catalog.actions.reactivate"), accessibleName: t("forms:catalog.actions.reactivate"), icon: RotateCcw, hidden: item.isActive,
        disabledReason: fullReason, onSelect: (trigger) => setActive.mutate({ row: item, isActive: true, trigger }) },
      { label: t("forms:catalog.actions.deactivate"), accessibleName: t("forms:catalog.actions.deactivate"), icon: Ban, hidden: !item.isActive, destructive: true,
        disabledReason: item.usedByCount > 0 ? t("forms:personData.dialog.inUseUnnamed", countOf(format, item.usedByCount)) : undefined,
        onSelect: (trigger) => setDeactivating({ row: item, trigger }) },
    ]} />;
  const personActions = canEditPeople
    ? (person: FormPersonDataValuesRow) => <RowActions label={t("forms:personData.rowActions", { name: person.name })} title={person.name}
      actions={[{ label: t("forms:personData.edit"), accessibleName: t("forms:personData.edit"), icon: Pencil, onSelect: () => { void navigate(memberPath(person.memberId)); } }]} />
    : null;
  const dataColumns = createPersonDataColumns(t, format, showDetail, dataActions);
  const peopleColumns = createPeopleColumns(t, activeData, personActions);

  const loadFailed = list.error != null && list.data === undefined;
  const noData = !data.pagination.search && !list.isPlaceholderData && list.data?.totalCount === 0;
  const peopleTotal = people.result.isPlaceholderData ? undefined : people.result.data?.totalCount;
  // «6 personas · 2 sin Zona»: sin búsqueda, la tabla entera y quiénes no tienen cada dato de un catálogo; buscando, cuántas coinciden.
  const peopleSummary = peopleTotal === undefined ? undefined : [
    t("forms:personData.peopleCount", countOf(format, peopleTotal)),
    ...(people.query.search ? [] : peopleWithoutData(peopleTotal, activeData).map((item) => t("forms:personData.missing", { ...countOf(format, item.count), name: item.name }))),
  ].join(" · ");

  const empty = <Surface className={box}><EmptyState framed={false} title={t("forms:personData.empty")} /></Surface>;
  const dataList = noData ? empty : <Surface className={box}>
    <FilterBar phoneTools="compact" className={barInBox} screen={t("forms:personData.title")} label={t("forms:personData.dataFilters")}
      searchLabel={t("forms:personData.search")} searchValue={data.pagination.search ?? ""} onSearchChange={data.pagination.setSearch} filters={[]}
      clearLabel={t("common:actions.clearFilters")} onClear={() => data.pagination.setSearch("")}
      sort={{ columns: personDataSortColumns(t), value: data.pagination.sort, onChange: data.pagination.setSort }} />
    <DataTable preferList={narrow} columns={dataColumns} rows={rows} rowKey={(item) => item.id} sort={data.pagination.sort} onSortChange={data.pagination.setSort}
      mobileRow={(item) => personDataPhoneRow(item, format, showDetail, dataActions(item))} isLoading={list.isPending} isFetching={list.isFetching}
      emptyTitle={t("forms:personData.noMatches")} />
    {data.paginationProps && data.paginationProps.totalCount > 0 ? <Pagination {...data.paginationProps} /> : null}
  </Surface>;
  const peopleTable = noData ? empty : <Surface className={box}>{canReadPeople ? <>
    <FilterBar phoneTools="compact" className={barInBox} screen={t("forms:personData.title")} label={t("forms:personData.peopleFilters")} searchLabel={t("forms:personData.searchPeople")}
      searchValue={people.pagination.search ?? ""} onSearchChange={people.pagination.setSearch} filters={[]}
      clearLabel={t("common:actions.clearFilters")} onClear={() => people.pagination.setSearch("")}
      sort={{ columns: peopleColumns, value: peopleTableSort, onChange: people.pagination.setSort }} />
    <DataTable columns={peopleColumns} rows={people.result.data?.items ?? []} rowKey={(person) => person.memberId} sort={peopleTableSort} onSortChange={people.pagination.setSort}
      mobileRow={(person) => personPhoneRow(person, activeData, canEditPeople ? memberPath(person.memberId) : undefined)}
      isLoading={people.result.isPending} isFetching={people.result.isFetching}
      error={people.result.error ? t("forms:personData.peopleLoadError") : undefined}
      errorDescription={people.result.error ? apiErrorMessage(people.result.error, t) : undefined}
      failure={people.result.error} onRetry={() => { void people.result.refetch(); }} emptyTitle={t("forms:personData.peopleEmpty")} />
    {people.paginationProps && people.paginationProps.totalCount > 0 ? <Pagination {...people.paginationProps} /> : null}
  </> : <p className="px-5 py-4 text-[0.8125rem] text-[var(--t2)]">{t("forms:personData.needsUsersRead")}</p>}</Surface>;

  const add = <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    disabledReason={fullReason} onClick={openNew}>
    {phone ? null : <Plus aria-hidden="true" className="size-3.5" />}{t("forms:personData.add")}
  </Button>;
  const activeCount = active.data ? t("forms:personData.activeCount", countOf(format, active.data.totalCount)) : undefined;

  return <>
    <Page title={t("forms:personData.title")} help={t("forms:personData.dataHelp")} phoneBody="gray"
      cover={{ leading: <User className="size-5" />, phoneAction: add }} actions={phone ? undefined : add}
      summary={tab === "people" && canReadPeople && !noData ? peopleSummary : activeCount}
      tabs={loadFailed ? undefined : { label: t("forms:personData.title"), value: tab,
        onValueChange: (value) => updateParams({ tab: value === "people" ? value : undefined }), items: [
          { value: "data", label: t("forms:personData.data"), content: dataList },
          { value: "people", label: t("forms:personData.people"), content: peopleTable },
        ] }}>
      {/* «No pudimos cargar los datos.»: sin la lista no hay nada que mostrar, tampoco las pestañas. */}
      <Surface className={box}>
        <EmptyState framed={false} title={t("forms:personData.loadError")} description={list.error ? apiErrorMessage(list.error, t) : undefined}
          action={<Button type="button" variant="outline" onClick={() => { void list.refetch(); }}>{t("common:actions.retry")}</Button>} />
      </Surface>
    </Page>
    {selection && selected ? <QuickDetail selection={selection} onClose={close} title={t("forms:personData.detailTitle")}
      queryKey={[...personDataQueryRoot, "saved", selection.id]}
      load={async (signal) => (await fetchSavedData(selection.id, selected.key, signal)) ?? undefined} matches={(item) => item.id === selection.id}
      onRead={(item) => { if (item.version !== selected.version && !list.isFetching) void list.refetch(); }} onMissing={() => list.refetch()}>
      {(item) => personDataDetail(item, t, format)}
    </QuickDetail> : null}
    <ConfirmDialog open={deactivating !== null} onOpenChange={(next) => { if (!next) setDeactivating(null); }}
      title={t("forms:catalog.deactivateDialog.title", { name: deactivating?.row.name ?? "" })} description={t("forms:personData.deactivateDescription")}
      confirmLabel={t("forms:catalog.actions.deactivate")} destructive returnFocusTo={deactivating?.trigger}
      pending={setActive.isPending} pendingLabel={t("forms:catalog.deactivating")}
      onConfirm={() => { if (deactivating) setActive.mutate({ ...deactivating, isActive: false }); }} />
    {editing ? <PersonDataDialog row={editing.row} trigger={editing.trigger} proposal={editing.proposal} onClose={closeDialog}
      onReload={async (id) => {
        const [fresh, freshActive] = await Promise.all([list.refetch(), active.refetch()]);
        return [...(fresh.data?.items ?? []), ...(freshActive.data?.items ?? [])].find((item) => item.id === id) ?? null;
      }} /> : null}
  </>;
}
