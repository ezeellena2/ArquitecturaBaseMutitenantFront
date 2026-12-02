import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { EmptyValue, FormatLoading } from "@/shared/ui/format/EmptyValue";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";
import { InfoButton } from "@/shared/ui/InfoButton";
import type { WhatsAppNumberResponse } from "../../api/types";
import { qualityTones } from "../status";

function formatNumber(format: ReturnType<typeof useFormat>, value: string): string {
  if (format.isLoading) return value;
  try { return format.formatPhone(value); } catch { return value; }
}

/// Diálogo «La calidad de {num} es baja» (WA-Admin y M-WA-Admin): explica los bloqueos/reportes de los últimos 7 días.
export function QualityLowDialog({ number, onClose }: { number: WhatsAppNumberResponse; onClose: () => void }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  return <ImportantNotice open onOpenChange={(open) => { if (!open) onClose(); }}
    title={t("numbers.quality.low.title", { number: formatNumber(format, number.displayNumber) })}
    reason={t("numbers.quality.low.reason")}
    detail={t("numbers.quality.low.detail")}
    steps={[t("numbers.quality.low.steps.accepting"), t("numbers.quality.low.steps.fewer")]} />;
}

/// Calidad del número informada por Meta (WA-Admin y M-WA-Admin): «Alta» (verde), «Media» (celeste), «Baja» (rojo con
/// ⓘ) o «—» si está desconectado o aún sin datos.
export function QualityBadge({ number, onLowInfo }: {
  number: WhatsAppNumberResponse;
  onLowInfo?: (number: WhatsAppNumberResponse) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const [lowOpen, setLowOpen] = useState(false);

  if (format.isLoading) return <FormatLoading />;
  if (number.status === "Disconnected" || !number.qualityRating || number.qualityRating === "Unknown") return <EmptyValue />;

  const openLow = () => {
    if (onLowInfo) onLowInfo(number);
    else setLowOpen(true);
  };

  return <>
    <span className="inline-flex items-center gap-1">
      <StatusBadge tones={qualityTones} value={number.qualityRating} />
      {number.qualityRating === "Red" ? <InfoButton label={t("numbers.whatItMeans")} onClick={openLow} /> : null}
    </span>
    {lowOpen && !onLowInfo ? <QualityLowDialog number={number} onClose={() => setLowOpen(false)} /> : null}
  </>;
}
