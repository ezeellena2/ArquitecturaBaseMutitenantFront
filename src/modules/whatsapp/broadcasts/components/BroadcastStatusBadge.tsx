import type { TFunction } from "i18next";
import type { StatusTones } from "@/shared/format/statusTones";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { InfoButton } from "@/shared/ui/InfoButton";
import type { WhatsAppBroadcastResponse, WhatsAppBroadcastStatus } from "../../api/types";

/** Estado de una difusión, con su botón de aviso cuando fue pausada por problema en el número. */
export function BroadcastStatusBadge({ broadcast, tones, t, onPauseInfo }: {
  broadcast: WhatsAppBroadcastResponse;
  tones: StatusTones<WhatsAppBroadcastStatus>;
  t: TFunction;
  onPauseInfo?: (broadcast: WhatsAppBroadcastResponse) => void;
}) {
  return <span className="inline-flex items-center gap-1">
    <StatusBadge tones={tones} value={broadcast.status} />
    {broadcast.status === "Paused" && onPauseInfo
      ? <InfoButton tone="warning" label={t("whatsapp:broadcasts.pause.why")} onClick={() => onPauseInfo(broadcast)} />
      : null}
  </span>;
}
