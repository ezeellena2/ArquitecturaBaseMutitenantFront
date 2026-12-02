import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";

function formatNumber(format: ReturnType<typeof useFormat>, value: string): string {
  if (format.isLoading) return value;
  try { return format.formatPhone(value); } catch { return value; }
}

/// WA-Admin / M-WA-Admin («Reconectar · otro número»): cuando al reconectar se eligió otro número en Meta en lugar del
/// esperado (`WhatsApp.Number.ReconnectMismatch`), indica cuál se eligió y cuál hay que elegir al reintentar.
export function ReconnectMismatchDialog({ selectedNumber, expectedNumber, fallbackDetail, onClose }: {
  selectedNumber: string | null;
  expectedNumber: string | null;
  fallbackDetail?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const selected = selectedNumber ? formatNumber(format, selectedNumber) : null;
  const expected = expectedNumber ? formatNumber(format, expectedNumber) : null;
  const detail = selected && expected
    ? t("numbers.reconnect.mismatch.detail", { selected, expected })
    : fallbackDetail;
  const steps = expected
    ? [t("numbers.reconnect.mismatch.again"), t("numbers.reconnect.mismatch.choose", { expected })]
    : [t("numbers.reconnect.mismatch.again")];

  return <ImportantNotice open onOpenChange={(open) => { if (!open) onClose(); }}
    title={t("numbers.reconnect.mismatch.title")}
    reason={t("numbers.reconnect.mismatch.reason")}
    detail={detail}
    steps={steps} />;
}
