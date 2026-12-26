import { useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalConfirmation } from "@/shared/assistant-actions";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { RowActions } from "@/shared/ui/RowActions";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { Textarea } from "@/shared/ui/textarea";
import type { FormRecordScope } from "../../api/records";
import type { FormRecordDetailResponse, FormRecordVoidRequest } from "../../api/types";
import { voidFormRecord } from "../../api/workflow";
import { refreshRecordWorkflow } from "../../hooks/useRecordWorkflow";
import { proposedVoidFields, recordVoidAction } from "../../lib/recordVoidProposal";

interface Props {
  formId: string;
  detail: Pick<FormRecordDetailResponse, "id" | "displayNumber" | "version"> & { version: number };
  scope: FormRecordScope;
  returnFocusTo?: HTMLElement | null;
  initialReason?: string;
  recordChanged?: boolean;
  titleAside?: ReactNode;
  formName?: string;
  onClose: () => void;
  onVoided: () => void;
}

export function VoidDialog({ formId, detail, scope, returnFocusTo, initialReason = "", recordChanged = false, titleAside, formName, onClose, onVoided }: Props) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const client = useQueryClient();
  const form = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState(initialReason);
  const [attempted, setAttempted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const mutation = useIdempotentMutation((request: FormRecordVoidRequest, key) => voidFormRecord(formId, detail.id, request, key, scope), {
    sameOperation: (a, b) => a.reason === b.reason && a.version === b.version,
    meta: { handlesError: true }, gcTime: 0,
  });
  const wait = useRetryAfterOf(mutation.error);
  const pending = mutation.isPending || refreshing;
  const fieldError = attempted && !reason.trim() ? t("forms:workflow.reasonRequired") : mutation.error?.errors?.reason?.[0];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || wait.isRunning || recordChanged) return;
    setAttempted(true);
    if (!reason.trim()) { input.current?.focus(); return; }
    try {
      await mutation.mutateAsync({ version: detail.version, reason: reason.trim() });
      setRefreshing(true);
      toastSuccess(t("forms:correction.voided", { number: detail.displayNumber }));
      const refresh = refreshRecordWorkflow(client, formId);
      onVoided();
      await refresh;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code !== "Request.InProgress") {
        setRefreshing(true);
        await refreshRecordWorkflow(client, formId);
        onClose();
        toastError(apiErrorMessage(error, t));
      }
    } finally { setRefreshing(false); }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
    <DialogContent showCloseButton={false} onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}
      onCloseAutoFocus={(event) => { if (returnFocusTo?.isConnected) { event.preventDefault(); returnFocusTo.focus(); } }}>
      <DialogHeader><DialogTitle>{t("forms:correction.voidTitle", { number: detail.displayNumber })}</DialogTitle>{titleAside}</DialogHeader>
      <DialogBody>
        <DialogDescription>{formName ? <span className="mb-1 block font-semibold text-[var(--t1)]">{formName}</span> : null}
          {t("forms:correction.voidDescription")}</DialogDescription>
        <form id={form} className="space-y-3 pt-3" noValidate onSubmit={(event) => void submit(event)}>
          <FormField label={t("forms:workflow.reason")} required error={recordChanged ? undefined : fieldError}>
            <Textarea ref={input} maxLength={validationConstraints.FormRecordVoidHttpRequest.reason.maxLength} value={reason}
              readOnly={recordChanged} disabled={pending} onChange={(event) => { setReason(event.target.value); if (mutation.error) mutation.reset(); }} />
          </FormField>
          {recordChanged ? <FormError message={<><span>{t("forms:correction.voidResponseChanged")}</span>{" "}<span>{t("forms:workflow.copyReasonHint")}</span></>} />
            : mutation.error && !fieldError && !refreshing ? <FormError message={apiErrorMessage(mutation.error, t)} /> : null}
        </form>
      </DialogBody>
      <DialogFooter>
        {recordChanged ? <Button ref={cancel} type="button" variant="outline" onClick={onClose}>{t("common:actions.close")}</Button> : <>
          <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={onClose}>{t("common:actions.cancel")}</Button>
          <Button form={form} type="submit" variant="destructive" pending={pending} disabled={wait.isRunning} pendingLabel={t("forms:correction.voidPending")}>
            {wait.label ?? t("forms:correction.voidConfirm")}
          </Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

export function RecordVoidMenu({ detail, formId, scope, onVoided }: {
  detail: FormRecordDetailResponse | undefined;
  formId: string;
  scope: FormRecordScope;
  onVoided: () => void;
}) {
  const { t } = useTranslation("forms");
  const [opened, setOpened] = useState<{ recordId: string; displayNumber: string; version: number; trigger: HTMLElement | null } | null>(null);
  const canOpen = Boolean(detail?.canVoid && detail.version != null && detail.state !== "Voided" && !detail.supersededBy);
  const openForCurrent = opened !== null && (!detail || opened.recordId === detail.id);
  if (!canOpen && !openForCurrent) return null;
  const close = () => setOpened(null);
  return <>
    {canOpen && detail ? <RowActions label={t("forms:correction.more")} title={detail.displayNumber} actions={[{
      label: t("forms:correction.void"), accessibleName: t("forms:correction.void"), icon: Ban, destructive: true,
      onSelect: (trigger) => setOpened({ recordId: detail.id, displayNumber: detail.displayNumber, version: detail.version!, trigger }),
    }]} /> : null}
    {openForCurrent && opened ? <VoidDialog detail={{ id: opened.recordId, displayNumber: opened.displayNumber, version: opened.version }}
      formId={formId} scope={scope} recordChanged={!canOpen}
      onClose={close} returnFocusTo={opened.trigger} onVoided={() => { close(); onVoided(); }} /> : null}
  </>;
}

/** La ficha abre su confirmación normal solo cuando la propuesta sigue apuntando a esta versión. */
export function RecordVoidProposal({ formId, detail }: { formId: string; detail: FormRecordDetailResponse | undefined }) {
  const proposal = useAssistantProposal(recordVoidAction, proposedVoidFields);
  const { open, close } = useAssistantProposalConfirmation(proposal.status === "ready" ? proposal : undefined);
  const target = open?.proposal.target;
  if (!open || !target || !detail?.canVoid || detail.state === "Voided" || detail.supersededBy || open.formValues.formId !== formId
    || detail.id !== target.id || detail.version !== target.version) return null;
  const dismiss = () => close(open.proposalId);
  return <VoidDialog formId={formId} detail={{ ...detail, version: target.version }} scope="all" initialReason={open.formValues.reason}
    titleAside={<AssistantProposalMark />} formName={detail.formName} onClose={dismiss} onVoided={() => { void open.markApplied(); dismiss(); }} />;
}
