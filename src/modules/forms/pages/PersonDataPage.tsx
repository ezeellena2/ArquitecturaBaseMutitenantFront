import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import {
  assistantActionKey, assistantProposalParam, useAssistantProposal, useAssistantProposalQuery, useDropAssistantProposal, useLoadAssistantProposalOnce,
} from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import type { ModuleContentProps } from "@/shared/modules/types";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterBar } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import {
  fetchPersonData, fetchPersonDataValues, personDataListQueryKey, personDataQueryRoot, personDataValuesQueryKey, type PersonDataQuery, type PersonDataValuesQuery,
} from "../api/personData";
import type { FormPersonDataRow, FormPersonDataValuesRow } from "../api/types";
import { createPeopleColumns, createPersonDataColumns, personDataPhoneRow, personPhoneRow } from "../components/personData/PersonDataColumns";
import { PersonDataDialog, type PersonDataDialogProposal } from "../components/personData/PersonDataDialog";
import { activePersonDataPageSize, peopleNameSort, peopleSort, peopleWithoutData, personDataLimits } from "../lib/personData";
import { personDataCreateAction, personDataEditAction, personDataProposalBase, toProposedPersonData } from "../lib/personDataProposal";

const noFilters = [] as const;
// «Datos» no tiene filtros ni búsqueda: su barra solo ordena y nunca ofrece «Limpiar».
const noop = () => undefined;
const activeQuery: PersonDataQuery = { page: 1, pageSize: activePersonDataPageSize, status: "Active" };
/** La ficha de una persona, donde se cargan sus valores (la pestaña «Datos», F3). */
const memberPath = (memberId: string) => `/org/usuarios/${encodeURIComponent(memberId)}`;
// En la compu, la barra de búsqueda y orden va dentro de la caja de su tabla (FRM-Datos-Personas, .dp-fb), con la línea abajo.
const barInBox = "rounded-none border-x-0 border-t-0";

/**
 * El dato que edita una propuesta del asistente, leído por su nombre de ahora (`target.label`) y elegido por su identidad: puede
 * estar dado de baja o fuera de la página que se ve. `null` si ya no está.
 */
async function fetchProposalTarget(target: { id: string; label: string }, signal: AbortSignal): Promise<FormPersonDataRow | null> {
  const found = await fetchPersonData({ page: 1, pageSize: activePersonDataPageSize, search: target.label }, signal);
  return found.items.find((item) => item.id === target.id) ?? null;
}

/**
 * «Datos de las personas» (tableros FRM-Datos-Personas y M-FRM-Datos-Personas), en Administración, con `formpersondata.manage`:
 * - «Datos», con su (i) y «Agregar dato»; con el tope de activos, «Agregar dato» queda apagado con su motivo (211);
 * - «Personas», con el resumen «6 personas · 2 sin Zona» (precisión 8), «Buscar personas» y una columna por dato activo, que pide
 *   además `users.read`; sin él, una línea lo dice. El ⋮ de una persona lleva a su ficha, con `users.manage`.
 * Las dos tablas ordenan desde el encabezado y desde «Ordenar por» (264), y cada orden vive en la dirección: «Datos» con el
 * prefijo `datos.`. En el teléfono, «Datos» y «Personas» son dos pestañas y «Agregar dato» va en la barra.
 */
export function PersonDataPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const navigate = useNavigate();
  const granted = me.effectivePermissions.organization;
  const canReadPeople = granted.includes("users.read");
  const canEditPeople = granted.includes("users.manage");
  const [tab, setTab] = useState("data");
  const [editing, setEditing] = useState<{ row: FormPersonDataRow | null; trigger: HTMLElement | null; proposal?: PersonDataDialogProposal } | null>(null);

  // La propuesta del asistente (B13, F7): agregar o editar un dato abre su diálogo con lo propuesto, sin guardar. Editar espera
  // el dato como está guardado, para aplicar lo propuesto sobre él.
  const [params] = useSearchParams();
  const proposalRead = useAssistantProposalQuery(params.get(assistantProposalParam)).data;
  const editTarget = proposalRead?.kind === "action" && proposalRead.state === "new"
    && assistantActionKey(proposalRead.action, proposalRead.version) === personDataEditAction ? proposalRead.target ?? null : null;
  const target = useQuery({
    queryKey: [...personDataQueryRoot, "proposal-target", editTarget?.id ?? ""],
    queryFn: ({ signal }) => fetchProposalTarget(editTarget!, signal),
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
    toQuery: ({ page, pageSize, sort }): PersonDataQuery => ({ page, pageSize, sort }),
    queryKey: personDataListQueryKey, queryFn: fetchPersonData, meta: { silent: true, blocksView: true },
  });
  // Los datos activos en su posición: las columnas de «Personas», el tope y el resumen.
  const active = useQuery({ queryKey: personDataListQueryKey(activeQuery), queryFn: ({ signal }) => fetchPersonData(activeQuery, signal), meta: { silent: true } });
  const activeData = active.data?.items ?? [];
  const activeIds = activeData.map((item) => item.id);
  const people = usePagedQuery({
    filterKeys: noFilters, defaultSort: peopleNameSort,
    toQuery: ({ page, pageSize, sort, search }): PersonDataValuesQuery => ({ page, pageSize, search, ...peopleSort(sort, activeIds).query }),
    queryKey: personDataValuesQueryKey, queryFn: fetchPersonDataValues, enabled: canReadPeople && active.isSuccess, meta: { silent: true },
  });
  const peopleTableSort = peopleSort(people.pagination.sort, activeIds).table;

  const full = active.data !== undefined && active.data.totalCount >= personDataLimits.active;
  const fullReason = full ? t("forms:personData.full", { max: format.formatInteger(personDataLimits.active) }) : undefined;
  const openNew = () => setEditing({ row: null, trigger: null });

  const dataActions = (item: FormPersonDataRow) => <RowActions label={t("forms:personData.rowActions", { name: item.name })} title={item.name}
    actions={[{ label: t("forms:personData.edit"), accessibleName: t("forms:personData.edit"), icon: Pencil, onSelect: (trigger) => setEditing({ row: item, trigger }) }]} />;
  const personActions = canEditPeople
    ? (person: FormPersonDataValuesRow) => <RowActions label={t("forms:personData.rowActions", { name: person.name })} title={person.name}
      actions={[{ label: t("forms:personData.edit"), accessibleName: t("forms:personData.edit"), icon: Pencil, onSelect: () => { void navigate(memberPath(person.memberId)); } }]} />
    : null;
  const dataColumns = createPersonDataColumns(t, format, dataActions);
  const peopleColumns = createPeopleColumns(t, activeData, personActions);

  const list = data.result;
  const loadFailed = list.error != null && list.data === undefined;
  const noData = !list.isPlaceholderData && list.data?.totalCount === 0;
  const peopleTotal = people.result.isPlaceholderData ? undefined : people.result.data?.totalCount;
  // «6 personas · 2 sin Zona»: sin búsqueda, la tabla entera y quiénes no tienen cada dato de un catálogo; buscando, cuántas coinciden.
  const peopleSummary = peopleTotal === undefined ? undefined : [
    t("forms:personData.peopleCount", countOf(format, peopleTotal)),
    ...(people.query.search ? [] : peopleWithoutData(peopleTotal, activeData).map((item) => t("forms:personData.missing", { ...countOf(format, item.count), name: item.name }))),
  ].join(" · ");

  const dataTable = noData
    ? <EmptyState framed={phone} title={t("forms:personData.empty")} />
    : <>
      <FilterBar className={barInBox} label={t("forms:personData.dataFilters")} filters={[]} clearLabel={t("common:actions.clearFilters")} onClear={noop}
        sort={{ columns: dataColumns, value: data.pagination.sort, onChange: data.pagination.setSort }} />
      <DataTable columns={dataColumns} rows={list.data?.items ?? []} rowKey={(item) => item.id} sort={data.pagination.sort} onSortChange={data.pagination.setSort}
        mobileRow={(item) => personDataPhoneRow(item, t, dataActions(item))} isLoading={list.isPending} isFetching={list.isFetching} />
      {data.paginationProps && data.paginationProps.totalPages > 1 ? <Pagination {...data.paginationProps} /> : null}
    </>;
  const peopleTable = canReadPeople ? <>
    <FilterBar className={barInBox} label={t("forms:personData.peopleFilters")} searchLabel={t("forms:personData.searchPeople")}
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
  </> : <p className="text-[0.8125rem] text-[var(--t2)] max-md:px-5 max-md:py-4">{t("forms:personData.needsUsersRead")}</p>;

  // «No pudimos cargar los datos.»: sin la lista no hay nada que mostrar, tampoco las pestañas del teléfono.
  const failed = loadFailed ? <Surface>
    <EmptyState framed={false} title={t("forms:personData.loadError")} description={apiErrorMessage(list.error, t)}
      action={<Button type="button" variant="outline" onClick={() => { void list.refetch(); }}>{t("common:actions.retry")}</Button>} />
  </Surface> : null;
  // En el teléfono, «Agregar dato» es el «+» de la barra; con el tope, apagado y con el motivo, que se abre con un toque (211).
  const phoneAdd: ReactNode = phone ? <AppBarTools>
    <Button type="button" variant="icon" size="icon" aria-label={t("forms:personData.add")} disabledReason={fullReason}
      className="size-11 rounded-full text-[var(--t1)]" onClick={openNew}><Plus className="size-5.5" /></Button>
  </AppBarTools> : null;
  const showPeople = list.data !== undefined && !noData;

  return <>
    <Page title={t("forms:personData.title")} phoneBody="flush"
      tabs={phone && !loadFailed ? { label: t("forms:personData.title"), value: tab, onValueChange: setTab, items: [
        { value: "data", label: t("forms:personData.data"), content: <>{phoneAdd}{dataTable}</> },
        { value: "people", label: t("forms:personData.people"), content: <>{phoneAdd}{showPeople ? peopleTable : null}</> },
      ] } : undefined}>
      {failed ?? <div className="flex flex-col gap-3.5">
        {phoneAdd}
        <Section title={t("forms:personData.data")} help={t("forms:personData.dataHelp")}
          action={{ label: t("forms:personData.add"), onClick: openNew, disabledReason: fullReason }}>
          {dataTable}
        </Section>
        {showPeople ? canReadPeople
          ? <Section title={t("forms:personData.people")} meta={peopleSummary}>{peopleTable}</Section>
          : peopleTable : null}
      </div>}
    </Page>
    {editing ? <PersonDataDialog row={editing.row} trigger={editing.trigger} proposal={editing.proposal} onClose={closeDialog}
      onReload={async (id) => {
        const [fresh, freshActive] = await Promise.all([list.refetch(), active.refetch()]);
        return [...(fresh.data?.items ?? []), ...(freshActive.data?.items ?? [])].find((item) => item.id === id) ?? null;
      }} /> : null}
  </>;
}
