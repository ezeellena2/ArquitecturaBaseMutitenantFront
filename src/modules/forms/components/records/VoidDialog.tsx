import { useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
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
import { FormRecordScopeContext } from "../../hooks/formRecordScope";
import { useClosedByScreen } from "../../hooks/useClosedByScreen";
import { lostFormRecordRead } from "../../hooks/useFormRecordsForbidden";
import { refreshRecordWorkflow, unansweredSend } from "../../hooks/useRecordWorkflow";
import { proposedVoidFields, recordVoidAction } from "../../lib/recordVoidProposal";

/** Por qué la respuesta que se abrió ya no se puede anular: otra persona la cambió o le sacaron el permiso a esta. */
type VoidUnavailable = "changed" | "permission";

interface Props {
  formId: string;
  detail: Pick<FormRecordDetailResponse, "id" | "displayNumber" | "version"> & { version: number };
  scope: FormRecordScope;
  returnFocusTo?: HTMLElement | null;
  initialReason?: string;
  /** Se supo al releer, con el diálogo abierto. */
  unavailable?: VoidUnavailable | null;
  titleAside?: ReactNode;
  formName?: string;
  /** `changed`: cerró el aviso de que otra persona la cambió. */
  onClose: (changed: boolean) => void;
  onVoided: () => void;
}

/** Pide el motivo y anula. Lo escrito no se pierde si la anulación ya no puede salir: queda para copiarlo, con el porqué. */
export function VoidDialog({ formId, detail, scope, returnFocusTo, initialReason = "", unavailable = null, titleAside, formName, onClose, onVoided }: Props) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const client = useQueryClient();
  const readScope = useContext(FormRecordScopeContext);
  const form = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState(initialReason);
  const [attempted, setAttempted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [conflict, setConflict] = useState(false);
  const mutation = useIdempotentMutation((request: FormRecordVoidRequest, key) => voidFormRecord(formId, detail.id, request, key, scope), {
    sameOperation: (a, b) => a.reason === b.reason && a.version === b.version,
    meta: { handlesError: true }, gcTime: 0,
  });
  const wait = useRetryAfterOf(mutation.error);
  const pending = mutation.isPending || refreshing;
  const fieldError = attempted && !reason.trim() ? t("forms:workflow.reasonRequired") : mutation.error?.errors?.reason?.[0];
  // Con la anulación en viaje o sin su respuesta, lo que se releyó puede ser esta misma: lo dice la respuesta, o repetirla.
  const unanswered = unansweredSend(mutation.error);
  const blocked = conflict ? "changed" : pending || unanswered ? null : unavailable;

  // Sin el permiso de ver, la pantalla se va con el diálogo abierto.
  const closing = useClosedByScreen(() => {
    if (reason.trim() && !pending && !blocked && lostFormRecordRead(client, formId, readScope)) toastError(t("forms:correction.voidPermissionLost"));
  });
  function close() {
    closing();
    onClose(blocked === "changed");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || wait.isRunning || blocked) return;
    setAttempted(true);
    if (!reason.trim()) { input.current?.focus(); return; }
    try {
      await mutation.mutateAsync({ version: detail.version, reason: reason.trim() });
      setRefreshing(true);
      toastSuccess(t("forms:correction.voided", { number: detail.displayNumber }));
      const refresh = refreshRecordWorkflow(client, formId);
      closing();
      onVoided();
      await refresh;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.code !== "Request.InProgress") {
        setRefreshing(true);
        setConflict(true);
        await refreshRecordWorkflow(client, formId);
      }
    } finally { setRefreshing(false); }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) close(); }}>
    <DialogContent showCloseButton={false} onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}
      onCloseAutoFocus={(event) => { if (returnFocusTo?.isConnected) { event.preventDefault(); returnFocusTo.focus(); } }}>
      <DialogHeader><DialogTitle>{t("forms:correction.voidTitle", { number: detail.displayNumber })}</DialogTitle>{titleAside}</DialogHeader>
      <DialogBody>
        <DialogDescription>{formName ? <span className="mb-1 block font-semibold text-[var(--t1)]">{formName}</span> : null}
          {t("forms:correction.voidDescription")}</DialogDescription>
        <form id={form} className="space-y-3 pt-3" noValidate onSubmit={(event) => void submit(event)}>
          <FormField label={t("forms:workflow.reason")} required error={blocked ? undefined : fieldError}>
            <Textarea ref={input} maxLength={validationConstraints.FormRecordVoidHttpRequest.reason.maxLength} value={reason}
              readOnly={blocked !== null} disabled={pending} onChange={(event) => { setReason(event.target.value); if (mutation.error && !unanswered) mutation.reset(); }} />
          </FormField>
          {blocked ? <FormError message={<><span>{t(blocked === "changed" ? "forms:correction.voidResponseChanged" : "forms:correction.voidPermissionLost")}</span>{" "}
            <span>{t(blocked === "changed" ? "forms:workflow.copyReasonHint" : "forms:workflow.copyReason")}</span></>} />
            : mutation.error && !fieldError && !refreshing ? <FormError message={apiErrorMessage(mutation.error, t)} /> : null}
        </form>
      </DialogBody>
      <DialogFooter>
        {blocked ? <Button ref={cancel} type="button" variant="outline" onClick={close}>{t("common:actions.close")}</Button> : <>
          <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={close}>{t("common:actions.cancel")}</Button>
          <Button form={form} type="submit" variant="destructive" pending={pending} disabled={wait.isRunning} pendingLabel={t("forms:correction.voidPending")}>
            {wait.label ?? t("forms:correction.voidConfirm")}
          </Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

/** Si la que se abrió todavía se puede anular; si no, por qué. Con la misma versión, no la cambió nadie: es el permiso. */
function unavailableVoid(detail: FormRecordDetailResponse | undefined, version: number): VoidUnavailable | null {
  if (!detail || detail.state === "Voided" || detail.supersededBy) return "changed";
  return detail.canVoid ? null : detail.version === version ? "permission" : "changed";
}

export function RecordVoidMenu({ detail, formId, scope, onVoided, onChanged, onHold }: {
  detail: FormRecordDetailResponse | undefined;
  formId: string;
  scope: FormRecordScope;
  onVoided: () => void;
  /** Cerró el aviso de que otra persona la cambió: la pantalla muestra la versión actual. */
  onChanged: () => void;
  /** Con el diálogo abierto, quien muestra la respuesta no la retira: se llevaría el motivo. */
  onHold?: (open: boolean) => void;
}) {
  const { t } = useTranslation("forms");
  const [opened, setOpened] = useState<{ recordId: string; displayNumber: string; version: number; trigger: HTMLElement | null } | null>(null);
  const isOpen = opened !== null;
  useEffect(() => {
    onHold?.(isOpen);
    return () => onHold?.(false);
  }, [isOpen, onHold]);
  const canOpen = Boolean(detail?.canVoid && detail.version != null && detail.state !== "Voided" && !detail.supersededBy);
  const openForCurrent = isOpen && (!detail || opened.recordId === detail.id);
  if (!canOpen && !openForCurrent) return null;
  const close = () => setOpened(null);
  return <>
    {canOpen && detail ? <RowActions label={t("forms:correction.more")} title={detail.displayNumber} actions={[{
      label: t("forms:correction.void"), accessibleName: t("forms:correction.void"), icon: Ban, destructive: true,
      onSelect: (trigger) => setOpened({ recordId: detail.id, displayNumber: detail.displayNumber, version: detail.version!, trigger }),
    }]} /> : null}
    {openForCurrent ? <VoidDialog detail={{ id: opened.recordId, displayNumber: opened.displayNumber, version: opened.version }}
      formId={formId} scope={scope} unavailable={unavailableVoid(detail, opened.version)}
      onClose={(changed) => { close(); if (changed) onChanged(); }} returnFocusTo={opened.trigger} onVoided={() => { close(); onVoided(); }} /> : null}
  </>;
}

/**
 * La ficha abre su confirmación normal solo cuando la propuesta sigue apuntando a esta versión. Una vez abierta no se cierra
 * sola: el motivo propuesto se pudo haber editado.
 */
export function RecordVoidProposal({ formId, detail, onChanged }: {
  formId: string;
  detail: FormRecordDetailResponse | undefined;
  onChanged: () => void;
}) {
  const proposal = useAssistantProposal(recordVoidAction, proposedVoidFields);
  const { open, close } = useAssistantProposalConfirmation(proposal.status === "ready" ? proposal : undefined);
  const [shown, setShown] = useState<typeof open>(undefined);
  const proposed = open?.proposal.target;
  if (open && proposed && shown?.proposalId !== open.proposalId && open.formValues.formId === formId
    && detail?.id === proposed.id && detail.version === proposed.version && unavailableVoid(detail, proposed.version) === null) setShown(open);
  const target = shown?.proposal.target;
  if (!shown || !target || detail?.id !== target.id) return null;
  const dismiss = () => {
    setShown(undefined);
    close(shown.proposalId);
  };
  return <VoidDialog formId={formId} detail={{ ...detail, version: target.version }} scope="all" initialReason={shown.formValues.reason}
    unavailable={unavailableVoid(detail, target.version)} titleAside={<AssistantProposalMark />} formName={detail.formName}
    onClose={(changed) => { dismiss(); if (changed) onChanged(); }} onVoided={() => { void shown.markApplied(); dismiss(); }} />;
}
