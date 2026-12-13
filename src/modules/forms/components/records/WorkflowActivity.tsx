import { isCancelledError, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileDown, History, MessageSquare, RotateCw } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { InfoTip } from "@/shared/ui/InfoTip";
import type { RowAction } from "@/shared/ui/RowActions";
import { Skeleton } from "@/shared/ui/skeleton";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { StatusDot, type StatusTone } from "@/shared/ui/StatusDot";
import type { FormRecordWorkflow, FormWorkflowDeliveryEvent } from "../../api/types";
import {
  fetchFormRecordHistory, fetchFormRecordPdf, formRecordHistoryPage, formRecordHistoryQueryKey, formRecordWorkflowQueryKey, retryFormExecution,
} from "../../api/workflow";
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import { SourceDocumentLink } from "../../documents/components/SourceDocumentLink";
import { refreshRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { mergeRecordDeliveryHistory } from "../../lib/recordDeliveryHistory";
import type { RecordActivityDetail } from "../../lib/recordForm";
import { canManageFormRules, formRecordFullPath } from "../../registration";
import { PdfPage } from "../pdf/PdfPage";

type WorkflowEvent = FormRecordWorkflow["activity"][number];
type Recipient = WorkflowEvent["recipients"][number];
export type ActivityMoment = WorkflowEvent["moment"];

export interface ActivityRow {
  readonly key: string;
  readonly moment: ActivityMoment;
  readonly what: string;
  readonly atUtc?: string;
  readonly who?: ReactNode;
  readonly channel?: string;
  readonly detail?: ReactNode;
  readonly status: ReactNode;
  readonly actions?: readonly RowAction[];
  readonly pending?: boolean;
}

interface RetryTarget { readonly executionId: string; readonly recipientId?: string; readonly version: number; }
type Copy = { readonly documentId?: string; readonly recordId: string; readonly opener: HTMLElement | null };

const states = {
  NotApplicable: "neutral", Pending: "pending", InProgress: "pending", Done: "success", Failed: "danger", Uncertain: "warning",
  Sent: "success", Delivered: "success", Read: "success", Unconfirmed: "warning",
} satisfies Record<NonNullable<WorkflowEvent["state"]> | Recipient["state"], StatusTone>;

export function useWorkflowActivity(formId: string | undefined, detail: RecordActivityDetail, workflow?: FormRecordWorkflow,
  deliveryEvents: readonly FormWorkflowDeliveryEvent[] = []) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { data: currentUser } = useCurrentUser();
  const navigate = useNavigate();
  const client = useQueryClient();
  const scope = useContext(FormRecordScopeContext);
  const id = formId ?? "";
  const recordId = detail.id ?? "";
  const mayRetry = currentUser && canManageFormRules(currentUser) && Boolean(id && recordId);
  const permissions = currentUser?.effectivePermissions.organization ?? [];
  const [copy, setCopy] = useState<Copy | null>(null);
  const [confirmation, setConfirmation] = useState<{ target: RetryTarget; opener: HTMLElement | null } | null>(null);
  const [activeRetry, setActiveRetry] = useState<RetryTarget | null>(null);
  const send = useIdempotentMutation((target: RetryTarget, key) => retryFormExecution(id, recordId, target.executionId, target.version, key, target.recipientId), {
    sameOperation: (first, second) => first.executionId === second.executionId && first.recipientId === second.recipientId && first.version === second.version,
    meta: { handlesError: true }, gcTime: 0,
  });
  const pdfOptions = (targetId: string, documentId?: string) => ({
    queryKey: [...formRecordWorkflowQueryKey(id, targetId), "pdf", scope, documentId],
    queryFn: async ({ signal }: { signal: AbortSignal }) => (await fetchFormRecordPdf(id, targetId, signal, scope, documentId)).blob(),
    staleTime: 0, gcTime: 0, meta: { silent: true },
  });
  const pdf = useQuery({ ...pdfOptions(copy?.recordId ?? "", copy?.documentId), enabled: Boolean(copy && id) });
  const needsLegacyHistory = detail.previousRevisionId === undefined && detail.correctionReason === undefined;
  const history = useQuery({
    queryKey: formRecordHistoryQueryKey(id, recordId, scope),
    queryFn: ({ signal }) => fetchFormRecordHistory(id, recordId, formRecordHistoryPage, signal, scope),
    enabled: Boolean(needsLegacyHistory && id && recordId && (detail.correctedBy || workflow?.activity.some(({ kind }) => kind === "Correction"))),
    meta: { silent: true },
  });
  const revisions = needsLegacyHistory && !history.error ? history.data?.items : undefined;
  const revisionIndex = revisions?.findIndex(({ id }) => id === recordId) ?? -1;
  const previousId = detail.previousRevisionId ?? (revisionIndex >= 0 ? revisions?.[revisionIndex + 1]?.id : undefined);
  const revisionReason = detail.correctionReason ?? (revisionIndex >= 0 ? revisions?.[revisionIndex]?.reason : undefined);
  const previousLabel = t("forms:correction.seePrevious");
  const showPrevious: RowAction[] = previousId ? [{
    label: previousLabel, accessibleName: previousLabel, icon: History,
    onSelect: () => void navigate(formRecordFullPath(id, previousId)),
  }] : [];

  async function retry(target: RetryTarget) {
    if (activeRetry) return;
    setActiveRetry(target);
    try {
      await send.mutateAsync(target);
      await refreshRecordWorkflow(client, id);
      toastSuccess(t("forms:workflow.retried"));
      setConfirmation(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code !== "Request.InProgress") {
        await refreshRecordWorkflow(client, id);
        toastError(t("forms:workflow.retryChanged"));
        setConfirmation(null);
      } else toastError(apiErrorMessage(error, t));
    } finally { setActiveRetry(null); }
  }

  async function download(targetId: string, documentId?: string) {
    try { saveBlobAs(await client.fetchQuery(pdfOptions(targetId, documentId)), `${detail.displayNumber ?? id}.pdf`); }
    catch (error) { if (!isCancelledError(error)) toastError(apiErrorMessage(error, t)); }
  }

  function pdfActions(documentId?: string, targetId = recordId): RowAction[] {
    return id && targetId ? [{ label: t("forms:workflow.viewPdf"), accessibleName: t("forms:workflow.viewPdf"), icon: Eye,
      onSelect: (opener) => setCopy({ documentId, recordId: targetId, opener }) },
    { label: t("forms:workflow.downloadPdf"), accessibleName: t("forms:workflow.downloadPdf"), icon: FileDown,
      onSelect: () => { void download(targetId, documentId); } }] : [];
  }

  function retryAction(target: RetryTarget, confirm: boolean): RowAction {
    const label = t("forms:workflow.retry");
    return { label, accessibleName: label, icon: RotateCw, onSelect: (opener) => {
      if (confirm) setConfirmation({ target, opener });
      else void retry(target);
    } };
  }

  function status(state: keyof typeof states = "Done", help?: string) {
    const label = t(`forms:workflow.states.${state}`);
    return <span className="inline-flex items-center gap-1"><StatusDot tone={states[state]} label={label} />
      {help ? <InfoTip text={help} title={label} /> : null}</span>;
  }

  function notice(event: WorkflowEvent, recipient: Recipient): ActivityRow {
    const unknownEmail = recipient.channel === "Email" && recipient.state === "Unconfirmed";
    const canRetry = recipient.canRetry && recipient.state !== "NotApplicable";
    const actions: RowAction[] = mayRetry && canRetry
      ? [retryAction({ executionId: recipient.executionId, recipientId: recipient.id, version: recipient.version }, unknownEmail)] : [];
    const inbox = recipient.kind === "Contact" ? "customers" : "internal";
    if (recipient.channel === "WhatsApp" && recipient.state === "Unconfirmed" && permissions.includes(`whatsapp.${inbox}`)) {
      const label = t("forms:workflow.reviewChat");
      actions.push({ label, accessibleName: label, icon: MessageSquare, onSelect: () => void navigate(`/org/whatsapp/chats?inbox=${inbox}`) });
    }
    const leftRole = recipient.state === "NotApplicable" && recipient.failureCode === "NoLongerInRole";
    const help = leftRole ? event.roleName ? t("forms:workflow.leftRole", { name: event.roleName }) : t("forms:workflow.leftRoleUnnamed")
      : recipient.channel === "WhatsApp" && recipient.state === "Failed" && canRetry ? t("forms:workflow.retryHelp") : undefined;
    return {
      key: `recipient:${recipient.id}`, moment: event.moment, atUtc: event.atUtc, what: t("forms:workflow.recipient"),
      who: recipient.name ?? recipient.address, channel: t(`forms:workflow.channels.${recipient.channel}`), detail: event.roleName,
      status: status(recipient.state, help),
      actions, pending: activeRetry?.recipientId === recipient.id,
    };
  }

  function what(event: WorkflowEvent) {
    if (event.kind === "Correction") return t("forms:workflow.corrected");
    if (event.kind === "Void") return t("forms:recordStates.Voided");
    if (event.actionKind) return t(`forms:rules.actionKinds.${event.actionKind}`);
    return event.moment === "Rejected" || workflow?.approval?.state === "Rejected" ? t("forms:recordStates.Rejected") : t("forms:recordStates.Approved");
  }

  const rows: ActivityRow[] = [];
  const archivedPdf = previousId && detail.previousHasPdf ? pdfActions(undefined, previousId) : [];
  const correctionActions = [...showPrevious, ...archivedPdf];
  if (detail.previousApproval) rows.push({ key: "previous-approval", moment: "Corrected",
    atUtc: detail.previousApproval.atUtc, who: detail.previousApproval.name,
    what: t("forms:recordStates.Approved"), status: status(), actions: archivedPdf });
  const recipients = new Map<string, Recipient>();
  for (const [index, event] of (workflow?.activity ?? []).entries()) {
    const key = event.executionId ?? `${event.kind}:${index}`;
    if (event.kind === "DocumentPass") {
      const document = detail.sourceDocument;
      rows.push({
        key, moment: event.moment, atUtc: event.atUtc, who: event.actor,
        what: t("forms:recordDetail.activity.passedFromDocument"),
        channel: t("forms:records.channels.App"), status: status(),
        detail: document && document.id === event.documentId ? <SourceDocumentLink {...document} /> : undefined,
      });
      continue;
    }
    const actions = event.documentId ? pdfActions(event.documentId) : [];
    if (event.kind === "Correction") actions.push(...correctionActions);
    if (mayRetry && event.canRetry && event.executionId && event.version != null) {
      actions.push(retryAction({ executionId: event.executionId, version: event.version }, false));
    }
    const reason = event.reason ?? (event.kind === "Correction" ? revisionReason : undefined) ?? (event.kind === "Decision" && (event.moment === "Rejected" || workflow?.approval?.state === "Rejected")
      ? t("forms:workflow.noReason") : event.roleName);
    rows.push({ key, moment: event.moment, atUtc: event.atUtc, what: what(event), who: event.actor, detail: reason,
      status: status(event.state ?? undefined), actions, pending: activeRetry?.executionId === event.executionId && !activeRetry?.recipientId });
    for (const recipient of event.recipients) {
      recipients.set(recipient.id, recipient);
      rows.push(notice(event, recipient));
    }
  }
  for (const event of mergeRecordDeliveryHistory(workflow?.activity ?? [], deliveryEvents)) {
    const target = event.recipientId ? recipients.get(event.recipientId) : undefined;
    rows.push({ key: `delivery:${event.id}`, moment: event.moment, atUtc: event.atUtc, who: event.by,
      what: t(event.kind === "Review" ? "forms:workflow.reviewedAt" : "forms:workflow.retryAt", { name: event.by, at: format.formatDateTime(event.atUtc) }),
      channel: target ? t(`forms:workflow.channels.${target.channel}`) : undefined, detail: target?.name ?? target?.address, status: status() });
  }
  if (scope === "own" && detail.state === "Rejected") rows.push({ key: "own-rejection", moment: "Approval", what: t("forms:recordStates.Rejected"),
    atUtc: detail.rejection?.atUtc, detail: detail.rejection?.reason ?? t("forms:workflow.noReason"), status: status() });
  if (scope === "own" && detail.state === "Approved") rows.push({ key: "own-approval", moment: "Approval", what: t("forms:recordStates.Approved"), status: status() });
  if ((detail.correctedBy || revisionReason || previousId) && !workflow?.activity.some(({ kind }) => kind === "Correction")) rows.push({ key: "corrected", moment: "Corrected",
    what: t("forms:workflow.corrected"), atUtc: detail.correctedBy?.atUtc, who: detail.correctedBy?.name, detail: revisionReason, actions: correctionActions, status: status() });
  if (detail.previousApproval && detail.state === "PendingApproval") rows.push({ key: "approval-again", moment: "Corrected",
    what: t("forms:workflow.approvalAgain"), atUtc: workflow?.approval?.requestedAtUtc,
    detail: t("forms:workflow.newPdfOnApproval"), status: status("Pending") });
  if (detail.voided && !workflow?.activity.some(({ kind }) => kind === "Void")) rows.push({ key: "voided", moment: "Voided",
    what: t("forms:recordStates.Voided"), atUtc: detail.voided.atUtc, who: detail.voided.name, detail: detail.voided.reason, status: status() });
  if ((workflow?.pdf || detail.hasPdf) && !workflow?.activity.some(({ documentId }) => documentId)) rows.push({ key: "pdf", moment: "Received",
    what: t("forms:rules.actionKinds.BuildPdf"), atUtc: workflow?.pdf?.createdAtUtc, status: status(), actions: pdfActions() });

  return { rows, dialogs: <>
    <ConfirmDialog open={confirmation !== null} onOpenChange={(open) => { if (!open) setConfirmation(null); }}
      title={t("forms:workflow.retryEmailTitle")} description={t("forms:workflow.retryEmailConfirm")} confirmLabel={t("forms:workflow.retry")}
      pending={activeRetry !== null} pendingLabel={t("forms:workflow.retrying")} returnFocusTo={confirmation?.opener}
      onConfirm={() => { if (confirmation) void retry(confirmation.target); }} />
    {copy ? <Dialog open onOpenChange={(open) => { if (!open) setCopy(null); }}>
      <DialogContent aria-describedby={undefined} className="max-w-3xl"
        onCloseAutoFocus={(event) => { event.preventDefault(); copy.opener?.focus(); }}>
        <DialogHeader><DialogTitle>{t("forms:workflow.pdfTitle", { number: detail.displayNumber })}</DialogTitle></DialogHeader>
        <DialogBody className="space-y-3">
          {pdf.data && !pdf.error ? <PdfPage blob={pdf.data} name={detail.displayNumber ?? id} /> : pdf.error ? <>
            <FormError message={apiErrorMessage(pdf.error, t)} />
            {!isNotFoundError(pdf.error) ? <Button type="button" variant="outline" onClick={() => void pdf.refetch()}>{t("common:actions.retry")}</Button> : null}
          </> : <Skeleton className="h-64" />}
        </DialogBody>
      </DialogContent>
    </Dialog> : null}
  </> };
}
