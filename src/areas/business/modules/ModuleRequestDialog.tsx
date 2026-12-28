// Una única confirmación por intención. El servidor verifica la oferta y la versión al atender la acción.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { OrganizationModuleResponse as Module } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { AssistantProposalMark, AssistantProposalReturn, assistantProposalAlreadySaved, assistantProposalQueryKey, type AssistantProposal, useAssistantProposalFieldReview } from "@/shared/assistant-actions";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useSingleSend } from "@/shared/hooks/useSingleSend";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Picker } from "@/shared/ui/Picker";
import { FormField } from "@/shared/ui/FormField";
import { FormError } from "@/shared/ui/FormError";
import { cancelModuleRequest, organizationModulesQueryRoot, requestModule } from "./api/modules";
import { ModuleIcon } from "@/shared/modules/ModuleIcon";

type Proposal = Extract<AssistantProposal<unknown>, { status: "ready" }>;
export interface ModuleIntent {
  readonly row: Module;
  readonly trigger?: HTMLElement | null;
  readonly proposal?: Proposal;
}

interface Props extends ModuleIntent {
  readonly organization: string;
  readonly hasEmail: boolean;
  readonly restart?: boolean;
  readonly picker?: { choices: readonly Module[]; proposed: string; select: (key: string) => void };
  readonly latest?: Module;
  readonly onClose: () => void;
  readonly onView: () => void;
  readonly onSaved?: () => Promise<unknown>;
}

export function ModuleRequestDialog({ row, trigger, organization, hasEmail, restart, latest, proposal, picker, onClose, onView, onSaved }: Props) {
  const { t } = useTranslation(["modules", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const restore = useRestoreFocusOnClose(true, trigger);
  const once = useSingleSend();
  const [cancel, setCancel] = useState(row.can.includes("cancelRequest") ? row.request : null);
  const [sent, setSent] = useState<string>();
  const [canceled, setCanceled] = useState(false);
  const post = useIdempotentMutation(requestModule, { meta: { handlesError: true }, gcTime: 0 });
  const proposed = useMutation({ mutationFn: () => proposal!.send((key) => requestModule(row.key, key)),
    meta: { handlesError: true }, gcTime: 0 });
  const withdraw = useMutation({ mutationFn: async (request: NonNullable<Module["request"]>) => {
    await cancelModuleRequest(request.id, request.version);
    if (proposal && !sent) await proposal.markApplied();
  }, meta: { handlesError: true }, gcTime: 0 });
  const action = cancel ? withdraw : proposal ? proposed : post;
  const error = action.error instanceof ApiError ? action.error : undefined;
  const wait = useRetryAfterOf(error);
  const denied = error?.status === 403;
  const pending = error?.code === "Features.Request.AlreadyPending" || assistantProposalAlreadySaved(error);
  const withdrawn = error?.code === "Features.Request.NotAllowed";
  const changed = error?.status === 404 || (error?.status === 409 && error.code !== "Request.InProgress");
  const completed = canceled || (sent && !cancel);
  const busy = action.isPending;
  const details = { module: row.name, organization };
  const review = useAssistantProposalFieldReview();
  const warning = picker?.proposed === row.key && proposal ? review([proposal.doubtOf("module")]) : undefined;
  const response = t(hasEmail ? "request.responseEmail" : "request.response");
  const newRequest = latest?.request;
  const canCancel = newRequest && newRequest.id === sent && newRequest.state === "Pending" && latest.can.includes("cancelRequest");
  const refresh = () => client.invalidateQueries({ queryKey: organizationModulesQueryRoot });

  function submit() {
    if (completed || busy || changed || denied || wait.isRunning) return;
    void once(async () => {
      try {
        if (cancel) {
          await withdraw.mutateAsync(cancel);
          setCanceled(true);
        } else {
          const saved = proposal ? await proposed.mutateAsync() : await post.mutateAsync(row.key);
          setSent(saved.id);
        }
        void refresh();
        void onSaved?.();
      } catch (failure) {
        // Solo la pérdida del destino original permite volver a evaluar una elección corregida.
        if (proposal && picker && picker.proposed !== row.key && failure instanceof ApiError
          && failure.code === "Assistant.Proposal.Unavailable" && failure.problem.state === "unavailable" && failure.problem.reason === "target") {
          await client.invalidateQueries({ queryKey: assistantProposalQueryKey(proposal.proposalId) });
        }
      }
    });
  }
  function close() {
    if (busy) return;
    if (denied) void client.invalidateQueries({ queryKey: currentUserQueryKey });
    if (changed || denied) void refresh();
    onClose();
  }
  const title = canceled ? t("request.canceled") : completed ? t("request.sent")
    : pending ? t("request.pending") : withdrawn ? t("request.withdrawn", details)
      : denied || changed || error ? t(cancel ? "request.cancelFailed" : "request.unsuccessful")
        : t(cancel ? "request.cancelTitle" : "request.title");
  const message = canceled ? t("request.canceledHint", details) : completed ? t("request.received", details)
    : pending ? t("request.other", details) : withdrawn ? t("request.unsent", details) : denied ? t("request.denied")
      : changed ? t(cancel ? "request.changed" : "request.unavailable") : null;

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent size="sm" aria-describedby={undefined} showCloseButton={!busy && (!cancel || !!message)} onCloseAutoFocus={restore}>
      <DialogHeader><DialogTitle className="wrap-anywhere">{title}</DialogTitle></DialogHeader>
      <DialogBody className="wrap-anywhere">
        {proposal ? <AssistantProposalMark /> : null}
        {restart && !message ? <Banner tone="warning">{t("request.restart", details)}</Banner> : null}
        {message ? <Banner tone={completed ? "success" : "warning"}>{message}</Banner> :
          cancel ? <p>{t("request.cancelHint", details)}</p> : <>
            {picker ? <>
              <p>{organization}</p>
              <FormField label={t("module")} required warning={warning?.warning}>
                <Picker disabled={busy} value={row.key} onChange={picker.select} adornment={warning?.adornment} className={warning?.className}
                  options={picker.choices.map((option) => ({ value: option.key, label: option.name }))} />
              </FormField>
            </> : <div className="flex items-center gap-3"><ModuleIcon id={row.key} large />
              <div className="min-w-0"><span className="text-sm text-[var(--t2)]">{organization}</span>
                <p className="font-semibold">{row.name}</p></div>
            </div>}
            <Banner><strong>{t("request.review")}</strong>
              <span className="block">{row.state === "On" && row.endsOn ? t("request.extend", { date: format.formatDate(row.endsOn) }) : t("request.new", details)}</span>
            </Banner>
          </>}
        {!cancel && !changed && !denied ? <p>{response}</p> : null}
        {proposal ? <AssistantProposalReturn disabled={busy} /> : null}
        {error && !message ? <FormError message={wait.label ?? apiErrorMessage(error, t)} /> : null}
      </DialogBody>
      <DialogFooter>
        {message ? <>
          <Button type="button" variant={canCancel && !cancel ? "outline" : "default"} onClick={pending ? onView : close}>
            {pending ? t("actions.view") : t("actions.back")}
          </Button>
          {canCancel && !cancel ? <Button type="button" variant="danger" onClick={() => setCancel(newRequest)}>{t("actions.cancel")}</Button> : null}
        </> : <>
          <Button type="button" variant="outline" disabled={busy} onClick={cancel && sent ? () => setCancel(null) : close}>
            {t(cancel ? "common:actions.back" : "common:actions.cancel")}
          </Button>
          <Button type="button" variant={cancel ? "destructive" : "default"} disabled={wait.isRunning}
            pending={busy} pendingLabel={cancel ? undefined : t("request.sending")} onClick={submit}>
            {error ? t("common:actions.retry") : t(cancel ? "actions.cancel" : "actions.request")}
          </Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
