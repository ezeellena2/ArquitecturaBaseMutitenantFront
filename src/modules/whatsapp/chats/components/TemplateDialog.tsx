import { zodResolver } from "@hookform/resolvers/zod";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useMemo, useRef } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { sameList } from "@/shared/lib/sameList";
import { useFormat } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { MoneyText } from "@/shared/ui/format/MoneyText";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import type { SendWhatsAppTemplateRequest, WhatsAppChatMessageResponse, WhatsAppConversationRowResponse } from "../../api/types";
import { chatsScopeQueryRoot, sendTemplate, templateOptions, type ChatsScope } from "../api/chats";
import { phoneLabel, templatePreview } from "../lib/conversation";

const variableLimit = validationConstraints.SendWhatsAppTemplateHttpRequest.variables.items.maxLength;

interface TemplateForm { templateId: string; variables: string[] }

/** Lo que el back rechaza de la plantilla va debajo de ella; lo demás, en la franja. */
const serverFields = { templateId: "templateId" } as const;
const takenOrClosed = ["WhatsApp.Conversation.TakenByOther", "WhatsApp.Conversation.ReadOnly", "WhatsApp.Conversation.ReconnectRequired"];

function numberRestrictedMessage(error: unknown, displayNumber: string, format: ReturnType<typeof useFormat>, t: ReturnType<typeof useTranslation<"whatsapp">>["t"]): string | null {
  if (!(error instanceof ApiError) || error.code !== "WhatsApp.Conversation.NumberRestricted") return null;
  const formattedNumber = phoneLabel(format, displayNumber);
  const until = error.problem.restrictedUntilUtc;
  if (typeof until === "string" && until && !format.isLoading) {
    return t("chats.template.restrictedUntil", { number: formattedNumber, date: format.formatDate(until) });
  }
  return t("chats.template.restricted", { number: formattedNumber });
}

/// «Elegir plantilla» (WA-Chats-Plantilla y M-WA-Chats-Plantilla): la plantilla con su categoría, un campo por cada
/// variable, la vista previa del cuerpo (CC03) con lo escrito en negrita y el costo estimado que calcula el back. El
/// front nunca calcula dinero: muestra `estimatedCost` con `MoneyText`. Se monta solo abierto.
export function TemplateDialog({ scope, row, name, onClose, onSent, onConflict }: {
  scope: ChatsScope;
  row: WhatsAppConversationRowResponse;
  name: string;
  onClose: () => void;
  onSent: (message: WhatsAppChatMessageResponse) => void;
  /** Otra persona lo tomó o se desconectó el número: el chat lo dice y el diálogo se cierra. */
  onConflict: (error: ApiError) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { phone } = useAppChrome();
  const restoreFocus = useRestoreFocusOnClose();
  const required = t("chats.template.required");
  const schema = useMemo(() => z.object({ templateId: z.string().min(1, required), variables: z.array(z.string().trim().min(1, required).max(variableLimit)) }), [required]);
  const form = useForm<TemplateForm>({ resolver: zodResolver(schema), defaultValues: { templateId: "", variables: [] } });
  const template = useController({ control: form.control, name: "templateId" });
  const values = useWatch({ control: form.control, name: "variables" });
  const options = useResourceOptions(templateOptions(scope, row.id));
  const selected = options.knownItems.find((option) => option.templateId === template.field.value);
  const { failure, clear, fail, close } = useDialogFailure(onClose, chatsScopeQueryRoot(scope));
  function rejected(error: unknown) {
    if (error instanceof ApiError && takenOrClosed.includes(error.code ?? "")) { onConflict(error); onClose(); return; }
    if (error instanceof ApiError && applyApiErrorToForm(error, form.setError, serverFields)) return;
    if (error instanceof ApiError && error.code === "WhatsApp.Template.NotApproved") form.setError("templateId", { type: "server", message: error.detail ?? "" });
    else fail(error);
  }

  // Si la respuesta se pierde, elegir otra plantilla o cambiar una variable es otro envío con otra clave y repetir lo mismo
  // conserva la suya (R05). El aviso al chat y el cierre salen del intento original, también desde «Reintentar».
  const action = useResourceAction<SendWhatsAppTemplateRequest>({ onError: rejected });
  const send = useIdempotentMutation(action.guarded((request, key: string) => sendTemplate(scope, row.id, request, key), (message) => { onSent(message); onClose(); }),
    { meta: action.meta, sameOperation: (previous, next) => previous.templateId === next.templateId && sameList(previous.variables, next.variables) });

  const submit = form.handleSubmit((value) => {
    send.mutate({ templateId: value.templateId, variables: value.variables.map((variable) => variable.trim()) });
  });

  // Ninguna elección se descarta en silencio (162): lo escrito en las variables de cada plantilla queda guardado mientras el
  // diálogo está abierto y vuelve si se vuelve a esa plantilla, como en «Nueva difusión». Se manda solo lo de la elegida.
  const written = useRef(new Map<string, string[]>());
  function chooseTemplate(templateId: string) {
    const previous = form.getValues("templateId");
    if (previous) written.current.set(previous, [...form.getValues("variables")]);
    const next = options.knownItems.find((option) => option.templateId === templateId);
    const kept = written.current.get(templateId) ?? [];
    template.field.onChange(templateId);
    form.setValue("variables", next ? next.variables.map((_variable, index) => kept[index] ?? "") : []);
    form.clearErrors("variables");
    clear();
  }

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{phone ? t("chats.template.titleShort") : t("chats.template.title", { name })}</DialogTitle></DialogHeader>
      <form noValidate onSubmit={(event) => { void submit(event); }} className="flex min-h-0 flex-col">
        <DialogBody className="md:grid md:grid-cols-2 md:gap-3.5">
          <div className="md:col-span-2">
            <FormField label={t("chats.template.template")} required error={form.formState.errors.templateId?.message}>
              <Picker value={template.field.value || null} remote={options.remote} placeholder={t("chats.template.choose")} describeChosen
                onChange={(templateId) => { if (templateId !== template.field.value) chooseTemplate(templateId); }}
                selectedOptions={selected ? [{ value: selected.templateId, label: selected.name, description: format.isLoading ? undefined : format.formatEnum("WhatsAppTemplateCategory", selected.category) }] : []}
                options={options.items.map((option) => ({ value: option.templateId, label: option.name,
                  description: format.isLoading ? undefined : format.formatEnum("WhatsAppTemplateCategory", option.category) }))} />
            </FormField>
          </div>
          {selected?.variables.map((label, index) => <FormField key={`${selected.templateId}-${index}`} label={label} required error={form.formState.errors.variables?.[index]?.message}>
            <Input maxLength={variableLimit} {...form.register(`variables.${index}`, { onChange: clear })} />
          </FormField>)}
          {selected ? <>
            <p aria-label={t("chats.template.preview")} className="max-w-[90%] justify-self-end rounded-[0.75rem] rounded-tr-[0.25rem] bg-[var(--marca-t)] px-3.5 py-2.5 text-[0.84375rem] leading-[1.5] text-[var(--sugerencia-tx)] whitespace-pre-wrap max-md:self-end max-md:text-[0.9375rem] md:col-span-2">
              {templatePreview(selected.body, values).map((part, index) => part.kind === "variable" ? <b key={index} className="font-bold">{part.text}</b> : <span key={index}>{part.text}</span>)}
            </p>
            <p className="-mt-1.5 text-right text-[0.78125rem] text-[var(--t3)] max-md:text-[0.84375rem] md:col-span-2">
              {selected.estimatedCost != null
                ? <>{t(selected.isApproximate ? "chats.template.estimatedCostApprox" : "chats.template.estimatedCost")}{" "}<MoneyText value={selected.estimatedCost} /></>
                : <>{t("chats.template.estimatedCost")}{" "}<span>{t("chats.template.noRate")}</span></>}
            </p>
          </> : null}
          <div className="md:col-span-2 empty:hidden">
            <FormError message={numberRestrictedMessage(failure, row.channel.displayNumber, format, t) ?? actionErrorMessage(failure, t)} />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
          <Button type="submit" pending={send.isPending} pendingLabel={t("chats.template.sending")}>{t("chats.template.send")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
