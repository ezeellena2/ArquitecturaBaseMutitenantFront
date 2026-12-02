import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/button";
import { NumberNoticeDialog } from "./NumberNoticeDialog";

/// WA-Admin y Plat-WA-Numero («Para reconectar · qué significa» y «Reconectando…»): explica el permiso vencido y ofrece
/// «Reconectar» directo con el mismo flujo de alta embebida.
export function ReconnectNumberDialog({ title, reason, detail, reconnecting, canReconnect = true, onReconnect, onClose, returnFocusTo }: {
  title: string;
  reason: string;
  detail: string;
  reconnecting: boolean;
  canReconnect?: boolean;
  onReconnect: () => void;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const steps = [t("whatsapp:numbers.reconnect.steps.tap"), t("whatsapp:numbers.reconnect.steps.signIn"), t("whatsapp:numbers.reconnect.steps.accept")];
  return <NumberNoticeDialog title={title} reason={reason} detail={detail} steps={steps} onClose={onClose} returnFocusTo={returnFocusTo}
    footer={canReconnect
      ? <Button type="button" pending={reconnecting} pendingLabel={t("whatsapp:numbers.reconnect.reconnecting")} onClick={onReconnect}>{t("whatsapp:numbers.reconnect.action")}</Button>
      : <Button type="button" onClick={onClose}>{t("common:notice.understood")}</Button>} />;
}
