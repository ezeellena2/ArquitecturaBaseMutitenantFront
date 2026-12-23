import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { EmptyValue, FormatLoading } from "@/shared/ui/format/EmptyValue";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { Button } from "@/shared/ui/button";
import { InfoButton } from "@/shared/ui/InfoButton";
import type { WhatsAppNumberResponse } from "../../api/types";
import { formatPhoneOrRaw } from "../../lib/values";
import { qualityTones } from "../status";
import { NumberNoticeDialog } from "./NumberNoticeDialog";

/// Diálogo «La calidad de {num} es baja» (WA-Admin y M-WA-Admin): explica los bloqueos/reportes de los últimos 7 días.
export function QualityLowDialog({ number, onClose, returnFocusTo }: {
  number: WhatsAppNumberResponse; onClose: () => void; returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  return <NumberNoticeDialog onClose={onClose} returnFocusTo={returnFocusTo}
    footer={<Button type="button" onClick={onClose}>{t("common:notice.understood")}</Button>}
    title={t("numbers.quality.low.title", { number: formatPhoneOrRaw(format, number.displayNumber) })}
    reason={t("numbers.quality.low.reason")}
    detail={t("numbers.quality.low.detail")}
    steps={[t("numbers.quality.low.steps.accepting"), t("numbers.quality.low.steps.fewer")]} />;
}

/// Calidad del número informada por Meta (WA-Admin y M-WA-Admin): «Alta» (verde), «Media» (celeste), «Baja» (rojo con
/// ⓘ) o «—» si está desconectado o aún sin datos.
export function QualityBadge({ number, onLowInfo }: {
  number: WhatsAppNumberResponse;
  onLowInfo: (number: WhatsAppNumberResponse) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();

  if (format.isLoading) return <FormatLoading />;
  if (number.status === "Disconnected" || !number.qualityRating || number.qualityRating === "Unknown") return <EmptyValue />;

  return <span className="inline-flex items-center gap-1">
    <StatusBadge tones={qualityTones} value={number.qualityRating} />
    {number.qualityRating === "Red" ? <InfoButton label={t("numbers.quality.whatItMeans")} onClick={() => onLowInfo(number)} /> : null}
  </span>;
}
