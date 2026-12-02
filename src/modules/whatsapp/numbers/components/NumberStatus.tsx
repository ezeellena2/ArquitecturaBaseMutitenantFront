import { useTranslation } from "react-i18next";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { InfoButton } from "@/shared/ui/InfoButton";
import type { WhatsAppNumberResponse } from "../../api/types";
import { numberStatusTones } from "../status";

/// El estado del número y el ⓘ que explica qué hacer en los estados que requieren acción o tienen restricción.
export function NumberStatus({ number, onInfo }: { number: WhatsAppNumberResponse; onInfo: (number: WhatsAppNumberResponse) => void }) {
  const { t } = useTranslation("whatsapp");
  const hasInfo = number.status === "PaymentMissing" || number.status === "ReconnectRequired" || number.status === "Restricted";
  return <span className="inline-flex items-center gap-1">
    <StatusBadge tones={numberStatusTones} value={number.status} />
    {hasInfo ? <InfoButton label={t("numbers.whatItMeans")} onClick={() => onInfo(number)} /> : null}
  </span>;
}
