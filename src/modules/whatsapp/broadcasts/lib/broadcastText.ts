import type { TFunction } from "i18next";
import type { FormatState } from "@/shared/format/useFormat";
import type { WhatsAppAudienceResponse, WhatsAppBroadcastPauseResponse, WhatsAppBroadcastResponse } from "../../api/types";
import { formatPhoneOrRaw } from "../../lib/values";

/** «Minorista» o «Todos los que aceptan». */
export function audienceLabel(audience: WhatsAppAudienceResponse, t: TFunction): string {
  return audience.kind === "Tag" && audience.tag ? audience.tag : t("whatsapp:broadcasts.audience.allAccepting");
}

/** Los resultados de una difusión, cada uno en su columna (WA-Difusiones-Base2): cuando salió, sale o quedó pausada. */
export function broadcastResults(broadcast: WhatsAppBroadcastResponse): { delivered: number; read: number } | null {
  return broadcast.status === "Sent" || broadcast.status === "Sending" || broadcast.status === "Paused"
    ? { delivered: broadcast.delivered, read: broadcast.read }
    : null;
}

/** La fecha de la fila: cuándo salió o, si todavía no, para cuándo estaba programada; las dos con la hora (WA-Difusiones-Base2). */
export function broadcastDate(broadcast: WhatsAppBroadcastResponse): string | null | undefined {
  return broadcast.sentAtUtc ?? broadcast.scheduledAtUtc;
}

/** La vista previa del mensaje: cada `{{n}}` de la plantilla con lo que se escribió en su variable. */
export function fillTemplate(body: string, values: readonly string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (placeholder, index: string) => values[Number(index) - 1]?.trim() || placeholder);
}

type PauseFormat = Pick<FormatState, "isLoading" | "formatPhone" | "formatDate">;

function formatPauseMessage(pause: WhatsAppBroadcastPauseResponse, scope: "reason" | "disabled", format: PauseFormat, t: TFunction): string {
  const number = pause.channelNumber ? formatPhoneOrRaw(format, pause.channelNumber) : null;
  if (pause.reason === "ChannelRestricted") {
    if (pause.restrictedUntilUtc && !format.isLoading) {
      const date = format.formatDate(pause.restrictedUntilUtc);
      return number
        ? t(`whatsapp:broadcasts.pause.${scope}.ChannelRestrictedUntil`, { number, date })
        : t(`whatsapp:broadcasts.pause.${scope}.ChannelRestrictedUntilNoNumber`, { date });
    }
    return number
      ? t(`whatsapp:broadcasts.pause.${scope}.ChannelRestricted`, { number })
      : t(`whatsapp:broadcasts.pause.${scope}.ChannelRestrictedNoNumber`);
  }
  if (pause.reason === "ChannelUnavailable") {
    return t(`whatsapp:broadcasts.pause.${scope}.ChannelUnavailable`);
  }
  return number
    ? t(`whatsapp:broadcasts.pause.${scope}.${pause.reason}`, { number })
    : t(`whatsapp:broadcasts.pause.${scope}.${pause.reason}NoNumber`);
}

/** Motivo principal del diálogo «está pausada». */
export function pauseReasonText(pause: WhatsAppBroadcastPauseResponse | null | undefined, format: PauseFormat, t: TFunction): string {
  return pause ? formatPauseMessage(pause, "reason", format, t) : t("whatsapp:broadcasts.pause.reason.unknown");
}

/** Tooltip del botón apagado «Reanudar» cuando el número todavía impide continuar. */
export function pauseDisabledReason(broadcast: WhatsAppBroadcastResponse, format: PauseFormat, t: TFunction): string | undefined {
  if (broadcast.status !== "Paused" || !broadcast.pause || broadcast.pause.canResume) return undefined;
  return formatPauseMessage(broadcast.pause, "disabled", format, t);
}
