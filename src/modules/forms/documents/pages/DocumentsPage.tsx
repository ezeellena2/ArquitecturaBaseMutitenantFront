import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, FileImage, FileSpreadsheet, FileText, FileType, RotateCcw, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { publishAccessError } from "@/shared/api/accessErrorStore";
import { defaultPageSize, isPageSize, type PageSize } from "@/shared/api/pageSizes";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { focusIdentity } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleContentProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Button } from "@/shared/ui/button";
import { FilterBar, type FilterBarFilter, type MultipleFilter } from "@/shared/ui/FilterBar";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { useLocation, useSearchParams } from "react-router";
import { z } from "zod";
import { assistantProposalParam } from "@/shared/assistant-actions";
import { schemaEnums, validationConstraints } from "@/shared/api/generated/validation";
import type { FormRecordReceivedPreset } from "../../api/types";
import { ALL_FILTER_OPTION, companyOptionLabel, recordScopeKey } from "../../lib/recordFilters";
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
const limits = validationConstraints.FormRecordFiltersHttpRequest;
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
  const format = useFormat();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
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

  // En el teléfono la consulta reemplaza a la lista: al volver, el foco va a la fila que la abrió, ya con la lista releída.
  const consulted = useRef<string | null>(null);
  const listed = query.isSuccess && !query.isFetching;
  useEffect(() => {
    if (id) consulted.current = phone ? id : null;
    else if (consulted.current && listed) {
      focusIdentity(consulted.current);
      consulted.current = null;
    }
  }, [id, listed, phone]);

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
  const setFilter = (change: SelectedDocumentFilters) => {
    setFilters((current) => ({ ...current, ...change }));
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
  const fields = facets.isPlaceholderData || facets.isError ? undefined : facets.data;
  const forms = (fields?.forms ?? []).flatMap(({ id, label }) => id && label ? [{ value: id, label }] : []);
  const companies = (fields?.companies ?? []).map(({ id, label }) => ({
    value: id ?? "none", label: companyOptionLabel(id ?? "none", label ?? "", t),
  }));
  function makeFilter(name: string, label: string, all: string, value: string | undefined, options: FilterBarFilter["options"],
    onChange: (value: string | undefined) => void): FilterBarFilter {
    return { key: name, label, menuLabel: label, active: value !== undefined, value: value ?? ALL_FILTER_OPTION,
      options: [{ label: all, value: ALL_FILTER_OPTION }, ...options],
      onChange: (next) => onChange(next === ALL_FILTER_OPTION ? undefined : next) };
  }
  const senderOptions = senders.items.map((sender) => ({ value: senderValue(sender), label: sender.label }));
  const selectedSenders = filters.senders ?? [];
  const selectedCompanies = filters.companies ?? [];
  const filterClearLabel = t("forms:records.filters.clearSelection");
  const filtersOfPage: (FilterBarFilter | MultipleFilter)[] = [
    // Durante la convivencia, un lector anterior no conoce «forms». Solo se ofrece y envía «form».
    { ...makeFilter("form", t("forms:documents.form"), t("forms:documents.allForms"), filters.form, forms,
      (next) => setFilter({ form: next, formLabel: forms.find((item) => item.value === next)?.label })),
      selectedLabel: filters.formLabel },
    { key: "state", multiple: true, filterClearLabel, label: t("forms:documents.readState"), menuLabel: t("forms:documents.readState"),
      active: Boolean(filters.states?.length), value: filters.states ?? [], placeholder: t("forms:documents.allReadStates"),
      options: schemaEnums.FormDocumentState.map((state) => ({ value: state, label: stateLabel(state) })),
      onChange: (next) => setFilter({ states: schemaEnums.FormDocumentState.filter((state) => next.includes(state)) }) },
    { key: "company", multiple: true, filterClearLabel, label: t("forms:documents.company"), menuLabel: t("forms:documents.company"),
      active: selectedCompanies.length > 0, value: selectedCompanies, placeholder: t("forms:documents.allCompanies"),
      options: companies, max: limits.companies.maxItems,
      selectedOptions: selectedCompanies.map((value) => ({ value, label: companyOptionLabel(value, filters.companyLabels?.[value] ?? "", t) })),
      onChange: (next) => setFilter({ companies: next, companyLabels: Object.fromEntries(next.map((value) =>
        [value, companies.find((item) => item.value === value)?.label ?? filters.companyLabels?.[value] ?? ""])) }) },
    { key: "sender", multiple: true, filterClearLabel, label: t("forms:documents.sender"), menuLabel: t("forms:documents.sender"),
      active: selectedSenders.length > 0, value: selectedSenders.map(senderValue), placeholder: t("forms:documents.allSenders"),
      options: senderOptions, selectedOptions: selectedSenders.map((sender) => ({ value: senderValue(sender), label: sender.label })),
      max: limits.respondents.maxItems, onOpenChange: setSenderOpen, remote: senders.remote,
      onChange: (next) => {
        const known = [...senders.knownItems, ...selectedSenders];
        const picked = next.map((value) => known.find((sender) => senderValue(sender) === value));
        if (picked.every((item) => item !== undefined)) setFilter({ senders: picked });
      } },
    makeFilter("received", t("forms:documents.received"), t("forms:documents.allDates"), filters.received ?? undefined,
      receivedPresets.map((value) => ({ value, label: t(`forms:documents.receivedPresets.${value}`) })),
      (next) => setFilter({ received: receivedPresets.find((value) => value === next) })),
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

  const identity = (row: FormDocumentRow) => <CompactIdentity id={row.id} leading={<DocumentTypeIcon mediaType={row.mediaType} />}
    title={row.fileName} onOpen={() => open(row.id)} />;
  const columns: Column<FormDocumentRow>[] = [
    { id: "fileName", header: t("forms:documents.file"), type: "custom", mobile: "primary", cell: identity },
    { id: "state", header: t("forms:documents.readState"), sortable: true, sortAs: "status", type: "custom", cell: stateCell },
    { id: "actions", header: t("forms:forms.columns.actions"), type: "actions", cell: rowActions },
  ];
  // Lo que salió de la fila se ve en la consulta y sigue ordenando la lista.
  const sortColumns = [...columns,
    { id: "receivedAtUtc", header: t("forms:documents.received"), sortable: true, type: "dateTime" as const },
    { id: "sender", header: t("forms:documents.sentBy"), sortable: true, type: "text" as const },
    { id: "senderKind", header: t("forms:documents.customer"), sortable: true, type: "boolean" as const },
    { id: "formName", header: t("forms:documents.form"), sortable: true, type: "text" as const },
    { id: "company", header: t("forms:documents.company"), sortable: true, type: "text" as const },
    { id: "record", header: t("forms:documents.record"), sortable: true, type: "text" as const },
    { id: "deleteAtUtc", header: t("forms:documents.deleteAt"), sortable: true, type: "dateTime" as const },
  ];
  const chosen = query.data?.items.find((row) => row.id === id);
  const closeSearch = publicDocumentParams(null, sort).toString();
  const panel = id && <DocumentPanel intent={intent} intentKey={location.key} scope={scope} id={id} allowReading={allowReading}
    allowBuilding={allowBuilding} fileName={chosen?.fileName} phone={phone} onClose={close}
    closeHref={closeSearch ? location.pathname + "?" + closeSearch : location.pathname}
    previousId={previousId} nextId={nextId} onSelect={selectAdjacent}
    position={index < 0 ? null : (page - 1) * pageSize + index + 1} total={settled?.totalCount ?? 0} />;
  const client = useQueryClient();
  const denied = [query.error, facets.error, senders.error, previousPage.error, nextPage.error]
    .find((error): error is ApiError => error instanceof ApiError && error.status === 403);
  useEffect(() => {
    if (!denied) return;
    publishAccessError(denied);
    client.removeQueries({ queryKey: documentsQueryKey(scope) });
  }, [client, denied, scope]);
  if (denied) return null;
  if (phone && panel) return panel;
  const items = query.data?.items ?? [];
  const result = query.data;
  return <Page title={title} phoneBody="gray" cover={{ leading: <FileText className="size-5" /> }}
    summary={result ? t("forms:documents.count", countOf(format, result.totalCount)) : t("forms:documents.readingTitle")}>
    <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
      <FilterBar label={title} searchLabel={t("forms:documents.search")} searchValue={privateSearch}
        onSearchChange={(text) => { setPrivateSearch(text); setPage(1); }} filters={filtersOfPage} onClear={clear}
        extraChips={[]} clearLabel={t("common:filters.clearAll")} phoneTools="compact" className="rounded-none border-0 md:p-4" screen={title}
        sort={{ columns: sortColumns, value: sort, onChange: setSort }} />
      {facets.isError && <div role="alert" className="flex flex-wrap items-center gap-2 px-4 py-2">
        <span>{t("forms:documents.optionsError")}</span>
        <Button type="button" variant="link" onClick={() => void facets.refetch()}>{t("common:actions.retry")}</Button>
      </div>}
      <DataTable preferList={narrow} columns={columns} rows={items} rowKey={(row) => row.id} openRowKey={id}
        isLoading={query.isPending} isFetching={query.isFetching} failure={query.error}
        error={query.isError ? t("forms:documents.loadError") : undefined} onRetry={() => void query.refetch()}
        emptyTitle={t(privateSearch || filtersOfPage.some((filter) => filter.active) ? "forms:documents.noMatches" : "forms:documents.empty")} sort={sort} onSortChange={setSort}
        mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={stateCell(row)} trailing={rowActions(row)} />} />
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
  return <span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-[0.5rem] bg-[var(--marca-t)] text-[var(--marca-tx)]">
    <Icon className="size-4" />
  </span>;
}

function publicDocumentParams(id: string | null, sort: string, proposalId?: string) {
  const params = new URLSearchParams();
  if (id) params.set(documentSelectionKey, id);
  if (id && proposalId) params.set(assistantProposalParam, proposalId);
  if (sort !== defaultDocumentSort) params.set("sort", sort);
  return params;
}
