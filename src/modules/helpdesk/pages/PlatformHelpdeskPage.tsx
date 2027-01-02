import { CircleHelp, ExternalLink, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router";
import { z } from "zod";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { schemaEnums } from "@/shared/api/generated/validation";
import { defaultPageSize } from "@/shared/api/pageSizes";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFilters } from "@/shared/hooks/useFilters";
import { useListOrigin, useListReturn } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagination } from "@/shared/hooks/usePagination";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { repeatedNames } from "@/shared/lib/repeatedNames";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar, type FilterBarFilter, type MultipleFilter } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Page } from "@/shared/ui/Page";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Surface } from "@/shared/ui/Surface";
import { platformHelpdeskAccess } from "../access";
import { fetchPlatformHelpdeskRequests, platformHelpdeskOrganizations, platformHelpdeskQueryRoot } from "../api/helpdesk";
import type { PlatformHelpdeskQuery, PlatformHelpdeskRequestDetailResponse, PlatformHelpdeskRequestResponse as Ticket } from "../api/types";
import { incidentSearch, PlatformIncidents } from "../components/PlatformIncidents";
import { RequestDates, RequestStatus } from "../components/RequestLabels";
import { JiraIntervention } from "../components/JiraIntervention";
import { RequestPanel } from "../components/RequestPanel";
import { requestFilterOptions, requestFilters, requestStateFilter } from "../lib/requestFilters";
import { platformHelpdeskPath, platformRequestPath } from "../paths";

const filterKeys = ["organizationId", "type", "status", "deliveryState", "from", "to"] as const;
const deliveryTones = { Stopped: "danger", Pending: "warning", Uncertain: "warning", Delivered: "success" } as const;

function Delivery({ row }: { row: Ticket }) {
  const { t } = useTranslation("platformHelpdesk");
  if (row.deliveryState === "Delivered" && row.number) return <span className="wrap-anywhere">{row.number}</span>;
  return <StatusDot tone={deliveryTones[row.deliveryState]} label={t(`delivery.${row.deliveryState}`)} />;
}

/** Solo el detalle autorizado aporta el vínculo. La fila de la bandeja puede faltar o estar desactualizada. */
function DeliveryDetails({ row }: { row: PlatformHelpdeskRequestDetailResponse }) {
  const { t } = useTranslation("platformHelpdesk");
  const url = row.jiraLink && URL.canParse(row.jiraLink) ? new URL(row.jiraLink) : null;
  const canOpen = row.deliveryState === "Delivered" && url?.protocol === "https:" && !url.username && !url.password;
  return <>
    <p className="text-sm font-semibold wrap-anywhere">{row.organizationName}</p>
    {row.request.isPrivate && <Banner>{t("privacy")}</Banner>}
    {row.deliveryState === "Delivered"
      ? canOpen && <><Button asChild><a href={url.href} rel="noopener noreferrer" target="_blank">
        {row.request.number ? t("open", { number: row.request.number }) : t("openJira")}<ExternalLink aria-hidden="true" />
      </a></Button>
        <p className="rounded-xl bg-[var(--marca-t)] p-4 text-sm text-[var(--marca-tx)]">
          <Trans t={t} i18nKey="intervention.comment" components={{ tag: <strong /> }} />
        </p></>
      : <Banner tone="warning">{t(`deliveryInfo.${row.deliveryState}`)}</Banner>}
    {(row.deliveryState === "Stopped" || row.deliveryState === "Uncertain") && <JiraIntervention row={row} />}
  </>;
}

/** Plat-SO-Pedidos. La consulta central no abre ni precarga los pedidos o capturas de cada organización. */
export function PlatformHelpdeskPage({ me }: ModuleContentProps) {
  const { t } = useTranslation("platformHelpdesk");
  const { search } = useLocation();
  const navigate = useNavigate();
  if (platformHelpdeskAccess(me) !== "allowed") return null;
  const incidents = new URLSearchParams(search).get("view") === "incidents";
  const selector = <div className="max-md:mx-3 max-md:mt-3">
    <SegmentedControl aria-label={t("inbox")} options={[
      { key: "requests", label: t("tickets"), pressed: !incidents,
        onSelect: () => { if (incidents) void navigate(platformHelpdeskPath); } },
      { key: "incidents", label: t("incidents.title"), pressed: incidents,
        onSelect: () => { if (!incidents) void navigate(platformHelpdeskPath + incidentSearch); } },
    ]} />
  </div>;
  return incidents ? <PlatformIncidents key={me.id} operator={me.id} selector={selector} />
    : <Inbox key={me.id} operator={me.id} selector={selector}
      canListOrganizations={me.effectivePermissions.platform.includes("platform.tenants.read")} />;
}

function Inbox({ operator, canListOrganizations, selector }: { operator: string; canListOrganizations: boolean; selector: ReactNode }) {
  const { t } = useTranslation(["platformHelpdesk", "common", "helpdeskRequests"]);
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const format = useFormat();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { id } = useParams();
  const { typeOptions } = requestFilterOptions(t);
  const [organizationsOpen, setOrganizationsOpen] = useState(false);
  const organizations = useResourceOptions(platformHelpdeskOrganizations(operator), organizationsOpen && canListOrganizations);
  const filters = useFilters(filterKeys);
  const pagination = usePagination({ defaultSort: "-receivedAt" });
  const term = useDebouncedValue(pagination.search);
  const searching = term !== pagination.search;
  const query: PlatformHelpdeskQuery = {
    ...requestFilters(filters.values), sort: pagination.sort, search: term, limit: defaultPageSize,
    organizationId: canListOrganizations ? z.guid().safeParse(filters.values.organizationId).data : undefined,
    deliveryState: schemaEnums.HelpdeskDeliveryState.find(value => value === filters.values.deliveryState),
  };
  const result = useCursorList([...platformHelpdeskQueryRoot, operator, "inbox", query], async (after, signal) => {
    const { requests, ...counts } = await fetchPlatformHelpdeskRequests({ ...query, after: after ?? undefined }, signal);
    return { ...requests, ...counts };
  }, { enabled: !searching, staleTime: 0, retainPreviousData: false, meta: { silent: true, blocksView: true } });
  const data = !searching && result.isSuccess && result.isFetchedAfterMount ? result.data.pages.at(-1) : undefined;
  const rows = data ? [...new Map(result.items.map(row => [row.id, row])).values()] : [];
  const error = !searching && result.isError ? result.error : null;
  const ready = !!data && !result.isFetching;
  const origin = useListOrigin(!id && ready);
  const back = useListReturn(platformHelpdeskPath);
  const backTo = { ...back, to: platformHelpdeskPath + search, label: t("title") };
  const panel = id && <RequestPanel key={id} platform id={id} backTo={backTo}
    onClose={() => void navigate(backTo.to, { state: back.state, replace: true, preventScrollReset: true })}>
    {detail => <DeliveryDetails row={detail} />}
  </RequestPanel>;
  if (phone && id) return panel;

  const dates = <RequestDates from={query.createdFromUtc ?? undefined} to={query.createdToUtc ?? undefined} onChange={filters.setFilter} />;
  const dateChips = (["from", "to"] as const).flatMap(key => {
    const instant = key === "from" ? query.createdFromUtc : query.createdToUtc;
    if (!instant) return [];
    const label = t(`helpdeskRequests:${key}`) + " " + format.formatDateTime(instant);
    return [{ key, label, onRemove: () => filters.setFilter(key, undefined) }];
  });
  const choices: (FilterBarFilter | MultipleFilter)[] = [];
  const repeated = repeatedNames(organizations.knownItems, org => org.name);
  const organizationName = (org: (typeof organizations.items)[number]) =>
    repeated(org) && org.slug ? org.name + " (" + org.slug + ")" : org.name;
  const selectedOrganization = organizations.knownItems.find(org => org.id === query.organizationId);
  if (canListOrganizations) choices.push({
    key: "organizationId", label: t("filters.organization"), menuLabel: t("organization"),
    value: query.organizationId ?? "", active: !!query.organizationId, remote: organizations.remote,
    selectedLabel: selectedOrganization ? organizationName(selectedOrganization)
      : rows.find(row => row.organizationId === query.organizationId)?.organizationName,
    onOpenChange: setOrganizationsOpen,
    options: [{ value: "all", label: t("filters.allOrganizations") }, ...organizations.items.map(org => ({ value: org.id, label: organizationName(org) }))],
    onChange: value => filters.setFilter("organizationId", value === "all" ? undefined : value),
  });
  for (const key of ["type", "status", "deliveryState"] as const) {
    if (key === "status") {
      choices.push({ ...requestStateFilter(t, filters.values.status, value => filters.setFilter("status", value)),
        label: t("filters.status"), menuLabel: t("status") });
      continue;
    }
    choices.push({
      key, label: t(`filters.${key}`), menuLabel: t(key), active: !!query[key], value: query[key] ?? "",
      onChange: value => filters.setFilter(key, value === "all" ? undefined : value),
      options: key === "type" ? typeOptions
        : [{ value: "all", label: t("filters.allDeliveries") }, ...schemaEnums.HelpdeskDeliveryState.map(value => ({ value, label: t(`delivery.${value}`) }))],
    });
  }
  const filtered = !!pagination.search || !!dateChips.length || choices.some(filter => filter.active);
  const summary = data && (data.totalCount || filtered ? [
    t(data.totalCapped ? "helpdeskRequests:cappedCount" : "requests", countOf(format, data.totalCount)),
    t(data.openCapped ? "openCapped" : "openCount", countOf(format, data.openCount)),
    t(data.pendingDeliveryCapped ? "pendingCapped" : "pendingCount", countOf(format, data.pendingDeliveryCount)),
  ].join(" · ") : t("summary"));
  function identity(row: Ticket, compact: boolean) {
    const Icon = row.isPrivate ? LockKeyhole : CircleHelp;
    return <CompactIdentity id={row.id} title={row.title}
      label={[row.title, row.organizationName, row.number, row.isPrivate && t("private")].filter(Boolean).join(" · ")}
      leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Icon className="size-4" /></span>}
      status={compact && (row.deliveryState === "Delivered" ? <RequestStatus status={row.status} /> : <Delivery row={row} />)}
      onOpen={() => {
        if (ready) void navigate(platformRequestPath(row.id) + search, {
          state: id ? { listOrigin: back.state?.focusOrigin && { ...back.state.focusOrigin, id: row.id } } : origin(row.id),
          replace: !!id, preventScrollReset: true,
        });
      }} />;
  }
  const columns: Column<Ticket>[] = [
    { id: "title", type: "custom", header: t("request"), mobile: "primary", sortable: true, cell: row => identity(row, false) },
    { id: "organizationName", type: "text", header: t("organization"), sortable: false, value: row => row.organizationName },
    { id: "status", type: "custom", header: t("status"), mobile: "status", sortable: true, sortAs: "status", cell: row => <RequestStatus status={row.status} /> },
    { id: "receivedAt", type: "dateTime", header: t("received"), sortable: true, value: row => row.receivedAtUtc },
    { id: "number", type: "custom", header: t("deliveryState"), sortable: true, sortAs: "code", cell: row => <Delivery row={row} /> },
  ];
  return <>
    <Page title={t("title")} summary={summary} cover={{ leading: <CircleHelp className="size-5" /> }} phoneBody="flush">
      <div className="flex flex-col gap-3 md:gap-3.5">
        {selector}
        <FilterBar screen={t("title")} label={t("filters.label")} phoneTools="compact"
          searchLabel={t("filters.search")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
          filters={choices} clearLabel={t("common:actions.clear")} onClear={filters.clear}
          extraFilters={!phone && dates} phoneFiltersContent={dates} extraChips={dateChips} hasExtraFilters={dateChips.length > 0}
          sort={{ columns: [...columns, { id: "type", header: t("type"), type: "enum", sortable: true }],
            value: pagination.sort, onChange: pagination.setSort }} />
        <Surface className="overflow-hidden" phoneFlush>
          <DataTable columns={columns} rows={rows} rowKey={row => row.id} openRowKey={id ?? null}
            preferList={narrow} mobileRow={row => <CompactPhoneRow identity={identity(row, true)}
              summary={<span className="inline-flex flex-wrap gap-x-2">{row.organizationName}<DateText value={row.receivedAtUtc} kind="dateTime" /></span>} />}
            isLoading={!data && !error} isFetching={result.isFetching} failure={error}
            error={error ? apiErrorMessage(error, t) : undefined} onRetry={() => void result.refetch()}
            emptyTitle={t(filtered ? "emptyFiltered" : "empty")} emptyDescription={filtered ? undefined : t("emptyDetail")}
            emptyAction={filtered && <Button variant="outline" onClick={filters.clear}>{t("common:actions.clear")}</Button>}
            sort={pagination.sort} onSortChange={pagination.setSort} />
          {data && <LoadMore label={t("helpdeskRequests:more")} hasMore={result.hasNextPage} isLoading={result.isFetching}
            onLoadMore={() => void result.fetchNextPage({ cancelRefetch: false })} />}
        </Surface>
      </div>
    </Page>
    {panel}
  </>;
}
