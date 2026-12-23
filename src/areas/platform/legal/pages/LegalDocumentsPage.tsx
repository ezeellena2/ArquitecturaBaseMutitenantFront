import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { FileText, Plus, FileSearch } from "lucide-react";
import { useFormat } from "@/shared/format/useFormat";
import { usePagination } from "@/shared/hooks/usePagination";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import type { PlatformLegalDocumentGroupResponse } from "@/shared/api/types";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePermissions } from "@/auth/usePermissions";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogDescription, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FilterBar } from "@/shared/ui/FilterBar";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { Page } from "@/shared/ui/Page";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { sortRows } from "@/shared/ui/tableSort";
import { fetchLegalDocuments, legalDocumentsQueryKey } from "../api/legalDocuments";
import { nextEffectiveVersion } from "../lib/legalVersions";

type Document = PlatformLegalDocumentGroupResponse;

export function LegalDocumentsPage() {
  const { t } = useTranslation(["platformLegal", "enums", "common"]); const format = useFormat(); const { phone } = useAppChrome(); const navigate = useNavigate();
  const documents = useQuery({ queryKey: legalDocumentsQueryKey, queryFn: fetchLegalDocuments, meta: { silent: true, blocksView: true } });
  // Los documentos llegan enteros: ordenan en el navegador, con el orden en la dirección (264).
  const { sort, setSort } = usePagination();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const { canPlatform } = usePermissions();
  const canManage = canPlatform("platform.legal.manage");
  const { selection, open, close } = useQuickDetail(JSON.stringify([canManage, sort]), documents.isFetching);
  const selected = canManage && !documents.isError && selection ? documents.data?.find((doc) => doc.kind === selection.id) : undefined;
  if (selection && !selected) close(Promise.resolve());
  const restore = useRestoreFocusOnClose(Boolean(selected), selection?.trigger);
  if (documents.isError && !documents.data) return <LoadErrorPage onRetry={() => { void documents.refetch(); }} />;
  const rows = documents.data ?? []; const title = t("platformLegal:title"); const publish = t("platformLegal:newVersion");
  const documentName = (document: Document) => t(`enums:LegalDocumentKind.${document.kind}`);
  const versionText = (version: number | null | undefined) => version == null ? <EmptyValue /> : t("platformLegal:version", { version: format.formatInteger(version) });
  const show = (document: Document, trigger: HTMLElement | null) => {
    if (canManage && !documents.isError) open(document.kind, trigger, ordered.indexOf(document));
  };
  const identity = (document: Document) => <CompactIdentity id={document.kind} title={documentName(document)}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><FileText className="size-4" /></span>}
    onOpen={(trigger) => show(document, trigger)} />;
  const actions = (document: Document) => <RowActions label={t("platformLegal:rowActions", { name: documentName(document) })} title={documentName(document)}
    actions={[{ label: t("platformLegal:detail"), accessibleName: t("platformLegal:detail"), icon: FileSearch, onSelect: (trigger) => show(document, trigger) },
      { label: publish, accessibleName: publish, icon: Plus, onSelect: () => { void navigate(`/plataforma/legales/nueva?documento=${document.kind}`); } }]} />;
  const version = (value: number | null | undefined, since?: string | null) => value == null ? <EmptyValue /> :
    <span className="inline-flex flex-wrap items-baseline gap-x-2"><span>{versionText(value)}</span> <DateText value={since} className="text-xs text-[var(--t2)]" /></span>;
  const columns: Column<Document>[] = [
    { id: "kind", sortable: true, sortValue: documentName, header: t("platformLegal:columns.document"), type: "custom", mobile: "primary", className: "py-0", cell: identity },
    { id: "currentVersion", sortable: true, sortAs: "number", sortValue: (doc) => doc.currentVersion, header: t("platformLegal:columns.current"), type: "custom", cell: (doc) => version(doc.currentVersion, doc.currentEffectiveAtUtc) },
    { id: "scheduledVersion", sortable: true, sortAs: "number", sortValue: (doc) => nextEffectiveVersion(doc)?.version, header: t("platformLegal:columns.scheduled"), type: "custom",
      cell: (doc) => { const next = nextEffectiveVersion(doc); return version(next?.version, next?.effectiveAtUtc); } },
    { id: "actions", header: t("platformLegal:columns.actions"), type: "actions", cell: actions },
  ];
  const sorts: Column<Document>[] = [...columns,
    { id: "currentEffectiveAtUtc", sortable: true, header: t("platformLegal:columns.currentSince"), type: "date", value: (doc) => doc.currentEffectiveAtUtc },
    { id: "scheduledEffectiveAtUtc", sortable: true, header: t("platformLegal:columns.scheduledSince"), type: "date", value: (doc) => nextEffectiveVersion(doc)?.effectiveAtUtc },
  ];
  const ordered = sortRows(rows, sorts, sort);
  const next = selected && nextEffectiveVersion(selected);
  const total = rows.reduce((sum, doc) => sum + doc.versions.length, 0);
  const summary = documents.data && !documents.isError ? t("platformLegal:summary", {
    documents: t("platformLegal:documents", { count: rows.length, total: format.formatInteger(rows.length) }),
    versions: t("platformLegal:versions", { count: total, total: format.formatInteger(total) }),
  }) : undefined;
  return <Page title={title} cover={{ leading: <FileText className="size-5" /> }} summary={summary}
    phoneSubtitle={t("common:navigation.administration")} backTo={phone ? { to: "/plataforma/mas", label: t("platformLegal:back") } : undefined} phoneBody="flush"
    actions={<Button asChild><Link to="/plataforma/legales/nueva"><Plus aria-hidden="true" />{publish}</Link></Button>} fab={{ label: publish, to: "/plataforma/legales/nueva" }}>
    <FilterBar label={title} filters={[]} phoneTools="none" onClear={() => setSort("")} sort={{ columns: sorts, value: sort, onChange: setSort }} />
    <Surface className="overflow-hidden" phoneFlush>
      <DataTable preferList={narrow} columns={columns} rows={ordered} rowKey={(doc) => doc.kind} isLoading={documents.isPending}
        sort={sort} onSortChange={setSort} openRowKey={selected?.kind ?? null}
        mobileRow={(doc) => {
          const future = nextEffectiveVersion(doc);
          return <CompactPhoneRow identity={identity(doc)} trailing={actions(doc)}
            summary={<span className="inline-flex flex-wrap items-center justify-end gap-x-1">
              {doc.currentVersion != null ? t("platformLegal:currentShort", { version: format.formatInteger(doc.currentVersion) }) : <EmptyValue />}
              {future ? <span>{t("platformLegal:futureShort", { version: format.formatInteger(future.version), date: format.formatDate(future.effectiveAtUtc) })}</span> : null}
            </span>} />;
        }} />
    </Surface>
    <Dialog open={Boolean(selected)} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent onCloseAutoFocus={restore}>
        <DialogHeader><DialogTitle>{selected && documentName(selected)}</DialogTitle></DialogHeader>
        {selected && <DialogBody>
          <DetailGrid phone={phone} layout="summary" items={[
            { key: "current", label: t("platformLegal:columns.current"), value: versionText(selected.currentVersion) },
            { key: "since", label: t("platformLegal:columns.currentSince"), value: <DateText kind="dateTime" value={selected.currentEffectiveAtUtc} /> },
            { key: "scheduled", label: t("platformLegal:columns.scheduled"), value: versionText(next?.version) },
            { key: "from", label: t("platformLegal:columns.scheduledSince"), value: <DateText kind="dateTime" value={next?.effectiveAtUtc} /> },
          ]} />
          <DialogDescription>{t("platformLegal:reading")}</DialogDescription>
        </DialogBody>}
        <DialogFooter><Button type="button" variant="outline" onClick={() => close()}>{t("common:actions.close")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </Page>;
}
