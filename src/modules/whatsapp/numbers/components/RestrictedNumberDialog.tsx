import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import type { WhatsAppNumberResponse } from "../../api/types";
import { metaWhatsAppManagerUrl } from "../status";
import { NumberNoticeDialog } from "./NumberNoticeDialog";

function formatNumber(format: ReturnType<typeof useFormat>, value: string): string {
  if (format.isLoading) return value;
  try { return format.formatPhone(value); } catch { return value; }
}

/// WA-Admin («Restringido por Meta · qué significa»): informa la restricción (con su fecha o respaldo permanente si
/// `isPermanentlyRestricted` o falta `restrictedUntilUtc`) y abre WhatsApp Manager en Meta.
export function RestrictedNumberDialog({ number, onClose, returnFocusTo }: {
  number: WhatsAppNumberResponse;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const formattedNumber = formatNumber(format, number.displayNumber);
  const hasEndDate = !number.isPermanentlyRestricted && Boolean(number.restrictedUntilUtc) && !format.isLoading;
  const reason = hasEndDate
    ? t("numbers.restricted.reasonUntil", { date: format.formatDate(number.restrictedUntilUtc!) })
    : t("numbers.restricted.reasonPermanent");
  const steps = [t("numbers.restricted.steps.manager"), t("numbers.restricted.steps.review"), t("numbers.restricted.steps.resume")];
  return <NumberNoticeDialog title={t("numbers.restricted.title", { number: formattedNumber })} reason={reason}
    detail={t("numbers.restricted.detail")} steps={steps} onClose={onClose} returnFocusTo={returnFocusTo}
    footer={<Button asChild>
      <a href={metaWhatsAppManagerUrl} target="_blank" rel="noopener noreferrer">{t("numbers.restricted.goToMeta")}</a>
    </Button>} />;
}
