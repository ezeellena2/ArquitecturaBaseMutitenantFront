import { useRef } from "react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";

interface HoldScreenDialogProps {
  readonly sessionEnded?: boolean;
  readonly legalAcceptance?: boolean;
  readonly title: string;
  readonly description: string;
  readonly failureMessage: string | null;
  readonly leaveLabel: string;
  readonly actionLabel: string;
  readonly actionHref: string;
  readonly onLeave: () => void;
}

/// Diálogo sobre una pantalla que conserva lo escrito («Tu sesión se cerró» o «Actualizamos los términos»).
/// No se cierra con Escape y no roba Enter ni espacio a lo que se estaba escribiendo; al volver, devuelve el foco exacto.
export function HoldScreenDialog({
  sessionEnded,
  legalAcceptance,
  title,
  description,
  failureMessage,
  leaveLabel,
  actionLabel,
  actionHref,
  onLeave,
}: HoldScreenDialogProps) {
  const writingIn = useRef<Element | null>(null);

  return <Dialog open sessionEnded={sessionEnded} legalAcceptance={legalAcceptance}>
    <DialogContent size="sm" showCloseButton={false} onEscapeKeyDown={(event) => event.preventDefault()}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        writingIn.current = document.activeElement;
        (event.currentTarget as HTMLElement).focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (writingIn.current instanceof HTMLElement) writingIn.current.focus();
      }}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription>{description}</DialogDescription>
        <FormError message={failureMessage} />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onLeave}>{leaveLabel}</Button>
        {/* Un enlace y no `window.open`, que el navegador puede bloquear. Con `opener`, esa pestaña se cierra sola al terminar. */}
        <Button asChild className="max-md:h-12 max-md:flex-1 max-md:rounded-[0.75rem] max-md:text-[0.9375rem]">
          <a href={actionHref} target="_blank" rel="opener">{actionLabel}</a>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
