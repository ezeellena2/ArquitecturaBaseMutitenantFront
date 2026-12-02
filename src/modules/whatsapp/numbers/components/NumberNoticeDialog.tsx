import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";

/**
 * Diálogo de aviso operativo de Números («Criterio · Diálogos»): caja roja con motivo + detalle, pasos numerados en «Qué
 * podés hacer» y un pie con las acciones propias (Comprobar / Ir a Meta / Reconectar). Se monta solo abierto.
 */
export function NumberNoticeDialog({ title, reason, detail, steps, footer, onClose, returnFocusTo }: {
  title: string;
  reason: ReactNode;
  detail: ReactNode;
  steps: readonly ReactNode[];
  footer: ReactNode;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation("common");
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody className="gap-3 text-[0.8125rem]">
        <div className="flex items-start gap-3 rounded-[0.625rem] bg-[var(--peligro-t)] px-4 py-3.5 text-[var(--peligro-tx)]">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="flex flex-col">
            <strong className="text-[0.9375rem] font-semibold">{reason}</strong>
            <span className="text-[0.78125rem]">{detail}</span>
          </div>
        </div>
        <span className="text-[0.78125rem] font-semibold text-[var(--t3)] max-md:text-[0.84375rem] max-md:leading-[normal]">{t("notice.whatCanYouDo")}</span>
        <ol className="flex flex-col gap-2.5">
          {steps.map((step, index) => <li key={index} className="flex items-center gap-2.5 text-[0.84375rem] text-[var(--t1)] max-md:text-[0.9375rem] max-md:leading-[normal]">
            <span aria-hidden="true" className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-[var(--s3)] text-[0.75rem] font-semibold text-[var(--t2)] max-md:text-[0.8125rem]">{index + 1}</span>{step}
          </li>)}
        </ol>
      </DialogBody>
      <DialogFooter>{footer}</DialogFooter>
    </DialogContent>
  </Dialog>;
}
