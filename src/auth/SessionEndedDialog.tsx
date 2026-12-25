import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { useSessionHold } from "./sessionHold";

/// «Tu sesión se cerró» encima de lo que se estaba escribiendo, que queda detrás tal cual. Va en los providers de la app.
/// No se cierra con Escape: o se vuelve a ingresar, o se sale sin guardar.
export function SessionEndedDialog() {
  const { t } = useTranslation();
  const hold = useSessionHold();
  const writingIn = useRef<Element | null>(null);
  if (!hold) return null;

  return <Dialog open sessionEnded>
    <DialogContent size="sm" showCloseButton={false} onEscapeKeyDown={(event) => event.preventDefault()}
      // Puede aparecer mientras la persona escribe: ningún botón toma el foco, así un Enter o un espacio no elige por ella. Al
      // seguir, vuelve al lugar exacto, también si es el buscador de una lista que quedó abierta.
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        writingIn.current = document.activeElement;
        (event.currentTarget as HTMLElement).focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (writingIn.current instanceof HTMLElement) writingIn.current.focus();
      }}>
      <DialogHeader><DialogTitle>{t("sessionEnded.title")}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription>{t("sessionEnded.description")}</DialogDescription>
        <FormError message={hold.failure && t(`sessionEnded.${hold.failure}`)} />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={hold.leave}>{t("sessionEnded.leave")}</Button>
        {/* Un enlace y no `window.open`, que el navegador puede bloquear. Con `opener`, esa pestaña se cierra sola al ingresar. */}
        <Button asChild className="max-md:h-12 max-md:flex-1 max-md:rounded-[0.75rem] max-md:text-[0.9375rem]">
          <a href={hold.signInHref} target="_blank" rel="opener">{t("sessionEnded.signIn")}</a>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
