import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useDropAssistantProposal, useLoadAssistantProposalOnce, withAssistantProposal } from "@/shared/assistant-actions";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { usePanelArrowKeys } from "@/shared/hooks/usePanelArrowKeys";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { useFormat } from "@/shared/format/useFormat";
import { now } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormError } from "@/shared/ui/FormError";
import { BooleanText } from "@/shared/ui/format/BooleanText";
import { DateText } from "@/shared/ui/format/DateText";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { SidePanel } from "@/shared/ui/SidePanel";
import { toastSuccess } from "@/shared/ui/sonner";
import { formRecordsByFormQueryRoot } from "../../api/records";
import { EntryField } from "../../components/entry/EntryField";
import { RecordNavButtons } from "../../components/records/RecordNavigation";
import { serializeEntry } from "../../lib/entryProjection";
import { entryValueFromRecord } from "../../lib/recordCorrection";
import type { EntryValues } from "../../lib/recordForm";
import { formatRecordValue, formatRespondentName } from "../../lib/values";
import { formDocumentBuildPath, formDocumentEntryPath, formRecordQuickViewPath } from "../../registration";
import {
  changeDocumentState, documentDetailKey, documentsQueryKey, fetchDocument, readDocument, sameDocumentOperation, saveDocument, sendDocument,
} from "../api";
import type { FormDocumentDetail, SaveFormDocument } from "../types";
import { documentDeadline } from "../lib/documentDeadline";
import { reviewedDocumentValue } from "../lib/documentEntry";
import { documentSelectionKey } from "../lib/documentFilters";
import { discardDocumentAction, noDocumentProposalFields, recordDocumentAction, reopenDocumentAction, reviewedDocumentProposal, type ReadyDocumentProposal } from "../lib/documentProposal";
import { duplicateDocumentRecord } from "../lib/duplicateDocument";
import { DocumentPreview } from "./DocumentPreview";
import { DocumentStatus } from "./DocumentStatus";

type DocumentAction = "discard" | "reopen" | "pass";
export type DocumentPanelIntent = DocumentAction | "inspect";
const selectionKeys = [documentSelectionKey];
const maxTimeoutMs = 2_147_483_647;

function useDocumentDeadline(scope: string, id: string, deadline: number | null) {
  const client = useQueryClient();
  const [checkedAt, setCheckedAt] = useState<number>();
  useEffect(() => {
    if (deadline === null) return;
    let timer: ReturnType<typeof setTimeout>;
    let checked = false;
    const check = () => {
      clearTimeout(timer);
      if (checked) return;
      const remaining = deadline - now();
      if (remaining > 0) {
        timer = setTimeout(check, Math.min(Math.ceil(remaining), maxTimeoutMs));
        return;
      }
      // La API decide si cambió el estado, el permiso o el plazo. Un solo pedido por corte.
      checked = true;
      setCheckedAt(deadline);
      void client.invalidateQueries({ queryKey: documentDetailKey(scope, id), exact: true }, { cancelRefetch: false });
      for (const key of ["search", "facets", "open-count"]) {
        void client.invalidateQueries({ queryKey: [...documentsQueryKey(scope), key] }, { cancelRefetch: false });
      }
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [client, scope, id, deadline]);
  return deadline !== null && (deadline === checkedAt || now() >= deadline);
}

/** Un documento recibido: su lectura, su revisión y el paso al anterior o al siguiente, al costado o en su pantalla del teléfono. */
export function DocumentPanel({ scope, id, fileName, phone, allowReading, allowBuilding, intent, intentKey, onClose,
  closeHref, previousId, nextId, onSelect, position, total }: {
  scope: string; id: string; fileName?: string; phone: boolean; allowReading: boolean; allowBuilding: boolean;
  intent: DocumentPanelIntent; intentKey: string; onClose: () => void; closeHref: string;
  previousId: string | null; nextId: string | null; onSelect: (id: string) => void; position: number | null; total: number;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const query = useQuery({ queryKey: documentDetailKey(scope, id), queryFn: ({ signal }) => fetchDocument(id, signal),
    staleTime: 0, gcTime: 0, meta: { silent: true } });
  const elapsed = useDocumentDeadline(scope, id, documentDeadline(query.data?.document));
  const detail = query.isError || elapsed ? undefined : query.data;
  const label = detail?.document.fileName ?? fileName ?? t("forms:documents.title");
  const back = { to: closeHref, label: t("forms:documents.title") };
  usePanelArrowKeys(!phone, previousId ? () => onSelect(previousId) : null, nextId ? () => onSelect(nextId) : null);
  // Una decisión o una edición iniciada antes del cambio de estado o permiso ya no corresponde.
  const body = detail ? <DocumentReview key={id + ":" + detail.document.state + ":" + detail.document.canReview}
    detail={detail} scope={scope} allowReading={allowReading}
    allowBuilding={allowBuilding} intent={intent} intentKey={intentKey} phoneBack={phone ? back : undefined}
    reload={async () => { await query.refetch(); }} />
    : query.isError || (elapsed && !query.isFetching) ? <FormError message={<>
      <span>{query.isError ? apiErrorMessage(query.error, t) : t("forms:documents.loadError")}</span>
      <Button type="button" variant="outline" onClick={() => void query.refetch()}>{t("common:actions.retry")}</Button>
    </>} /> : <FormSkeleton zones={2} />;
  return phone ? detail ? body : <Page title={label} backTo={back}>{body}</Page>
    : <SidePanel open label={label} title={label} onClose={onClose}
      returnFocusTo={() => document.querySelector<HTMLElement>(`button[data-detail-id="${CSS.escape(id)}"]`)}
      headerActions={<RecordNavButtons subject="document" previousId={previousId} nextId={nextId} onSelect={onSelect} keyboardHint />}
      footer={position !== null ? t("forms:recordDetail.position", { position: format.formatInteger(position), total: format.formatInteger(total) }) : null}>
      {body}
    </SidePanel>;
}

function DocumentReview({ detail, scope, allowReading, allowBuilding, intent, intentKey, phoneBack, reload }: {
  detail: FormDocumentDetail; scope: string; allowReading: boolean; allowBuilding: boolean;
  intent: DocumentPanelIntent; intentKey: string; phoneBack?: { to: string; label: string }; reload: () => Promise<void>;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { document, definitionId, entry } = detail;
  const pendingReview = document.state === "Proposed" || document.state === "Unclassified" || document.state === "Received";
  const canChange = document.canReview && pendingReview && !detail.isReading;
  const [seenIntent, setSeenIntent] = useState<string>();
  const [confirm, setConfirm] = useState<DocumentAction | "duplicate" | null>(null);
  const [decisionVersion, setDecisionVersion] = useState(document.version);
  const [proposedDecision, setProposedDecision] = useState<(ReadyDocumentProposal & { action: DocumentAction }) | null>(null);
  const dropProposal = useDropAssistantProposal();
  const discard = useAssistantProposal(discardDocumentAction, noDocumentProposalFields);
  const record = useAssistantProposal(recordDocumentAction, noDocumentProposalFields, undefined, undefined, { readOnMount: false });
  const reopen = useAssistantProposal(reopenDocumentAction, noDocumentProposalFields);
  const reopenReady = reviewedDocumentProposal(reopen, document);
  const discardReady = reviewedDocumentProposal(discard, document);
  const recordReady = reviewedDocumentProposal(record, document);
  const [repeated, setRepeated] = useState<ApiError>();
  const [chosen, setChosen] = useState<string>();
  const [edits, setEdits] = useState<EntryValues>({});
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(new Set());
  const [editedVersion, setEditedVersion] = useState<number>();
  const fields = new Map(entry?.questions.map((question) => [question.fieldId, question]));
  const dirty = Object.keys(edits).length > 0;
  const unsaved = useUnsavedChangesGuard(dirty, selectionKeys);
  const ready: (ReadyDocumentProposal & { action: DocumentAction }) | undefined = discardReady && canChange && !dirty
    ? { ...discardReady, action: "discard" }
    : reopenReady && !dirty ? { ...reopenReady, action: "reopen" }
    : recordReady && canChange && !dirty && definitionId && entry ? { ...recordReady, action: "pass" } : undefined;
  useLoadAssistantProposalOnce(ready, (proposal) => {
    if (proposal.action === "pass" && detail.requiresEntry) {
      void navigate(withAssistantProposal(formDocumentEntryPath(document.id), proposal.proposalId));
      return;
    }
    setProposedDecision(proposal);
    setDecisionVersion(proposal.version);
    setConfirm(proposal.action);
  });
  const changed = editedVersion !== undefined && editedVersion !== document.version;
  const refresh = () => client.invalidateQueries({ queryKey: documentsQueryKey(scope) });
  const edit = useMutation({
    mutationFn: (operation: { type: "save"; values: NonNullable<SaveFormDocument["values"]>; version: number }
      | { type: "read"; formId: string; version: number } | { type: "discard" | "reopen"; version: number }) => {
      if (operation.type === "save") return saveDocument(document.id, { values: operation.values, version: operation.version });
      if (operation.type === "read") return readDocument(document.id, { formId: operation.formId, version: operation.version });
      return changeDocumentState(document.id, operation.type, { version: operation.version });
    },
    meta: { handlesError: true }, gcTime: 0,
  });
  const pass = useIdempotentMutation((input: { id: string; version: number; confirmRepeated: boolean }, key) =>
    sendDocument({ documentId: input.id, version: input.version, confirmRepeated: input.confirmRepeated }, key),
  { meta: { handlesError: true }, sameOperation: (a, b) =>
    sameDocumentOperation({ documentId: a.id, version: a.version, confirmRepeated: a.confirmRepeated },
      { documentId: b.id, version: b.version, confirmRepeated: b.confirmRepeated }) });
  const busy = edit.isPending || pass.isPending;
  const decisionChanged = decisionVersion !== document.version || !document.canReview
    || (confirm === "reopen" ? document.state !== "Discarded" : !pendingReview);
  function choose(action: DocumentAction) {
    setProposedDecision(null);
    setDecisionVersion(document.version);
    setConfirm(action);
  }
  if (seenIntent !== intentKey) {
    setSeenIntent(intentKey);
    if (document.canReview && !dirty && !busy && (intent === "discard" && pendingReview
      || intent === "reopen" && document.state === "Discarded"
      || intent === "pass" && canChange && definitionId && entry && !detail.requiresEntry)) choose(intent);
  }
  const openEntry = useEffectEvent((action: DocumentPanelIntent) => {
    if (action === "pass" && canChange && definitionId && entry && detail.requiresEntry && !dirty && !busy) {
      void navigate(formDocumentEntryPath(document.id));
    }
  });
  useEffect(() => {
    openEntry(intent);
  }, [intent, intentKey]);

  function closeConfirmation() {
    setConfirm(null);
    if (proposedDecision) dropProposal();
    setProposedDecision(null);
  }

  async function completeProposal(action: DocumentAction, version?: number) {
    const completed = proposedDecision?.action === action ? proposedDecision : null;
    closeConfirmation();
    if (completed) await completed.markApplied(version);
  }

  async function applyEdit(operation: Parameters<typeof edit.mutate>[0]) {
    try {
      const saved = await edit.mutateAsync(operation);
      if (operation.type === "discard" || operation.type === "reopen") await completeProposal(operation.type, saved.version);
      else closeConfirmation();
      setEdits({});
      setInvalid(new Set());
      setEditedVersion(undefined);
      setChosen(undefined);
      await refresh();
    } catch {
      closeConfirmation();
      await refresh();
    }
  }

  async function applyPass(confirmRepeated = false) {
    setRepeated(undefined);
    try {
      const receipt = await pass.mutateAsync({ id: document.id, version: decisionVersion, confirmRepeated });
      await completeProposal("pass", receipt.version);
      if (definitionId) void client.invalidateQueries({ queryKey: formRecordsByFormQueryRoot(definitionId) });
      toastSuccess(t("forms:recordEntry.saved", { number: receipt.displayNumber }));
      await refresh();
    } catch (error) {
      if (error instanceof ApiError && error.code === "Forms.Document.Duplicate") {
        setRepeated(error);
        setConfirm("duplicate");
      } else {
        closeConfirmation();
        await refresh();
      }
    }
  }

  function save() {
    if (!entry || changed || invalid.size) return;
    const questions = entry.questions.filter((question) => Object.hasOwn(edits, question.fieldId));
    const { answers } = serializeEntry(questions, edits);
    const values: NonNullable<SaveFormDocument["values"]> = Object.fromEntries(questions.map((question) => [question.fieldId, null]));
    for (const answer of answers) if ("value" in answer) values[answer.fieldId] = answer.value;
    void applyEdit({ type: "save", values, version: document.version });
  }

  const why = document.discardReason === "Expired"
    ? (document.reasonLimit == null ? t("forms:documents.expiredUnknown")
      : t("forms:documents.expired", { n: format.formatInteger(document.reasonLimit) }))
    : document.unreadReason ? t(`forms:documents.unread.${document.unreadReason}`,
      { n: document.reasonLimit == null ? "" : format.formatInteger(document.reasonLimit) }) : detail.why;
  const requestError = edit.error ?? (pass.error?.code === "Forms.Document.Duplicate" ? null : pass.error);
  const conflict = changed || requestError instanceof ApiError && requestError.status === 409;
  const duplicateOf = duplicateDocumentRecord(repeated);
  const repeatedDescription = duplicateOf ? t("forms:documents.duplicateDescription", {
    number: duplicateOf.displayNumber, date: format.formatDateTime(duplicateOf.submittedAtUtc),
  }) : repeated?.detail;

  const actions = document.canReview && (document.state === "Discarded" || canChange) ? <>
    {document.state === "Discarded" && <Button type="button" onClick={() => choose("reopen")}>{t("forms:documents.reopen")}</Button>}
    {canChange && <Button type="button" variant="outline" disabled={busy || dirty || conflict} onClick={() => choose("discard")}>
      {t("forms:documents.discard")}
    </Button>}
    {canChange && definitionId && entry && (detail.requiresEntry
      ? <Button asChild variant="outline"><Link to={formDocumentEntryPath(document.id)}>{t("forms:documents.pass")}</Link></Button>
      : <Button type="button" disabled={busy || dirty || conflict} onClick={() => choose("pass")}>{t("forms:documents.pass")}</Button>)}
  </> : null;

  const review = <div className="flex min-w-0 flex-col gap-4">
    <div className="grid grid-cols-2 gap-3">
      {!phoneBack && <ReadOnlyField label={t("forms:documents.readState")}><DocumentStatus document={document} /></ReadOnlyField>}
      <ReadOnlyField label={t("forms:documents.sender")}>{formatRespondentName(document.sender, t)}</ReadOnlyField>
      <ReadOnlyField label={t("forms:documents.customer")}><BooleanText value={document.sender.kind === "Contact"} /></ReadOnlyField>
      <ReadOnlyField label={t("forms:documents.received")}><DateText value={document.receivedAtUtc} kind="dateTime" /></ReadOnlyField>
      {document.deleteAtUtc && <ReadOnlyField label={t("forms:documents.deleteAt")}><DateText value={document.deleteAtUtc} kind="dateTime" /></ReadOnlyField>}
      {document.formName && <ReadOnlyField label={t("forms:documents.form")}>{document.formName}</ReadOnlyField>}
      {document.company && <ReadOnlyField label={t("forms:documents.company")}>{document.company.name}</ReadOnlyField>}
    </div>
    {document.summary && <ReadOnlyField label={t("forms:documents.summary")} long>{document.summary}</ReadOnlyField>}
    {why && <p className="text-sm text-[var(--t2)]">{why}</p>}
    {document.record && <Button asChild variant="outline"><Link to={formRecordQuickViewPath(document.record.definitionId, document.record.id)}>
      {t("forms:documents.openRecord", { number: document.record.displayNumber })}
    </Link></Button>}
    {requestError && <FormError message={apiErrorMessage(requestError, t)} />}
    {conflict && <Button type="button" variant="outline" onClick={() => {
      setEdits({}); setEditedVersion(undefined); setInvalid(new Set()); edit.reset(); pass.reset(); void reload();
    }}>{t("forms:documents.reload")}</Button>}
    <DocumentPreview scope={scope} document={document} reload={reload} />
    {detail.isReading && <p role="status">{t("forms:documents.reading")}</p>}
    {allowReading && canChange && detail.candidateForms.length > 0 && <div className="grid gap-2">
      <Picker label={t("forms:documents.form")} placeholder={t("forms:documents.pickForm")}
        value={chosen ?? definitionId ?? null} options={detail.candidateForms.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={setChosen} disabled={busy || dirty || conflict} />
      {chosen && chosen !== definitionId && <Button type="button" variant="outline" disabled={busy || conflict || dirty}
        onClick={() => void applyEdit({ type: "read", formId: chosen, version: document.version })}>
        {t("forms:documents.reread")}
      </Button>}
    </div>}
    <div className="grid gap-3">
      {detail.fields.map((field) => {
        const question = fields.get(field.fieldId);
        const value = reviewedDocumentValue(field) ?? null;
        const state = t(`forms:documents.fieldStates.${field.state}`);
        const editable = canChange && question && question.type !== "Calculation" && question.type !== "Rows"
          && question.type !== "Document" && question.type !== "Photo" && question.type !== "Location";
        return <div key={field.fieldId} className="grid gap-1">
          {editable ? <EntryField question={question} formId={definitionId ?? undefined} versionId={entry?.versionId}
            value={Object.hasOwn(edits, field.fieldId) ? edits[field.fieldId] : entryValueFromRecord(value, question, undefined, format.formatDecimalText)}
            disabled={busy || conflict} onChange={(next) => {
              setEditedVersion((version) => version ?? document.version);
              setEdits((before) => ({ ...before, [field.fieldId]: next }));
            }} onValidityChange={(valid) => setInvalid((before) => {
              if (before.has(field.fieldId) === !valid) return before;
              const next = new Set(before);
              if (valid) next.delete(field.fieldId); else next.add(field.fieldId);
              return next;
            })} /> : <ReadOnlyField label={field.label}>
            {formatRecordValue(value, { type: question?.type ?? "ShortText", decimals: question?.decimals }, format, t)}
          </ReadOnlyField>}
          {field.state !== "Read" && <p className="text-sm text-[var(--t2)]">{state}</p>}
        </div>;
      })}
    </div>
    {allowBuilding && canChange && document.state === "Unclassified" && !dirty && !conflict && <Button variant="outline" asChild>
      <Link to={formDocumentBuildPath(document.id)} state={{ buildRequested: true }}>{t("forms:documents.build.title")}</Link>
    </Button>}
    {canChange && dirty && <Button type="button" variant="outline" disabled={busy || conflict || invalid.size > 0} onClick={save}>
      {t("common:actions.save")}
    </Button>}
    {!phoneBack && actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
    <ConfirmDialog open={confirm !== null}
      titleAside={proposedDecision ? <AssistantProposalMark /> : undefined}
      title={confirm === "duplicate" ? t("forms:documents.duplicateTitle") : confirm === "discard"
        ? t("forms:documents.discardTitle", { file: document.fileName }) : confirm === "reopen"
          ? t("forms:documents.reopenTitle", { file: document.fileName }) : t("forms:documents.passTitle")}
      description={confirm === "duplicate" ? repeatedDescription : confirm === "pass" ? t("forms:documents.passDescription") : undefined}
      confirmLabel={confirm === "duplicate" ? t("forms:documents.passAnyway") : confirm === "discard"
        ? t("forms:documents.discard") : confirm === "reopen" ? t("forms:documents.reopen") : t("forms:documents.pass")}
      confirmDisabled={decisionChanged}
      banner={decisionChanged ? <FormError message={t("forms:documents.decisionChanged")} /> : undefined}
      destructive={confirm === "discard"} pending={busy} onOpenChange={(open) => { if (!open) closeConfirmation(); }}
      onConfirm={() => {
        if (decisionChanged) return;
        if (confirm === "discard" || confirm === "reopen") void applyEdit({ type: confirm, version: decisionVersion });
        if (confirm === "pass" || confirm === "duplicate") void applyPass(confirm === "duplicate");
      }} />
    <ConfirmDialog open={unsaved.isBlocked} title={t("forms:correction.discardTitle")}
      confirmLabel={t("forms:correction.discard")} cancelLabel={t("forms:correction.continue")} destructive
      onOpenChange={(open) => { if (!open) unsaved.stay(); }} onConfirm={unsaved.leave} />
  </div>;
  return phoneBack ? <Page title={document.fileName} status={<DocumentStatus document={document} />} backTo={phoneBack}
    actions={actions}>{review}</Page> : review;
}
