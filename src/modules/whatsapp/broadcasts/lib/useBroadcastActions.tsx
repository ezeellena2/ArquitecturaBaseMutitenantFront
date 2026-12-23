import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { toastActionError } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import type { WhatsAppBroadcastResponse } from "../../api/types";
import { broadcastsQueryRoot, cancelBroadcast, resumeBroadcast } from "../api/broadcasts";
import { duplicatePath } from "../columns";
import { RescheduleBroadcastDialog } from "../components/RescheduleBroadcastDialog";
import { countOf } from "../../lib/values";

const sameBroadcastVersion = (previous: WhatsAppBroadcastResponse, next: WhatsAppBroadcastResponse) =>
  previous.id === next.id && previous.version === next.version;

type Selection = { broadcast: WhatsAppBroadcastResponse; returnFocusTo?: HTMLElement | null };

/**
 * «Reanudar», «Duplicar» y «Cancelar difusión» (tableros WA-Difusiones-Base2, WA-Difusion-Resultados y sus M-*):
 * duplicar abre Nueva difusión con los datos de la original; reanudar (idempotente) continúa una difusión pausada con
 * su versión; cancelar una programada o pausada pregunta antes (en pausada informa los contactos que faltan) y manda su
 * versión.
 */
export function useBroadcastActions() {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const navigate = useNavigate();
  const { state } = useLocation();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<Selection | null>(null);
  const [rescheduling, setRescheduling] = useState<Selection | null>(null);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: broadcastsQueryRoot });
  const cancel = useMutation({ mutationFn: (broadcast: WhatsAppBroadcastResponse) => cancelBroadcast(broadcast.id, broadcast.version) });
  const resume = useIdempotentMutation(
    (broadcast: WhatsAppBroadcastResponse, key: string) => resumeBroadcast(broadcast.id, broadcast.version, key),
    { sameOperation: sameBroadcastVersion },
  );

  function handleResume(broadcast: WhatsAppBroadcastResponse) {
    if (broadcast.pause?.reason === "WindowExpired" || !broadcast.pause?.canResume) return;
    resume.mutate(broadcast, {
      onSuccess: async () => {
        toastSuccess(t("whatsapp:broadcasts.resume.done", { name: broadcast.name }));
        await invalidate();
      },
      onError: async (error) => {
        toastActionError(error, t);
        await invalidate();
      },
    });
  }

  const remaining = cancelling?.broadcast.pending ?? 0;
  const description = cancelling
    ? cancelling.broadcast.pause?.reason === "WindowExpired"
      ? t("whatsapp:broadcasts.window.cancel", countOf(format, remaining))
      : cancelling.broadcast.status === "Paused"
      ? t("whatsapp:broadcasts.cancel.remaining", countOf(format, remaining))
      : t("whatsapp:broadcasts.cancel.description", countOf(format, cancelling.broadcast.recipients))
    : "";

  return {
    duplicate: (broadcast: WhatsAppBroadcastResponse) => { void navigate(duplicatePath(broadcast.id), { state: { listOrigin: state?.listOrigin } }); },
    resume: handleResume,
    resumingId: resume.isPending ? resume.variables?.id ?? null : null,
    askCancel: (broadcast: WhatsAppBroadcastResponse, returnFocusTo?: HTMLElement | null) => setCancelling({ broadcast, returnFocusTo }),
    reschedule: (broadcast: WhatsAppBroadcastResponse, returnFocusTo?: HTMLElement | null) =>
      setRescheduling({ broadcast, returnFocusTo }),
    dialog: rescheduling ? <RescheduleBroadcastDialog {...rescheduling} onClose={() => setRescheduling(null)} /> : cancelling ? <ConfirmDialog open onOpenChange={(open) => { if (!open) setCancelling(null); }} destructive
      title={t("whatsapp:broadcasts.cancel.title", { name: cancelling.broadcast.name })}
      description={description}
      cancelLabel={t("whatsapp:broadcasts.cancel.back")} confirmLabel={t("whatsapp:broadcasts.cancel.confirm")} returnFocusTo={cancelling.returnFocusTo}
      pending={cancel.isPending} pendingLabel={t("whatsapp:broadcasts.cancel.cancelling")}
      // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
      onConfirm={() => cancel.mutate(cancelling.broadcast, {
        onSuccess: async () => { toastSuccess(t("whatsapp:broadcasts.cancel.done", { name: cancelling.broadcast.name })); await invalidate(); },
        onError: async (error) => { toastActionError(error, t); await invalidate(); },
        onSettled: () => setCancelling(null),
      })} /> : null,
  };
}
