import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import type { WhatsAppBroadcastResponse } from "../../api/types";
import { countOf } from "../../lib/values";
import { pauseReasonText } from "../lib/broadcastText";

/// WA-Difusiones-Base2 y M-WA-Difusiones («Pausada · número para reconectar / sin medio de pago / restringida por Meta»):
/// explica por qué el número pausó la difusión, cuántos mensajes alcanzaron a salir y cómo reanudarla.
export function PausedBroadcastDialog({ broadcast, onClose }: { broadcast: WhatsAppBroadcastResponse; onClose: () => void }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { phone } = useAppChrome();
  const reason = pauseReasonText(broadcast.pause, format, t);
  if (broadcast.pause?.reason === "WindowExpired") {
    return <ImportantNotice open onOpenChange={(open) => { if (!open) onClose(); }}
      title={t("broadcasts.pause.title", { name: broadcast.name })} reason={reason}
      detail={t("broadcasts.window.pending", countOf(format, broadcast.pending))}
      steps={[t(broadcast.canReschedule ? "broadcasts.window.choose" : "broadcasts.window.unavailable"),
        t("broadcasts.window.uncertain")]} />;
  }
  const detail = t("broadcasts.pause.detail", {
    sent: format.formatInteger(broadcast.sent),
    recipients: format.formatInteger(broadcast.recipients),
  });
  const steps = [
    t("broadcasts.pause.steps.resolve"),
    t(phone ? "broadcasts.pause.steps.resumePhone" : "broadcasts.pause.steps.resume"),
  ];
  return <ImportantNotice open onOpenChange={(open) => { if (!open) onClose(); }}
    title={t("broadcasts.pause.title", { name: broadcast.name })}
    reason={reason}
    detail={detail}
    steps={steps} />;
}
