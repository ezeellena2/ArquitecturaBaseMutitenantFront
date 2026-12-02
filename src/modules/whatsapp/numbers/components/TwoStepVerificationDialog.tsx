import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { ImportantNotice } from "@/shared/ui/ImportantNotice";

function formatNumber(format: ReturnType<typeof useFormat>, value: string): string {
  if (format.isLoading) return value;
  try { return format.formatPhone(value); } catch { return value; }
}

/// WA-Alta / M-WA-Alta («Verificación en dos pasos» · Código 133005): indica desactivar el PIN de dos pasos del número
/// en WhatsApp Manager de Meta y volver a intentar.
export function TwoStepVerificationDialog({ displayNumber, metaCode, isReconnect, onClose }: {
  displayNumber: string | null;
  metaCode: string;
  isReconnect: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const reason = displayNumber
    ? t("numbers.twoStep.reason", { number: formatNumber(format, displayNumber) })
    : t("numbers.twoStep.reasonUnknown");
  const retryStep = t(isReconnect ? "numbers.twoStep.retryReconnect" : "numbers.metaError.retry");
  return <ImportantNotice open onOpenChange={(open) => { if (!open) onClose(); }}
    title={t("numbers.metaError.title")}
    reason={reason}
    detail={t("numbers.metaError.code", { code: metaCode })}
    steps={[t("numbers.twoStep.disable"), retryStep]} />;
}
