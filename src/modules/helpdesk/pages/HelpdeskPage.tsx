import { LockKeyhole, MessageCircle, Monitor, Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { defaultPageSize } from "@/shared/api/pageSizes";
import type { OrganizationUserResponse } from "@/shared/api/types";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { useListOrigin } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { useQueryUpdate } from "@/shared/hooks/useQueryUpdate";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar, type FilterBarFilter, type MultipleFilter } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Page } from "@/shared/ui/Page";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Surface } from "@/shared/ui/Surface";
import { helpdeskAccess, readAllAccess, requestAccess } from "../access";
import { fetchHelpdeskRequests, helpdeskQueryRoot, helpdeskUserOptions } from "../api/helpdesk";
import { failureSummary } from "../api/incidents";
import type { HelpdeskQuery, HelpdeskRequestListItemResponse as RequestRow } from "../api/types";
import { RequestDates, RequestStatus } from "../components/RequestLabels";
import { RequestPanel, type PanelNeighbors } from "../components/RequestPanel";
import { SystemFailurePanel } from "../components/SystemFailurePanel";
import { requestFilterOptions, requestFilters, requestStateFilter } from "../lib/requestFilters";
import { helpdeskPath, newRequestPath, requestPath } from "../paths";

const filterKeys = ["type", "status", "from", "to", "requestedByUserId"] as const;
// K2 cuenta Míos antes de filtrar. El valor siguiente al corte indica que quedan más pedidos.
const exactUnseenLimit = 1_000;
const usualSort = "-createdAt";
const sortableFields = ["createdAt", "title", "type", "status", "number"];

function detailTarget(search: string, incident: boolean) {
  const params = new URLSearchParams(search);
  if (!incident && !params.has("incident")) return search;
  if (incident) params.set("incident", "1");
  else params.delete("incident");
  return params.size ? "?" + params.toString() : "";
}

/** El alcance se decide con los permisos de la sesión. La dirección solo elige entre las vistas habilitadas. */
export function HelpdeskPage({ me }: ModuleContentProps) {
  const [params] = useSearchParams();
  if (helpdeskAccess(me) !== "allowed") return null;
  const own = requestAccess(me) === "allowed";
  const all = readAllAccess(me) === "allowed";
  const view = !own || all && params.get("scope") === "all" ? "all" : "own";
  const people = view === "all" && me.effectivePermissions.organization.includes("users.read");
  // Al cambiar de identidad, alcance o permisos descartamos también el selector y el panel abiertos.
  const scope = JSON.stringify([me.id, me.activeTenantId, own, all, people, view]);
  return <Requests key={scope} scope={scope} view={view} canCreate={own} canSwitch={own && all} people={people} />;
}

function Requests({ scope, view, canCreate, canSwitch, people }: {
  scope: string; view: "own" | "all"; canCreate: boolean; canSwitch: boolean; people: boolean;
}) {
  const { t } = useTranslation(["helpdeskRequests", "common"]);
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const format = useFormat();
  const update = useQueryUpdate();
  const filters = useFilters(filterKeys);
  const { search: term = "", setSearch, sort: requestedSort = usualSort, setSort } = usePagination({ defaultSort: usualSort });
  // Un orden de un enlace viejo o escrito a mano no rompe la lista.
  const sort = sortableFields.includes(requestedSort.replace(/^-/, "")) ? requestedSort : usualSort;
  const debounced = useDebouncedValue(term);
  const searching = term !== debounced;
  const query: HelpdeskQuery = {
    ...requestFilters(filters.values),
    search: debounced || undefined,
    // El de siempre no viaja: así responde igual un servidor que todavía no ordena.
    sort: sort === usualSort ? undefined : sort,
    requestedByUserId: people ? z.guid().safeParse(filters.values.requestedByUserId).data : undefined,
  };
  const result = useCursorList([...helpdeskQueryRoot, "list", scope, query],
    (after, signal) => fetchHelpdeskRequests(view, { ...query, after: after ?? undefined, limit: defaultPageSize }, signal),
    { enabled: !searching, retainPreviousData: false, staleTime: 0, meta: { silent: true, blocksView: true } });
  const { typeOptions } = requestFilterOptions(t);
  const [pickerOpen, setPickerOpen] = useState(false);
  const members = useResourceOptions(helpdeskUserOptions(scope), people && pickerOpen);
  const data = !searching && result.isSuccess && result.isFetchedAfterMount ? result.data.pages.at(-1) : undefined;
  const error = !searching && result.isError ? result.error : null;
  const origin = useListOrigin(!!data && !result.isFetching);
  const title = t("title");
  const all = view === "all";
  const unseen = !all && data && "unseen" in data && typeof data.unseen === "number" ? data.unseen : 0;
  const selectView = (next: "own" | "all") => {
    if (next !== view) update({ scope: next === "all" ? "all" : undefined, page: undefined, requestedByUserId: undefined });
  };
  const choose = (key: typeof filterKeys[number]) => (value: string) => filters.setFilter(key, value === "all" ? undefined : value);
  const controls: (FilterBarFilter | MultipleFilter)[] = [
    { key: "type", label: t("type"), menuLabel: t("type"), value: query.type ?? "all", active: !!query.type,
      options: typeOptions, onChange: choose("type") },
    requestStateFilter(t, filters.values.status, value => filters.setFilter("status", value)),
  ];
  if (people) {
    const repeated = repeatedNames(members.knownItems, member => member.displayName);
    const label = (member: OrganizationUserResponse) => repeated(member) && member.email
      ? `${member.displayName} (${member.email})` : member.displayName;
    const selected = members.knownItems.find(member => member.userId === query.requestedByUserId);
    controls.push({
      key: "requestedByUserId", label: t("by"), menuLabel: t("by"), value: query.requestedByUserId ?? "all",
      active: !!query.requestedByUserId, remote: members.remote, onOpenChange: setPickerOpen,
      selectedLabel: selected ? label(selected) : undefined, onChange: choose("requestedByUserId"),
      options: [{ value: "all", label: t("allPeople") }, ...members.items.flatMap(member =>
        member.userId ? [{ value: member.userId, label: label(member) }] : [])],
    });
  }
  const dates = <RequestDates from={query.createdFromUtc ?? undefined} to={query.createdToUtc ?? undefined} onChange={filters.setFilter} />;
  const chips = (["from", "to"] as const).flatMap(key => {
    const instant = key === "from" ? query.createdFromUtc : query.createdToUtc;
    return instant ? [{ key, label: t(key) + " " + format.formatDateTime(instant), onRemove: () => filters.setFilter(key, undefined) }] : [];
  });
  const filtered = controls.some(control => control.active) || !!term || chips.length > 0;
  // Si dos tandas se solapan, conservá el lugar de la primera aparición y el dato más reciente.
  const visibleRows = (items: readonly RequestRow[]) => [...new Map(items.map(row => [row.id, row])).values()].flatMap((row): RequestRow[] => {
    if (row.systemFailure == null) return [row];
    if (!all) return [];
    const parsed = failureSummary.safeParse(row.systemFailure);
    if (!parsed.success) return [];
    const failure = parsed.data;
    return [{ id: row.id, systemFailure: failure, title: t("systemFailure.message"), type: row.type,
      createdAtUtc: failure.occurredAtUtc, statusChangedAtUtc: failure.occurredAtUtc, status: failure.status,
      number: failure.reference, requestedBy: t("systemFailure.source"), isPrivate: false, unseen: false }];
  });
  const rows = data ? visibleRows(result.items) : [];
  const repeated = repeatedNames(rows, row => row.title);
  function identity(row: RequestRow) {
    const Icon = row.systemFailure ? Monitor : row.isPrivate ? LockKeyhole : MessageCircle;
    const reference = row.systemFailure?.reference ?? (repeated(row) ? row.number ?? format.formatDateTime(row.createdAtUtc) : null);
    return <CompactIdentity id={row.id}
      leading={<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--marca-t)] text-[var(--marca-tx)]">
        <Icon className="size-4" aria-hidden="true" />
      </span>}
      title={<>{row.title}{reference && <span className="block text-xs font-normal text-[var(--t2)]">{reference}</span>}</>}
      status={<>
        {row.isPrivate && <span className="sr-only">{t("private")}</span>}
        {!all && "unseen" in row && row.unseen === true &&
          <span className="text-xs font-semibold text-[var(--marca-tx)]">{t("conversation.unseen")}</span>}
      </>}
      onOpen={() => openRow(row)} />;
  }
  function openRow(row: RequestRow) {
    void navigate(requestPath(row.id) + detailTarget(search, !!row.systemFailure), { state: origin(row.id), replace: !!id, preventScrollReset: true });
  }
  const status = (row: RequestRow) => <RequestStatus status={row.status} />;
  const columns: Column<RequestRow>[] = [
    { id: "title", header: t("subject"), type: "custom", sortAs: "text", sortable: true, mobile: "primary", cell: identity },
    ...(all ? [
      { id: "createdAt", header: t("date"), type: "dateTime" as const, sortable: true, value: (row: RequestRow) => row.createdAtUtc },
      { id: "requestedBy", header: t("requestedBy"), type: "text" as const, sortable: false, value: (row: RequestRow) => row.requestedBy },
    ] : []),
    { id: "status", header: t("state"), type: "custom", sortable: true, sortAs: "status", cell: status, className: "w-[24%]" },
  ];
  // Lo que no tiene columna a la vista también ordena desde «Ordenar por».
  const sortColumns = [...columns,
    ...(all ? [] : [{ id: "createdAt", header: t("date"), type: "dateTime" as const, sortable: true }]),
    { id: "type", header: t("type"), type: "enum" as const, sortable: true },
    { id: "number", header: t("number"), type: "custom" as const, sortable: true, sortAs: "code" as const },
  ];
  const back = { to: helpdeskPath + detailTarget(search, false), label: t("back"),
    state: { focusOrigin: { ...origin(id ?? "").listOrigin, path: helpdeskPath } } };
  const close = () => void navigate(back.to, { state: back.state, replace: true, preventScrollReset: true });
  const incident = new URLSearchParams(search).has("incident");
  const index = rows.findIndex(row => row.id === id);
  // Una tanda que llega tarde solo mueve el panel si sigue en el mismo pedido, con la misma consulta.
  const place = JSON.stringify([id, query]);
  const current = useRef(place);
  useLayoutEffect(() => {
    current.current = place;
    return () => { current.current = ""; };
  }, [place]);
  async function openNextBatch() {
    const { data: loaded } = await result.fetchNextPage({ cancelRefetch: false });
    if (current.current !== place || !loaded) return;
    const all = visibleRows(loaded.pages.flatMap(page => page.items));
    const next = all[all.findIndex(row => row.id === id) + 1];
    if (next) openRow(next);
  }
  const before = rows[index - 1];
  const after = rows[index + 1];
  const neighbors: PanelNeighbors | undefined = data && index >= 0 ? {
    previous: before ? () => openRow(before) : null,
    next: after ? () => openRow(after) : result.hasNextPage && !result.isFetching ? () => void openNextBatch() : null,
    position: t(data.totalCapped ? "navigation.positionCapped" : "navigation.position",
      { position: format.formatInteger(index + 1), total: format.formatInteger(data.totalCount) }),
  } : undefined;
  const panel = id && (incident
    ? all && <SystemFailurePanel id={id} backTo={back} onClose={close} neighbors={neighbors} />
    : <RequestPanel id={id} backTo={back} onClose={close} neighbors={neighbors} />);
  if (phone && panel) return panel;
  const create = canCreate && <Button asChild variant="outline" className="min-h-11 shrink-0 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs">
    <Link to={newRequestPath} state={origin("")}>{!phone && <Plus aria-hidden="true" />}{t("create")}</Link>
  </Button>;
  return <Page title={title} phoneBody="gray" cover={{ leading: <MessageCircle className="size-5" />, phoneAction: create }}
    actions={phone ? undefined : create}
    summary={data ? [t(data.totalCapped ? "cappedCount" : "count", countOf(format, data.totalCount)),
      unseen > 0 && t(unseen > exactUnseenLimit ? "conversation.unseenCapped" : "conversation.unseenTotal",
        { n: format.formatInteger(Math.min(unseen, exactUnseenLimit)) })].filter(Boolean).join(" · ") : error ? null : undefined}>
    <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
      {canSwitch && <div className="px-4 pt-4">
        <SegmentedControl aria-label={t("scope")} options={[
          { key: "own", label: t("own"), pressed: !all, onSelect: () => selectView("own") },
          { key: "all", label: t("all"), pressed: all, onSelect: () => selectView("all") },
        ]} />
      </div>}
      <FilterBar phoneTools="compact" className="rounded-none border-0 md:p-4" screen={title} label={t("filters")}
        searchLabel={t("search")} searchValue={term} onSearchChange={setSearch}
        filters={controls} extraFilters={!phone && dates} phoneFiltersContent={dates} extraChips={chips} hasExtraFilters={chips.length > 0}
        clearLabel={t("common:filters.clearAll")} onClear={filters.clear}
        sort={{ columns: sortColumns, value: sort, onChange: setSort }} />
      <DataTable columns={columns} rows={rows} rowKey={row => row.id} openRowKey={id} preferList={narrow} sort={sort} onSortChange={setSort}
        isLoading={!data && !error} isFetching={result.isFetching} failure={error}
        error={error ? apiErrorMessage(error, t) : undefined} onRetry={() => void result.refetch()}
        emptyTitle={t(filtered ? "noMatches" : all ? "emptyAll" : "emptyOwn")}
        emptyDescription={filtered ? t("noMatchesHint") : all ? undefined : t("emptyHint")}
        emptyAction={filtered && <Button type="button" variant="outline" onClick={filters.clear}>{t("common:actions.clearFilters")}</Button>}
        mobileRow={row => <CompactPhoneRow identity={identity(row)} summary={<>
          {status(row)}
          {all && <span className="block">{row.requestedBy} <DateText kind="dateTime" value={row.createdAtUtc} /></span>}
        </>} />} />
      {data && <LoadMore label={t("more")} hasMore={result.hasNextPage} isLoading={result.isFetching}
        onLoadMore={() => void result.fetchNextPage({ cancelRefetch: false })} />}
    </Surface>
    {panel}
  </Page>;
}
