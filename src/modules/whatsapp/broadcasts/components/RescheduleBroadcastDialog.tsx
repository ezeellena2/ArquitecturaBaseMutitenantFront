import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { actionErrorMessage, apiErrorMessage, isConcurrencyConflict, isStateConflict } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { toastSuccess } from "@/shared/ui/sonner";
import type { RescheduleWhatsAppBroadcastRequest, WhatsAppBroadcastResponse } from "../../api/types";
import { countOf } from "../../lib/values";
import { broadcastsQueryRoot, fetchBroadcast, rescheduleBroadcast } from "../api/broadcasts";
import { broadcastWindow } from "../lib/broadcastWindow";
import { BroadcastWindowFields, BroadcastWindowSummary } from "./BroadcastWindow";

/**
 * Vuelve a programar solo los pendientes de una difusión vencida, con una revisión antes de confirmar: los ya aceptados no se mandan otra
 * vez. Las horas elegidas siguen ahí si falla el envío o si otra persona la cambió.
 */
export function RescheduleBroadcastDialog({ broadcast, returnFocusTo, onClose }: {
  broadcast: WhatsAppBroadcastResponse;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [base, setBase] = useState(broadcast);
  const [start, setStart] = useState<string | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [validEnd, setValidEnd] = useState(true);
  const [reviewing, setReviewing] = useState(false);
  const sending = useRef(false);
  const refresh = useMutation({ mutationFn: () => fetchBroadcast(base.id, { page: 1, pageSize: 10 }) });
  const save = useIdempotentMutation(
    (request: RescheduleWhatsAppBroadcastRequest, key) => rescheduleBroadcast(base.id, request, key),
    { sameOperation: (a, b) => a.version === b.version && a.scheduledAtUtc === b.scheduledAtUtc && a.sendUntilUtc === b.sendUntilUtc,
      meta: { handlesError: true } },
  );
  const conflict = isStateConflict(save.error, ["WhatsApp.Broadcast.WindowExpired", "WhatsApp.Broadcast.NoEligibleRecipients"]);
  const busy = save.isPending || refresh.isPending;
  const allowed = base.canReschedule && base.pending > 0;
  const invalid = !start || !validEnd || Boolean(broadcastWindow(start, until, base.maxValidityHours).error);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: broadcastsQueryRoot });
  const reload = () => refresh.mutate(undefined, {
    onSuccess: ({ broadcast: current }) => {
      setBase(current);
      save.reset();
      setReviewing(false);
    },
  });

  function submit() {
    if (!start || !allowed || busy || sending.current || conflict) return;
    if (broadcastWindow(start, until, base.maxValidityHours).error || !validEnd) { setReviewing(false); return; }
    if (!reviewing) { setReviewing(true); return; }
    sending.current = true;
    save.mutate({ version: base.version, scheduledAtUtc: start, sendUntilUtc: until }, {
      onSuccess: async () => {
        toastSuccess(t("whatsapp:broadcasts.window.done", { name: base.name }));
        await invalidate();
        onClose();
      },
      onError: async () => { setReviewing(false); await invalidate(); },
      onSettled: () => { sending.current = false; },
    });
  }

  const update = t("whatsapp:broadcasts.window.refresh");
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("whatsapp:broadcasts.window.title", countOf(format, base.pending))}</DialogTitle></DialogHeader>
      <DialogBody className="gap-3">
        <strong className="break-words">{base.name}</strong>
        <p>{t(allowed ? "whatsapp:broadcasts.window.checks" : "whatsapp:broadcasts.window.unavailable")}</p>
        {reviewing
          ? <BroadcastWindowSummary start={start} until={until} hours={base.maxValidityHours} />
          : <BroadcastWindowFields start={start} until={until} hours={base.maxValidityHours} onStart={setStart}
            onUntil={setUntil} onValidity={setValidEnd} startLabel={t("whatsapp:broadcasts.window.start")} />}
        {isConcurrencyConflict(save.error)
          ? <ConcurrencyBanner error={save.error} isDirty={false} onSeeNew={reload} onContinueEditing={() => setReviewing(false)}
            texts={{ message: t("whatsapp:broadcasts.window.conflict"), seeNew: update }} />
          : save.error ? <FormError message={apiErrorMessage(save.error, t)} /> : null}
        {refresh.error && <FormError message={actionErrorMessage(refresh.error, t)} />}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={reviewing ? () => setReviewing(false) : onClose}>
          {t(reviewing ? "whatsapp:broadcasts.cancel.back" : "common:actions.cancel")}
        </Button>
        {conflict && !isConcurrencyConflict(save.error)
          ? <Button type="button" onClick={reload} disabled={busy}>{update}</Button>
          : <Button type="button" onClick={(event) => { if (event.detail <= 1) submit(); }} pending={save.isPending} disabled={busy || invalid || conflict || !allowed}
            pendingLabel={t("whatsapp:broadcasts.form.scheduling")}>
            {t(reviewing ? "whatsapp:broadcasts.window.confirmReschedule" : "whatsapp:broadcasts.window.reviewAgain")}
          </Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
