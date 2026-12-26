import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isOrganizationUnavailableError, isPermissionLossError } from "@/shared/api/errorMessage";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { DateText } from "@/shared/ui/format/DateText";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { StatusDot } from "@/shared/ui/StatusDot";
import { Textarea } from "@/shared/ui/textarea";
import type { FormApprovalDecisionRequest, FormApprovalDetail, FormRecordWorkflow } from "../../api/types";
import { decideFormApproval } from "../../api/workflow";
import { lostFormRecordRead } from "../../hooks/useFormRecordsForbidden";
import { refreshRecordWorkflow, unansweredSend } from "../../hooks/useRecordWorkflow";
import { canDecideFormApprovals } from "../../registration";

type Decision = NonNullable<FormApprovalDecisionRequest["decision"]>;
type Approval = NonNullable<FormRecordWorkflow["approval"]>;

export function WorkflowStatus({ approval }: { readonly approval?: Approval | null }) {
  const { t } = useTranslation("forms");
  if (!approval) return null;
  const label = approval.state === "Open" ? t("recordStates.PendingApproval")
    : approval.state === "Closed" ? t("workflow.closed") : t(`recordStates.${approval.state}`);
  const tone = approval.state === "Approved" ? "success" : approval.state === "Rejected" ? "danger" : "warning";
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--t2)]">
    <StatusDot tone={tone} label={label} />
    <span>{approval.roleName}</span>
    {approval.decidedBy ? <span>{approval.decidedBy.name}{" · "}<DateText value={approval.decidedBy.atUtc} kind="dateTime" /></span> : null}
  </div>;
}

/** En el teléfono, los dos a lo ancho y de 50, como los de un pie fijo (M-V4D-Aprobacion). */
const decisionClass = "max-md:h-12.5 max-md:flex-1 max-md:rounded-[0.75rem] max-md:text-[1rem]";

/** La tarea autoriza decidir y da la versión que se confirma. Un conflicto obliga a abrir la decisión de nuevo. */
export function Workflow({ formId, task, canRead, recordChanged = false, onDeciding, onDecided, onRecordChanged }: {
  readonly formId: string;
  readonly task: FormApprovalDetail;
  readonly canRead: boolean;
  /** Otra persona corrigió o anuló la respuesta mientras el diálogo estaba abierto: se conserva lo escrito y se avisa. */
  readonly recordChanged?: boolean;
  /** La tarea de la confirmación abierta, o `null` al cerrarla: mientras tanto, quien la muestra no la retira. */
  readonly onDeciding: (task: FormApprovalDetail | null) => void;
  readonly onDecided?: () => void;
  /** Cerró el aviso de que la respuesta cambió: la pantalla muestra la versión actual. */
  readonly onRecordChanged?: () => void;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const client = useQueryClient();
  const [attempt, setAttempt] = useState<{ decision: Decision; task: FormApprovalDetail } | null>(null);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resolved, setResolved] = useState<"late" | "changed" | null>(null);
  const form = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const mutation = useIdempotentMutation((request: FormApprovalDecisionRequest, key) => decideFormApproval(formId, task.recordId, request, key), {
    sameOperation: (first, second) => first.decision === second.decision && first.version === second.version && first.reason === second.reason,
    meta: { handlesError: true }, gcTime: 0,
  });
  const pending = mutation.isPending || mutation.isSuccess || refreshing;
  // Con la decisión en viaje o sin su respuesta no se sabe si se guardó: lo dice la respuesta, o repetirla.
  const changedByOther = recordChanged && !pending && !unansweredSend(mutation.error);
  const blockedByChange = changedByOther || resolved !== null;
  const reject = attempt?.decision === "Reject";
  const askReason = reject && attempt.task.reasonRequired;
  const reasonMissing = askReason && !reason.trim();
  const reasonRejected = mutation.error?.code === "Forms.Approval.ReasonRequired";
  const reasonError = checked && reasonMissing || reasonRejected;

  const deciding = attempt?.task ?? null;
  useEffect(() => {
    onDeciding(deciding);
    return () => onDeciding(null);
  }, [deciding, onDeciding]);

  // Si otra lectura ya trajo la pérdida del permiso (de aprobar o de ver respuestas), la pantalla cambia y se lleva el diálogo abierto.
  const closedByScreen = useEffectEvent(() => {
    if (!attempt || pending || blockedByChange) return;
    const me = client.getQueryData<MeResponse>(currentUserQueryKey);
    if (me && !canDecideFormApprovals(me)) {
      toastError(t("forms:workflow.permissionLost"));
    } else if (canRead && lostFormRecordRead(client, formId, "all")) {
      toastError(t("forms:workflow.viewPermissionLost"));
    }
  });
  useEffect(() => () => closedByScreen(), []);

  function begin(decision: Decision, trigger: HTMLButtonElement) {
    opener.current = trigger;
    mutation.reset();
    setReason("");
    setChecked(false);
    setResolved(null);
    setAttempt({ decision, task });
  }

  /** Después de un aviso, al cerrar se ve cómo quedó: la versión actual o, si otra persona ya la resolvió, la cola. */
  function close() {
    setAttempt(null);
    setResolved(null);
    if (!blockedByChange) return;
    // Después de un 409 ya se releyó todo.
    if (!resolved) void refreshRecordWorkflow(client, formId);
    if (recordChanged) onRecordChanged?.();
    else if (resolved === "late") onDecided?.();
  }

  async function decide(event: FormEvent) {
    event.preventDefault();
    if (!attempt || pending || blockedByChange) return;
    setChecked(true);
    if (reasonMissing) { reasonInput.current?.focus(); return; }
    try {
      const body = reason.trim();
      const result = await mutation.mutateAsync({ decision: attempt.decision, version: attempt.task.version, ...(reject && body ? { reason: body } : {}) });
      setRefreshing(true);
      await refreshRecordWorkflow(client, formId);
      toastSuccess(t(`forms:recordStates.${result.state}`));
      // En la cola, el diálogo se va con el panel de la tarea, que ya no está.
      if (onDecided) onDecided(); else setAttempt(null);
    } catch (error) {
      if (!(error instanceof ApiError)) return;
      if (error.status === 403) {
        setRefreshing(true);
        const permissionLost = isPermissionLossError(error);
        await Promise.all([
          refreshRecordWorkflow(client, formId),
          permissionLost && client.invalidateQueries({ queryKey: currentUserQueryKey }),
        ]);
        setAttempt(null);
        toastError(permissionLost && !isOrganizationUnavailableError(error) ? t("forms:workflow.permissionLost") : apiErrorMessage(error, t));
        return;
      }
      if (error.status !== 409 || error.code === "Request.InProgress") return;
      setRefreshing(true);
      if (reject) {
        // Al rechazar ya hay texto escrito: el diálogo queda abierto para poder copiar el motivo y cerrar.
        await refreshRecordWorkflow(client, formId);
        setResolved(error.code === "Forms.Approval.AlreadyDecided" ? "late" : "changed");
        return;
      }
      if (error.code === "Forms.Approval.AlreadyDecided") {
        // Ya no hay nada que decidir: la cola cierra la tarea antes de releerla.
        toastError(t("forms:workflow.decisionLate"));
        onDecided?.();
        await refreshRecordWorkflow(client, formId);
        setAttempt(null);
        return;
      }
      await refreshRecordWorkflow(client, formId);
      setAttempt(null);
      toastError(t("forms:workflow.decisionChanged"));
    } finally {
      setRefreshing(false);
    }
  }

  const number = attempt?.task.displayNumber;
  const person = canRead ? attempt?.task.respondent?.name : undefined;
  return <>
    <div className="flex flex-wrap justify-end gap-2 max-md:w-full max-md:px-0!">
      <Button type="button" variant="outline" className={decisionClass} disabled={pending} onClick={(event) => begin("Reject", event.currentTarget)}>{t("forms:workflow.reject")}</Button>
      <Button type="button" className={decisionClass} disabled={pending} onClick={(event) => begin("Approve", event.currentTarget)}>{t("forms:workflow.approve")}</Button>
    </div>
    {attempt ? <Dialog open onOpenChange={(open) => { if (!open && !pending) close(); }}>
      <DialogContent aria-describedby={undefined} showCloseButton={reject && !blockedByChange && !pending}
        onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}>
        <DialogHeader><DialogTitle>{t(reject ? "forms:workflow.rejectTitle" : "forms:workflow.approveTitle", { number })}</DialogTitle></DialogHeader>
        <DialogBody>
          <form id={form} className="space-y-3" noValidate onSubmit={(event) => void decide(event)}>
            <p className="text-sm text-[var(--t2)]">
              {person ? `${person} · ` : null}<DateText value={attempt.task.submittedAtUtc} kind="dateTime" />
            </p>
            {reject ? <FormField label={t("forms:workflow.reason")} required={askReason}
              error={reasonError && !blockedByChange ? t("forms:workflow.reasonRequired") : undefined}>
              <Textarea ref={reasonInput} value={reason} readOnly={blockedByChange} disabled={pending} maxLength={validationConstraints.FormApprovalDecisionHttpRequest.reason.maxLength}
                onChange={(event) => { setReason(event.target.value); if (reasonRejected) mutation.reset(); }} />
            </FormField> : null}
            {blockedByChange ? <FormError message={recordChanged
              ? reject ? <><span>{t("forms:workflow.responseChanged")}</span>{" "}<span>{t("forms:workflow.copyReasonHint")}</span></> : t("forms:workflow.responseChangedApprove")
              : resolved === "late"
                ? <><span>{t("forms:workflow.decisionLate")}</span>{" "}<span>{t("forms:workflow.copyReason")}</span></>
                : <><span>{t("forms:workflow.decisionChanged")}</span>{" "}<span>{t("forms:workflow.copyReasonHint")}</span></>} />
              : mutation.error && !reasonRejected && !refreshing ? <FormError message={apiErrorMessage(mutation.error, t)} /> : null}
          </form>
        </DialogBody>
        <DialogFooter>
          {blockedByChange ? <Button ref={cancel} type="button" variant="outline" onClick={close}>{t("common:actions.close")}</Button> : <>
            <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={close}>{t("common:actions.cancel")}</Button>
            <Button form={form} type="submit" variant={reject ? "destructive" : "default"} pending={pending}
              pendingLabel={t(reject ? "forms:workflow.rejecting" : "forms:workflow.approving")}>
              {t(reject ? "forms:workflow.reject" : "forms:workflow.approve")}
            </Button>
          </>}
        </DialogFooter>
      </DialogContent>
    </Dialog> : null}
  </>;
}
