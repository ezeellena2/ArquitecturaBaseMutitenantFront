import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/button";
import { whatsappManagerUrl } from "../status";
import { NumberNoticeDialog } from "./NumberNoticeDialog";

/// WA-Admin-Pago y Plat-WA-Numero («Falta medio de pago»): el aviso importante con «Comprobar» e «Ir a Meta».
export function PaymentMissingDialog({ title, detail, checking, onCheck, onClose, returnFocusTo }: {
  title: string;
  /** Lo que sigue pasando sin medio de pago (D1 en la organización; en Plataforma, los códigos por correo). */
  detail: string;
  checking: boolean;
  onCheck: () => void;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation("whatsapp");
  const steps = [t("numbers.payment.steps.manager"), t("numbers.payment.steps.add"), t("numbers.payment.steps.back")];
  return <NumberNoticeDialog title={title} reason={t("numbers.payment.reason")} detail={detail} steps={steps} onClose={onClose} returnFocusTo={returnFocusTo}
    footer={<>
      <Button type="button" variant="outline" pending={checking} pendingLabel={t("numbers.payment.checking")} onClick={onCheck}>{t("numbers.payment.check")}</Button>
      <Button asChild><a href={whatsappManagerUrl} target="_blank" rel="noreferrer">{t("numbers.payment.goToMeta")}</a></Button>
    </>} />;
}
