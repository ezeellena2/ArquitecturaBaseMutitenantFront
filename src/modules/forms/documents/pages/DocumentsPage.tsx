import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowRight, Eye, FileImage, FileSpreadsheet, FileText, FileType, RotateCcw, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { defaultPageSize, isPageSize, type PageSize } from "@/shared/api/pageSizes";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { FilterBar, type FilterBarFilter } from "@/shared/ui/FilterBar";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { Link, useLocation, useSearchParams } from "react-router";
import { z } from "zod";
import { assistantProposalParam } from "@/shared/assistant-actions";
import { schemaEnums } from "@/shared/api/generated/validation";
import type { FormRecordReceivedPreset } from "../../api/types";
import { ALL_FILTER_OPTION, recordScopeKey } from "../../lib/recordFilters";
import { formatRespondentName } from "../../lib/values";
import { formRecordQuickViewPath } from "../../registration";
import { documentSenderOptions, documentsQueryKey, fetchDocumentFacets, searchDocuments } from "../api";
import { DocumentPanel, type DocumentPanelIntent } from "../components/DocumentPanel";
import { DocumentStatus } from "../components/DocumentStatus";
import { defaultDocumentSort, documentSearch, documentSelectionKey, documentSort, type SelectedDocumentFilters } from "../lib/documentFilters";
import type { DocumentSenderOption, FormDocumentRow, FormDocumentState } from "../types";

const receivedPresets = ["Today", "Last7Days", "ThisMonth"] as const satisfies readonly FormRecordReceivedPreset[];
const documentIcons: Partial<Record<string, LucideIcon>> = {
  "image/jpeg": FileImage,
  "image/png": FileImage,
  "text/csv": FileSpreadsheet,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": FileSpreadsheet,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": FileType,
};
const noSender = ALL_FILTER_OPTION;
const documentPanelState = z.object({ id: z.guid(), intent: z.enum(["inspect", "discard", "pass", "reopen"]), page: z.number().int().positive().optional() });

const senderValue = (sender: DocumentSenderOption) => sender.kind + ":" + sender.id;

export function DocumentsPage({ me }: ModuleContentProps) {
  const scope = recordScopeKey(me);
  const allowReading = me.features.includes("assistant");
  return <DocumentsWorkspace key={scope} scope={scope} allowReading={allowReading}
    allowBuilding={allowReading && me.effectivePermissions.organization.includes("forms.manage")} />;
}

function DocumentsWorkspace({ scope, allowReading, allowBuilding }: { scope: string; allowReading: boolean; allowBuilding: boolean }) {
  const { t } = useTranslation(["forms", "common"]);
  const { phone } = useAppChrome();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const id = z.guid().safeParse(params.get(documentSelectionKey)).data ?? null;
  const sort = documentSort(params.get("sort") ?? undefined);
  const proposalId = z.guid().safeParse(params.get(assistantProposalParam)).data;
  const routeSelection = documentPanelState.safeParse(location.state).data;
  const intent = routeSelection?.id === id ? routeSelection.intent : "inspect";
  const pageFromPanel = routeSelection?.id === id ? routeSelection.page : undefined;
  const [privateSearch, setPrivateSearch] = useState("");
  const [filters, setFilters] = useState<SelectedDocumentFilters>({});
  const [senderOpen, setSenderOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [seenLocation, setSeenLocation] = useState(location.key);
  if (seenLocation !== location.key) {
    setSeenLocation(location.key);
    if (pageFromPanel !== undefined) setPage(pageFromPanel);
  }
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);
  const term = useDebouncedValue(privateSearch);
  const selected = documentSearch(filters, term);
  const request = { ...selected, page, pageSize, sort };
  const key = documentsQueryKey(scope);
  const query = useQuery({ queryKey: [...key, "search", request],
    queryFn: ({ signal }) => searchDocuments(request, signal), placeholderData: keepPreviousData,
    meta: { silent: true, blocksView: true } });
  const facets = useQuery({ queryKey: [...key, "facets", selected],
    queryFn: ({ signal }) => fetchDocumentFacets(selected, signal), placeholderData: keepPreviousData,
    meta: { silent: true } });
  const senders = useResourceOptions(documentSenderOptions(scope), senderOpen);
  useEffect(() => {
    const allowed = publicDocumentParams(id, sort, proposalId);
    if (params.toString() !== allowed.toString()) setParams(allowed, { replace: true, state: location.state });
  }, [id, location.state, params, proposalId, setParams, sort]);
  const totalPages = query.isPlaceholderData ? undefined : query.data?.totalPages;
  if (totalPages !== undefined && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages));

  // Mientras cambian filtros, página u orden, la respuesta anterior no ubica el documento en la nueva lista.
  const settled = !query.isPlaceholderData && !query.isError && query.data?.page === page ? query.data : undefined;
  const index = settled?.items.findIndex((row) => row.id === id) ?? -1;
  const adjacent = (wanted: number, enabled: boolean) => {
    const adjacentRequest = { ...request, page: wanted };
    return { queryKey: [...key, "search", adjacentRequest], enabled: !phone && enabled,
      queryFn: ({ signal }: { signal: AbortSignal }) => searchDocuments(adjacentRequest, signal), meta: { silent: true } };
  };
  const readPrevious = index === 0 && settled?.hasPrevious === true;
  const readNext = index >= 0 && index === (settled?.items.length ?? 0) - 1 && settled?.hasNext === true;
  const previousPage = useQuery(adjacent(page - 1, readPrevious));
  const nextPage = useQuery(adjacent(page + 1, readNext));
  const previousId = settled?.items[index - 1]?.id ?? (readPrevious && !previousPage.isError ? previousPage.data?.items.at(-1)?.id : null) ?? null;
  const nextId = index < 0 ? null : settled?.items[index + 1]?.id ?? (readNext && !nextPage.isError ? nextPage.data?.items[0]?.id : null) ?? null;

  const title = t("forms:documents.title");
  const stateLabel = (state: FormDocumentState) => t(`forms:documents.states.${state}`);
  const stateCell = (row: FormDocumentRow) => <DocumentStatus document={row} />;
  const setFilter = <K extends keyof SelectedDocumentFilters,>(name: K, choice: SelectedDocumentFilters[K]) => {
    setFilters((current) => ({ ...current, [name]: choice }));
    setPage(1);
  };
  const setSort = (value: string) => { setPage(1); setParams(publicDocumentParams(id, documentSort(value), proposalId), { replace: true }); };
  const clear = () => { setFilters({}); setPrivateSearch(""); setPage(1); };
  const open = (documentId: string, nextIntent: DocumentPanelIntent = "inspect", nextPage?: number) => {
    setParams(publicDocumentParams(documentId, sort), { replace: true, state: { id: documentId, intent: nextIntent, page: nextPage }, preventScrollReset: true });
  };
  const close = () => setParams(publicDocumentParams(null, sort), { replace: true });
  const selectAdjacent = (next: string) => {
    if (next === previousId) open(next, "inspect", readPrevious ? page - 1 : undefined);
    else if (next === nextId) open(next, "inspect", readNext ? page + 1 : undefined);
  };
  const fields = facets.data;
  const filterOptions = (items: { id?: string | null; label?: string | null }[] | undefined) =>
    (items ?? []).flatMap(({ id, label }) => id && label ? [{ value: id, label }] : []);
  function makeFilter(name: string, label: string, all: string, value: string | undefined, options: FilterBarFilter["options"],
    onChange: (value: string | undefined) => void): FilterBarFilter {
    return { key: name, label, menuLabel: label, active: value !== undefined, value: value ?? ALL_FILTER_OPTION,
      options: [{ label: all, value: ALL_FILTER_OPTION }, ...options],
      onChange: (next) => onChange(next === ALL_FILTER_OPTION ? undefined : next) };
  }
  const senderOptions = senders.items.map((sender) => ({ value: senderValue(sender), label: sender.label }));
  const ownSender = filters.sender;
  if (ownSender && !senderOptions.some(({ value }) => value === senderValue(ownSender))) {
    senderOptions.push({ value: senderValue(ownSender), label: ownSender.label });
  }
  const filtersOfPage: FilterBarFilter[] = [
    makeFilter("form", t("forms:documents.form"), t("forms:documents.allForms"), filters.form, filterOptions(fields?.forms),
      (next) => setFilter("form", next)),
    makeFilter("state", t("forms:documents.state"), t("forms:documents.allStates"), filters.state,
      schemaEnums.FormDocumentState.map((state) => ({ value: state, label: stateLabel(state) })),
      (next) => setFilter("state", schemaEnums.FormDocumentState.find((state) => state === next))),
    makeFilter("company", t("forms:documents.company"), t("forms:documents.allCompanies"), filters.company,
      filterOptions(fields?.companies), (next) => setFilter("company", next)),
    { ...makeFilter("sender", t("forms:documents.sender"), t("forms:documents.allSenders"),
      ownSender ? senderValue(ownSender) : undefined, senderOptions,
      (next) => setFilter("sender", next === noSender ? undefined : senders.knownItems.find((row) => senderValue(row) === next))),
      onOpenChange: setSenderOpen, remote: senders.remote },
    makeFilter("received", t("forms:documents.received"), t("forms:documents.allDates"), filters.received ?? undefined,
      receivedPresets.map((value) => ({ value, label: t(`forms:documents.receivedPresets.${value}`) })),
      (next) => setFilter("received", receivedPresets.find((value) => value === next))),
  ];

  function rowActions(row: FormDocumentRow) {
    const label = t("forms:documents.review");
    return <RowActions title={row.fileName} label={t("forms:documents.rowActions", { file: row.fileName })}
      actions={[
        { label, accessibleName: label, icon: Eye, onSelect: () => open(row.id) },
        { label: t("forms:documents.pass"), accessibleName: t("forms:documents.pass"), icon: ArrowRight,
          hidden: !row.canReview || row.state !== "Proposed", onSelect: () => open(row.id, "pass") },
        { label: t("forms:documents.reopen"), accessibleName: t("forms:documents.reopen"), icon: RotateCcw,
          hidden: !row.canReview || row.state !== "Discarded", onSelect: () => open(row.id, "reopen") },
        { label: t("forms:documents.discard"), accessibleName: t("forms:documents.discard"), icon: Trash2,
          hidden: !row.canReview || !["Received", "Proposed", "Unclassified"].includes(row.state),
          destructive: true, onSelect: () => open(row.id, "discard") },
      ]} />;
  }

  const columns: Column<FormDocumentRow>[] = [
    { id: "fileName", header: t("forms:documents.file"), type: "custom", mobile: "primary", width: "14.5rem",
      cell: (row) => <Button type="button" variant="link" size="sm" className="w-full justify-start text-left whitespace-normal"
        data-document-link={row.id} onClick={() => open(row.id)}>
        <DocumentTypeIcon mediaType={row.mediaType} /><span className="min-w-0 [overflow-wrap:anywhere]">{row.fileName}</span>
      </Button> },
    { id: "state", header: t("forms:documents.state"), sortable: true, sortAs: "status", type: "custom", minWidth: "12rem", cell: stateCell },
    { id: "receivedAtUtc", header: t("forms:documents.received"), sortable: true, type: "dateTime",
      minWidth: "8.25rem", value: (row) => row.receivedAtUtc },
    { id: "sender", header: t("forms:documents.sentBy"), sortable: true, type: "text",
      minWidth: "10rem", value: (row) => formatRespondentName(row.sender, t) },
    { id: "senderKind", header: t("forms:documents.customer"), sortable: true, type: "boolean",
      minWidth: "6rem", value: (row) => row.sender.kind === "Contact" },
    { id: "formName", header: t("forms:documents.form"), sortable: true, type: "text", minWidth: "9rem", value: (row) => row.formName },
    { id: "company", header: t("forms:documents.company"), sortable: true, type: "text", minWidth: "9rem", value: (row) => row.company?.name },
    { id: "summary", header: t("forms:documents.summary"), type: "text", minWidth: "10rem", value: (row) => row.summary },
    { id: "record", header: t("forms:documents.record"), sortable: true, type: "custom", minWidth: "8rem",
      cell: (row) => row.record ? <Link to={formRecordQuickViewPath(row.record.definitionId, row.record.id)}>{row.record.displayNumber}</Link> : <EmptyValue /> },
    { id: "deleteAtUtc", header: t("forms:documents.deleteAt"), sortable: true, type: "dateTime",
      minWidth: "8.25rem", value: (row) => row.deleteAtUtc },
    { id: "actions", header: t("forms:forms.columns.actions"), type: "actions", pinned: "right", width: "3.125rem", cell: rowActions },
  ];
  const chosen = query.data?.items.find((row) => row.id === id);
  const closeSearch = publicDocumentParams(null, sort).toString();
  const panel = id && <DocumentPanel intent={intent} intentKey={location.key} scope={scope} id={id} allowReading={allowReading}
    allowBuilding={allowBuilding} fileName={chosen?.fileName} phone={phone} onClose={close}
    closeHref={closeSearch ? location.pathname + "?" + closeSearch : location.pathname}
    previousId={previousId} nextId={nextId} onSelect={selectAdjacent}
    position={index < 0 ? null : (page - 1) * pageSize + index + 1} total={settled?.totalCount ?? 0} />;
  if (phone && panel) return panel;
  const items = query.data?.items ?? [];
  const result = query.data;
  return <Page title={title}>
    <FilterBar label={title} searchLabel={t("forms:documents.search")} searchValue={privateSearch}
      onSearchChange={(text) => { setPrivateSearch(text); setPage(1); }} filters={filtersOfPage} onClear={clear}
      clearLabel={t("common:filters.clearAll")} phoneTools="search-and-filter" screen={title}
      sort={{ columns, value: sort, onChange: setSort }} />
    <Surface phoneFlush>
      <DataTable columns={columns} rows={items} rowKey={(row) => row.id} openRowKey={id}
        isLoading={query.isPending} isFetching={query.isFetching} failure={query.error}
        error={query.isError ? t("forms:documents.loadError") : undefined} onRetry={() => void query.refetch()}
        emptyTitle={t(privateSearch || Object.values(filters).some(Boolean) ? "forms:documents.noMatches" : "forms:documents.empty")} sort={sort} onSortChange={setSort}
        mobileRow={(row) => <ListCard leading={<DocumentTypeIcon mediaType={row.mediaType} />} title={row.fileName} onClick={() => open(row.id)}
          fields={[
            { label: t("forms:documents.form"), value: row.formName ?? <EmptyValue /> },
            { label: t("forms:documents.sentBy"), value: formatRespondentName(row.sender, t) },
            { label: t("forms:documents.received"), value: <DateText value={row.receivedAtUtc} kind="dateTime" /> },
            { label: t("forms:documents.state"), value: stateCell(row) },
          ]} trailing={rowActions(row)} />} />
      {!query.isError && result && result.totalCount > 0 && result.totalPages !== undefined && result.hasNext !== undefined
        && result.hasPrevious !== undefined && <Pagination page={page} pageSize={pageSize} totalCount={result.totalCount}
          totalPages={result.totalPages} hasNext={result.hasNext} hasPrevious={result.hasPrevious}
          onPageChange={setPage} onPageSizeChange={(size) => { if (isPageSize(size)) { setPageSize(size); setPage(1); } }} />}
    </Surface>
    {panel}
  </Page>;
}

function DocumentTypeIcon({ mediaType }: { mediaType: string }) {
  const Icon = documentIcons[mediaType] ?? FileText;
  return <Icon aria-hidden="true" className="size-5 shrink-0" />;
}

function publicDocumentParams(id: string | null, sort: string, proposalId?: string) {
  const params = new URLSearchParams();
  if (id) params.set(documentSelectionKey, id);
  if (id && proposalId) params.set(assistantProposalParam, proposalId);
  if (sort !== defaultDocumentSort) params.set("sort", sort);
  return params;
}
