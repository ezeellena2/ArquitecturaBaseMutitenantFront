import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, type MutationMeta, type QueryKey } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useRef, useState, type ReactNode } from "react";
import { useController, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm, type CodeFieldMapping } from "@/shared/api/formErrors";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";

export interface ReasonDialogValues { reason: string; expiresOn?: string; checked?: boolean }
export type ReasonDialogField = "reason" | "expiresOn";

export interface ReasonDialogProps<TData> {
  title: string;
  /** Junto al título: de dónde salió la confirmación («Propuesta del asistente»). */
  titleAside?: ReactNode;
  description: ReactNode;
  /** Debajo de la descripción: la salida de donde vino la confirmación («Volver al Asistente»). */
  notice?: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  destructive?: boolean;
  onClose: (conflicted: boolean) => void;
  returnFocusTo?: HTMLElement | null;
  queryRoot: QueryKey;
  stateConflictCodes?: readonly string[];
  /** Códigos de negocio sin `errors` por campo que pertenecen a `reason` o `expiresOn` (con el `detail` del back). */
  codeFieldMap?: Readonly<Record<string, CodeFieldMapping<ReasonDialogField>>>;
  /** Redacción propia de un error para la franja (por ejemplo voz de Plataforma); por defecto, `actionErrorMessage`. */
  errorMessage?: (error: unknown) => string | null;
  blockedReason?: ReactNode;
  meta?: MutationMeta;
  checkbox?: { label: string; initial: boolean; help: string; notice: (checked: boolean) => ReactNode };
  reasonLabel?: string;
  reasonMaxLength?: number;
  date?: { initialValue?: string | null; optional?: boolean; label?: string };
  /** La ✕ en la hoja del teléfono, como las de operador de M-Cuenta-Plat; en la compu ninguna lleva ✕. */
  phoneCloseButton?: boolean;
  mutationFn: (values: ReasonDialogValues) => Promise<TData>;
  onSuccess: (data: TData, values: ReasonDialogValues) => void | Promise<void>;
}

function reasonFormSchema(t: TFunction, withDate: boolean) {
  return z.object({
    reason: z.string().trim().min(1, t("common:reasonDialog.reasonRequired")),
    expiresOn: z.string().nullable().refine((value) => !withDate || value !== null, t("common:reasonDialog.dateInvalid")),
  });
}

type ReasonForm = z.infer<ReturnType<typeof reasonFormSchema>>;
const serverFields: Record<string, keyof ReasonForm> = { reason: "reason", publicReason: "reason", expiresOn: "expiresOn" };

/** Confirmación con motivo de Plataforma (§11). Se monta sólo abierta. El caller recibe la respuesta original antes
 * del cierre: la versión de esa respuesta es la base siguiente, aunque la relectura de fondo tenga otra. */
export function ReasonDialog<TData>({ title, titleAside, description, notice, confirmLabel, pendingLabel, destructive, onClose, returnFocusTo,
  queryRoot, stateConflictCodes, codeFieldMap, errorMessage, blockedReason, meta, checkbox, reasonLabel, reasonMaxLength, date, phoneCloseButton = false, mutationFn, onSuccess }: ReasonDialogProps<TData>) {
  const { t } = useTranslation("common");
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const { failure, clear, fail, close, closeSucceeded } = useDialogFailure(onClose, queryRoot, stateConflictCodes);
  const form = useForm<ReasonForm>({
    resolver: zodResolver(reasonFormSchema(t, !!date && !date.optional)),
    defaultValues: { reason: "", expiresOn: date?.initialValue ?? null },
  });
  const [dateValid, setDateValid] = useState(true);
  const until = useController({ control: form.control, name: "expiresOn" });
  const [checked, setChecked] = useState(checkbox?.initial ?? false);
  const blocked = Boolean(blockedReason);
  // «Criterio · Decisiones» (161): el foco arranca en «Cancelar».
  const cancel = useRef<HTMLButtonElement>(null);

  function rejected(error: unknown) {
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields, codeFieldMap)) return;
    fail(error);
  }

  const action = useMutation({
    meta,
    mutationFn: (values: ReasonDialogValues) => mutationFn(values),
    // El reintento del aviso global ejecuta este mismo éxito, también para acciones de cuenta que responden void.
    onSuccess: async (data, values) => { await onSuccess(data, values); closeSucceeded(); },
    onError: rejected,
  });
  const submit = form.handleSubmit((values) => {
    if (blocked || action.isPending) return;
    clear();
    if (!dateValid) { form.setError("expiresOn", { message: t("reasonDialog.dateInvalid") }); return; }
    action.mutate({ reason: values.reason, ...(checkbox ? { checked } : {}), ...(date && values.expiresOn ? { expiresOn: values.expiresOn } : {}) });
  });

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent size="sm" showCloseButton={phoneCloseButton ? "phone" : false} onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}>
      <DialogHeader>{titleAside
        ? <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><DialogTitle>{title}</DialogTitle>{titleAside}</div>
        : <DialogTitle>{title}</DialogTitle>}</DialogHeader>
      <form noValidate onSubmit={(event) => { void submit(event); }} className="flex min-h-0 flex-col">
        <DialogBody>
          {blocked ? <FormError message={blockedReason} /> : null}
          <DialogDescription>{description}</DialogDescription>
          {notice}
          {!blocked ? <>
            {checkbox ? <CheckboxField label={checkbox.label} checked={checked} disabled={action.isPending} help={checkbox.help}
              onCheckedChange={(value) => { setChecked(value); clear(); }} /> : null}
            {date ? <FormField label={date.label ?? t("reasonDialog.until")} required={!date.optional} error={form.formState.errors.expiresOn?.message}>
              <DateField required={!date.optional} onValidityChange={setDateValid} name={until.field.name} value={until.field.value} disabled={action.isPending}
                invalidMessage={form.formState.errors.expiresOn ? null : t("reasonDialog.dateInvalid")} onChange={(value) => {
                until.field.onChange(value); form.clearErrors("expiresOn"); clear();
              }} />
            </FormField> : null}
            <FormField label={reasonLabel ?? t("reasonDialog.reason")} required error={form.formState.errors.reason?.message}>
              <Textarea maxLength={reasonMaxLength} {...form.register("reason", { onChange: clear })} disabled={action.isPending} />
            </FormField>
          </> : null}
          {!blocked && checkbox ? checkbox.notice(checked) : null}
          <FormError message={errorMessage ? errorMessage(failure) : actionErrorMessage(failure, t)} />
        </DialogBody>
        <DialogFooter>
          <Button ref={cancel} type="button" variant="outline" onClick={close}>{t("actions.cancel")}</Button>
          <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={blocked} pending={action.isPending} pendingLabel={pendingLabel}>{confirmLabel}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
