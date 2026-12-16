import type { TFunction } from "i18next";
import type { StatusTones } from "@/shared/format/statusTones";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { useFormat } from "@/shared/format/useFormat";
import { countOf } from "../../lib/values";
import { InfoButton } from "@/shared/ui/InfoButton";
import type { WhatsAppBroadcastResponse, WhatsAppBroadcastStatus } from "../../api/types";

/** Estado de una difusión, con su botón de aviso cuando fue pausada por problema en el número. */
export function BroadcastStatusBadge({ broadcast, tones, t, onPauseInfo }: {
  broadcast: WhatsAppBroadcastResponse;
  tones: StatusTones<WhatsAppBroadcastStatus>;
  t: TFunction;
  onPauseInfo?: (broadcast: WhatsAppBroadcastResponse) => void;
}) {
  const format = useFormat();
  return <span className="inline-flex flex-wrap items-center gap-1">
    {broadcast.pause?.reason === "WindowExpired"
      ? <span className="text-sm font-medium">
        {t("whatsapp:broadcasts.window.expired")}{" · "}{t("whatsapp:broadcasts.window.short", countOf(format, broadcast.pending))}
        {broadcast.uncertain > 0 && <>{" · "}{t("whatsapp:broadcasts.window.reviewCount", countOf(format, broadcast.uncertain))}</>}
      </span>
      : <StatusBadge tones={tones} value={broadcast.status} />}
    {broadcast.status === "Paused" && onPauseInfo
      ? <InfoButton tone="warning" label={t("whatsapp:broadcasts.pause.why")} onClick={() => onPauseInfo(broadcast)} />
      : null}
  </span>;
}
