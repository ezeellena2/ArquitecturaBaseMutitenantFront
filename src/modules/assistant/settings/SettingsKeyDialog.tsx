import type { FormEvent, Ref, RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { assistantKeyMaxLength } from "./settingsForm";

/**
 * F048: la clave nueva vive solo en este campo, sin controlar, hasta que se envía. Quien lo abre la lee por `password` en el
 * momento de guardar y la borra; nunca pasa por el estado del formulario.
 */
export function SettingsKeyDialog({ label, replacing, password, error, keepFocus, onTyped, onSubmit, onClose }: {
  label: string; replacing: boolean; password: Ref<HTMLInputElement>; error?: string; keepFocus: RefObject<boolean>; onTyped: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void;
}) {
  const { t } = useTranslation(["assistant", "common", "enums"]);
  const restore = useRestoreFocusOnClose();
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent size="sm" onCloseAutoFocus={(event) => {
    // Un rechazo puede llegar antes de que el diálogo termine de cerrarse: el campo por corregir ya tiene el foco.
    if (keepFocus.current || document.activeElement?.getAttribute("aria-invalid") === "true") event.preventDefault(); else restore(event);
  }}>
    <DialogHeader><DialogTitle>{t(replacing ? "assistant:settings.replaceKey" : "assistant:settings.addKey")}</DialogTitle></DialogHeader>
    <form id="assistant-settings-key" autoComplete="off" noValidate onSubmit={onSubmit}>
      <DialogBody className="flex flex-col gap-3.5">
        <DialogDescription>{t("assistant:settings.keyDialogHelp")}</DialogDescription>
        <ReadOnlyField label={t("assistant:settings.provider")}>{t("enums:AssistantProvider.Anthropic")}</ReadOnlyField>
        <FormField label={label} required error={error}>
          <Input ref={password} type="text" autoComplete="off" spellCheck={false} autoCapitalize="none" autoCorrect="off"
            data-1p-ignore="true" data-lpignore="true" data-bwignore="true" className="[-webkit-text-security:disc]" maxLength={assistantKeyMaxLength} onChange={onTyped} />
        </FormField>
      </DialogBody>
    </form>
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.cancel")}</Button>
      <Button type="submit" form="assistant-settings-key">{t("assistant:settings.save")}</Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}
