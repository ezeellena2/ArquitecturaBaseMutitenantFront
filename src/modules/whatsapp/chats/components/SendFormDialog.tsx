import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, Clock } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { applyApiErrorToForm } from "@/shared/api/formErrors";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { cn } from "@/shared/lib/utils";
import { isPast } from "@/shared/time/serverClock";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { Textarea } from "@/shared/ui/textarea";
import type {
  SendWhatsAppFormRequest,
  WhatsAppChatMessageResponse,
  WhatsAppConversationRowResponse,
  WhatsAppFormOfferProblemResponse,
  WhatsAppSendableFormResponse,
} from "../../api/types";
import { countOf } from "../../lib/values";
import {
  chatsScopeQueryRoot,
  fetchConversation,
  sendForm,
  sendableFormOptions,
  type OrganizationChatsScope,
} from "../api/chats";

const messageMaxLength = validationConstraints.SendWhatsAppFormHttpRequest.text.maxLength;

interface SendFormFields {
  definitionId: string;
  message: string;
}

const serverFields = {
  definitionId: "definitionId",
  versionId: "definitionId",
  text: "message",
} as const;

const conversationConflictCodes = [
  "WhatsApp.Conversation.TakenByOther",
  "WhatsApp.Conversation.ReadOnly",
  "WhatsApp.Conversation.ReconnectRequired",
  "WhatsApp.Conversation.PaymentRequired",
];

const offerProblemCodes = new Set([
  "Forms.Offer.TooManyOptions",
  "Forms.Offer.NoOptions",
  "Forms.Offer.TooFewOptions",
  "Forms.Offer.PresentationInvalid",
  "Forms.Offer.CatalogUnavailable",
  "Forms.Offer.RecipientDataMissing",
  "Forms.Offer.FilterUnavailable",
  "Forms.Offer.NotForCustomers",
  "WhatsApp.Flow.NotPublishedForNumber",
]);

/** Lo que dice un rechazo del envío por la oferta: el código y, con `RecipientDataMissing`, el dato que falta (E16). */
function rejectedOfferProblem(error: ApiError): WhatsAppFormOfferProblemResponse {
  const dataName = error.problem.dataName;
  return {
    code: error.code ?? "",
    fieldId: null,
    label: null,
    dataName: typeof dataName === "string" && dataName.trim() !== "" ? dataName : null,
  };
}

function problemText(
  problem: WhatsAppFormOfferProblemResponse,
  count: number | undefined,
  recipient: string,
  format: FormatState,
  t: ReturnType<typeof useTranslation<"whatsapp">>["t"],
): string {
  switch (problem.code) {
    case "Forms.Offer.RecipientDataMissing":
      return problem.dataName
        ? t("chats.sendForm.problems.recipientDataMissing", { name: recipient, data: problem.dataName })
        : t("chats.sendForm.problems.recipientDataMissingUnnamed", { name: recipient });
    case "Forms.Offer.FilterUnavailable":
      return t("chats.sendForm.problems.filterUnavailable");
    case "Forms.Offer.NotForCustomers":
      return t("chats.sendForm.problems.notForCustomers");
    case "Forms.Offer.TooManyOptions": {
      // El tope de la pregunta lo manda el back (200 en «elegir una», 20 en «elegir varias»). Solo si no llega, porque
      // responde la versión anterior (dos versiones conviven) o el envío lo rechazó, se deduce de la cantidad como antes.
      const limit = problem.maxOptions ?? ((count ?? 201) > 200 ? 200 : 20);
      return t("chats.sendForm.problems.tooManyOptions", { n: format.formatInteger(limit) });
    }
    case "Forms.Offer.NoOptions":
      return t("chats.sendForm.problems.noOptions");
    case "Forms.Offer.TooFewOptions": {
      const n = count ?? 0;
      const min = problem.minSelections ?? 2;
      return t("chats.sendForm.problems.tooFewOptions", {
        ...countOf(format, n),
        min: format.formatInteger(min),
      });
    }
    case "Forms.Offer.PresentationInvalid":
      return t("chats.sendForm.problems.presentationInvalid");
    case "Forms.Offer.CatalogUnavailable":
      return t("chats.sendForm.problems.catalogUnavailable");
    case "WhatsApp.Flow.NotPublishedForNumber":
      return t("chats.sendForm.problems.notPublishedForNumber");
    default:
      return t("chats.sendForm.problems.generic");
  }
}

function renderProblemValue(
  problem: WhatsAppFormOfferProblemResponse,
  count: number | undefined,
  recipient: string,
  format: FormatState,
  t: ReturnType<typeof useTranslation<"whatsapp">>["t"],
): ReactNode {
  return (
    <span className="flex items-start gap-1.5 text-[var(--peligro)]">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>{problemText(problem, count, recipient, format, t)}</span>
    </span>
  );
}

function buildFormDetailItems(
  selected: WhatsAppSendableFormResponse | undefined,
  extraProblem: WhatsAppFormOfferProblemResponse | null,
  windowOpenUntilUtc: string | null,
  windowClosed: boolean,
  recipient: string,
  format: FormatState,
  t: ReturnType<typeof useTranslation<"whatsapp">>["t"],
): DetailGridItem[] {
  const items: DetailGridItem[] = [];
  if (selected) {
    items.push(
      { key: "version", label: t("chats.sendForm.version"), value: format.formatInteger(selected.versionNumber) },
      { key: "questions", label: t("chats.sendForm.questions"), value: format.formatInteger(selected.questionCount) },
    );
    const problems = extraProblem ? [...selected.offerProblems, extraProblem] : selected.offerProblems;
    const problemByField = new Map<string, WhatsAppFormOfferProblemResponse>();
    for (const problem of problems) {
      if (problem.fieldId) problemByField.set(problem.fieldId, problem);
    }
    const renderedFields = new Set<string>();
    for (const oc of selected.optionCounts) {
      renderedFields.add(oc.fieldId);
      const problem = problemByField.get(oc.fieldId);
      items.push({
        key: `field-${oc.fieldId}`,
        label: problem?.label ?? oc.label,
        value: problem
          ? renderProblemValue(problem, oc.count, recipient, format, t)
          : t("chats.sendForm.optionsCount", countOf(format, oc.count)),
      });
    }
    problems.forEach((problem, index) => {
      if (problem.fieldId && renderedFields.has(problem.fieldId)) return;
      if (problem.fieldId) renderedFields.add(problem.fieldId);
      items.push({
        key: problem.fieldId ? `field-${problem.fieldId}` : `channel-problem-${index}`,
        label: problem.fieldId ? (problem.label ?? t("chats.sendForm.form")) : t("chats.sendForm.inWhatsApp"),
        value: renderProblemValue(problem, undefined, recipient, format, t),
      });
    });
  }
  if (!windowClosed && windowOpenUntilUtc) {
    items.push({
      key: "send-until",
      label: t("chats.sendForm.sendUntil"),
      value: format.formatDateTime(windowOpenUntilUtc),
    });
  }
  return items;
}

export function SendFormDialog({
  scope,
  row,
  name,
  existingMessages,
  initialCulture,
  returnFocusTo,
  onClose,
  onSent,
  onConflict,
}: {
  readonly scope: OrganizationChatsScope;
  readonly row: WhatsAppConversationRowResponse;
  readonly name: string;
  readonly existingMessages: readonly WhatsAppChatMessageResponse[];
  readonly initialCulture?: string;
  readonly returnFocusTo?: HTMLElement | null;
  readonly onClose: () => void;
  readonly onSent: () => void;
  readonly onConflict: (error: ApiError) => void;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const { phone } = useAppChrome();
  const queryClient = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);

  const isEnglishRecipient = (initialCulture ?? "").toLowerCase().startsWith("en");
  const defaultUnselected = t(isEnglishRecipient ? "chats.sendForm.defaultUnselectedEn" : "chats.sendForm.defaultUnselectedEs");
  const defaultForForm = (formName: string) =>
    t(isEnglishRecipient ? "chats.sendForm.defaultSelectedEn" : "chats.sendForm.defaultSelectedEs", { name: formName });

  const formRequired = t("chats.template.required");
  const messageRequired = t("chats.sendForm.messageRequired");
  const messageTooLong = format.isLoading
    ? ""
    : t("chats.sendForm.messageTooLong", { max: format.formatInteger(messageMaxLength) });

  const schema = useMemo(
    () =>
      z.object({
        definitionId: z.string().min(1, formRequired),
        message: z.string().max(messageMaxLength, messageTooLong).trim().min(1, messageRequired),
      }),
    [formRequired, messageRequired, messageTooLong],
  );

  const form = useForm<SendFormFields>({
    resolver: zodResolver(schema),
    defaultValues: { definitionId: "", message: defaultUnselected },
  });

  const definition = useController({ control: form.control, name: "definitionId" });
  const messageValue = useWatch({ control: form.control, name: "message" });

  const [editedByOperator, setEditedByOperator] = useState(false);
  const [unresolvedAttempt, setUnresolvedAttempt] = useState(false);
  const [recheckingAfterCut, setRecheckingAfterCut] = useState(false);
  const [windowClosedDuringOpen, setWindowClosedDuringOpen] = useState(false);
  const [unavailable, setUnavailable] = useState<{ definitionId: string; versionId: string; name: string } | null>(null);
  const [rejectedProblem, setRejectedProblem] = useState<WhatsAppFormOfferProblemResponse | null>(null);
  const [confirmingLeave, setConfirmingLeave] = useState(false);

  const knownMessageIdsRef = useRef<ReadonlySet<string>>(new Set(existingMessages.map((m) => m.id)));

  const options = useResourceOptions(sendableFormOptions(scope, row.id));
  const selectedRow = options.items.find((item) => item.definitionId === definition.field.value)
    ?? options.knownItems.find((item) => item.definitionId === definition.field.value);
  const selected = selectedRow?.appOnly === true ? undefined : selectedRow;
  // Un formulario que dejó de estar disponible vuelve a poder mandarse si la lista releída de la búsqueda actual trae otra versión
  // vigente (se publicó de nuevo con el diálogo abierto): se manda esa, la que dice «Versión». Una versión que quedó en la caché de
  // otra búsqueda no lo habilita.
  const current = options.items.find((item) => item.definitionId === definition.field.value);
  const unavailableFormName =
    unavailable
    && unavailable.definitionId === definition.field.value
    && ((current?.appOnly === true ? undefined : current?.versionId) ?? unavailable.versionId) === unavailable.versionId
      ? unavailable.name
      : null;

  const { failure, clear, fail, close, closeSucceeded } = useDialogFailure(
    () => onClose(),
    chatsScopeQueryRoot(scope),
  );

  // O54: la guarda cuenta solo el mensaje editado por el operador o un intento sin resolver, nunca el formulario elegido.
  const isDirty = editedByOperator || unresolvedAttempt;
  useUnsavedChangesGuard(isDirty);

  const windowClosed = windowClosedDuringOpen || !row.windowOpenUntilUtc || isPast(row.windowOpenUntilUtc);

  async function handleSendError(error: ApiError, request: SendWhatsAppFormRequest) {
    if (error.isNetworkError) {
      setRecheckingAfterCut(true);
      try {
        const fresh = await fetchConversation(scope, row.id, { page: 1, pageSize: 20 });
        void queryClient.invalidateQueries({ queryKey: chatsScopeQueryRoot(scope) });
        const outgoing = fresh.messages.items.filter(
          (item) => item.direction === "Outbound" && !knownMessageIdsRef.current.has(item.id),
        );
        // El pedido de ubicación no expone una identidad del intento. Si aparece, otra tarjeta de formulario no lo confirma.
        const arrived = !outgoing.some((item) => item.kind === "LocationRequest")
          && outgoing.some((item) => item.kind === "Form");
        if (arrived) {
          setUnresolvedAttempt(false);
          onSent();
          closeSucceeded();
          return;
        }
      } catch {
        // Si la relectura también falla por red, mantenemos el diálogo con la misma Idempotency-Key.
      } finally {
        setRecheckingAfterCut(false);
      }
      setUnresolvedAttempt(true);
      fail(error);
      return;
    }

    setUnresolvedAttempt(false);
    if (conversationConflictCodes.includes(error.code ?? "")) {
      onConflict(error);
      close();
      return;
    }
    if (error.code === "WhatsApp.Conversation.WindowClosed") {
      setWindowClosedDuringOpen(true);
      void queryClient.invalidateQueries({ queryKey: chatsScopeQueryRoot(scope) });
      return;
    }
    if (error.code === "WhatsApp.Chat.FormUnavailable") {
      // Se marca el que se mandó, no el elegido ahora: la persona pudo cambiarlo mientras se enviaba.
      if (request.definitionId && request.versionId) {
        const name = options.knownItems.find((item) => item.definitionId === request.definitionId)?.name ?? "";
        setUnavailable({ definitionId: request.definitionId, versionId: request.versionId, name });
      }
      void options.refetch();
      return;
    }
    if (error.code && offerProblemCodes.has(error.code)) {
      setRejectedProblem(rejectedOfferProblem(error));
      return;
    }
    if (applyApiErrorToForm(error, form.setError, serverFields)) return;
    // Con `handlesError` el aviso global no corre: la pérdida de permiso vuelve a leer la pantalla acá, y todo error se dice
    // abajo, en el diálogo (red, 5xx y 429 también).
    if (isPermissionLossError(error)) void queryClient.invalidateQueries();
    fail(error);
  }

  const action = useResourceAction<SendWhatsAppFormRequest>({
    onError: (error, request) => {
      void handleSendError(error, request);
    },
  });

  const send = useIdempotentMutation(
    action.guarded(
      (request, key: string) => sendForm(scope, row.id, request, key),
      () => {
        setUnresolvedAttempt(false);
        onSent();
        closeSucceeded();
      },
    ),
    {
      meta: { ...action.meta, handlesError: true },
      sameOperation: (previous, next) =>
        previous.definitionId === next.definitionId
        && previous.versionId === next.versionId
        && previous.text === next.text,
    },
  );

  function chooseForm(definitionId: string) {
    const chosen = options.knownItems.find((item) => item.definitionId === definitionId);
    if (definitionId === definition.field.value || chosen?.appOnly === true) return;
    definition.field.onChange(definitionId);
    form.clearErrors("definitionId");
    setUnavailable(null);
    setRejectedProblem(null);
    setUnresolvedAttempt(false);
    clear();
    // Decisión 165: propone «Completá el formulario «{nombre}».» sin pisar lo que escribió el operador.
    if (chosen && !editedByOperator) {
      form.setValue("message", defaultForForm(chosen.name), { shouldValidate: false });
      form.clearErrors("message");
    }
  }

  const busy = send.isPending || recheckingAfterCut;
  const firstOfferProblem = selected
    ? (selected.offerProblems[0] ?? rejectedProblem ?? undefined)
    : undefined;
  const firstProblemCount = firstOfferProblem?.fieldId
    ? selected?.optionCounts.find((oc) => oc.fieldId === firstOfferProblem.fieldId)?.count
    : undefined;
  const preparingOptions = Boolean(selected && options.isFetching && !busy);
  const submitDisabledReason = windowClosed
    ? t("chats.sendForm.windowClosedNotice")
    : selectedRow?.appOnly === true ? t("chats.sendForm.appOnly")
      : unavailableFormName !== null
      ? t("chats.sendForm.formUnavailable", { form: unavailableFormName || selected?.name || "", name })
      : preparingOptions
        ? t("chats.sendForm.preparingOptions")
        : firstOfferProblem && !format.isLoading
          ? problemText(firstOfferProblem, firstProblemCount, name, format, t)
          : undefined;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    void form.handleSubmit((values) => {
      if (!selected || submitDisabledReason !== undefined) return;
      knownMessageIdsRef.current = new Set(existingMessages.map((m) => m.id));
      clear();
      send.mutate({
        definitionId: selected.definitionId,
        versionId: selected.versionId,
        text: editedByOperator ? values.message.trim() : null,
      });
    })(event);
  }

  function requestClose() {
    if (busy) return;
    if (isDirty) {
      setConfirmingLeave(true);
      return;
    }
    close();
  }

  const formFieldError = unavailableFormName !== null
    ? t("chats.sendForm.formUnavailable", { form: unavailableFormName || selected?.name || "", name })
    : form.formState.errors.definitionId?.message;

  const detailItems = format.isLoading
    ? []
    : buildFormDetailItems(
        unavailableFormName !== null ? undefined : selected,
        rejectedProblem,
        row.windowOpenUntilUtc ?? null,
        windowClosed,
        name,
        format,
        t,
      );

  // Decisión 269: el tope de 1024 se muestra al llegar.
  const showLengthCounter = !format.isLoading && messageValue.length >= messageMaxLength;
  const lengthCounter = showLengthCounter ? (
    <small
      className={cn(
        "shrink-0 text-[0.71875rem] tabular-nums",
        messageValue.length > messageMaxLength ? "text-[var(--peligro)]" : "text-[var(--t3)]",
      )}
    >
      {`${format.formatInteger(messageValue.length)}/${format.formatInteger(messageMaxLength)}`}
    </small>
  ) : undefined;

  if (confirmingLeave) {
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (!open) setConfirmingLeave(false);
        }}
        title={t("chats.sendForm.leaveConfirm.title")}
        description={t(
          unresolvedAttempt
            ? "chats.sendForm.leaveConfirm.descriptionUnresolved"
            : "chats.sendForm.leaveConfirm.description",
        )}
        cancelLabel={t("chats.sendForm.leaveConfirm.stay")}
        confirmLabel={t("chats.sendForm.leaveConfirm.leave")}
        onConfirm={() => {
          setConfirmingLeave(false);
          close();
        }}
        returnFocusTo={returnFocusTo}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) requestClose(); }}>
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        <DialogHeader>
          <DialogTitle>
            {phone ? t("chats.sendForm.titleShort") : t("chats.sendForm.title", { name })}
          </DialogTitle>
          {phone ? (
            <span className="text-[0.8125rem] text-[var(--t2)]">
              {t("chats.sendForm.subtitlePhone", { name })}
            </span>
          ) : null}
        </DialogHeader>
        <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-col">
          <DialogBody>
            <FormField label={t("chats.sendForm.form")} required error={formFieldError}>
              <Picker
                value={definition.field.value || null}
                remote={options.remote}
                placeholder={t("chats.sendForm.choose")}
                onChange={chooseForm}
                selectedOptions={selected ? [{ value: selected.definitionId, label: selected.name }] : []}
                options={options.items.map((item) => ({
                  value: item.definitionId, label: item.name,
                  disabledReason: item.appOnly === true ? t("chats.sendForm.appOnly") : undefined,
                }))}
              />
            </FormField>

            {detailItems.length > 0 ? <DetailGrid phone={phone} items={detailItems} /> : null}

            {preparingOptions ? (
              <div role="status" className="flex items-center gap-2 text-[0.8125rem] text-[var(--t2)]">
                <Clock aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
                <span>{t("chats.sendForm.preparingOptions")}</span>
              </div>
            ) : null}

            <FormField
              label={t("chats.sendForm.message")}
              required
              aside={lengthCounter}
              error={form.formState.errors.message?.message}
            >
              <Textarea
                rows={3}
                maxLength={messageMaxLength}
                {...form.register("message", {
                  onChange: () => {
                    setEditedByOperator(true);
                    setUnresolvedAttempt(false);
                    clear();
                  },
                })}
              />
            </FormField>

            {windowClosed ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-[0.375rem] border border-[var(--borde)] border-l-[3px] border-l-[var(--alerta)] bg-[var(--superficie)] px-3 py-2 text-[0.8125rem] text-[var(--t1)]"
              >
                <Clock aria-hidden="true" className="size-4 shrink-0 text-[var(--alerta)]" />
                <span>{t("chats.sendForm.windowClosedNotice")}</span>
              </div>
            ) : null}

            <div className="empty:hidden">
              <FormError message={failure === undefined ? null : apiErrorMessage(failure, t)} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={requestClose}>
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabledReason={submitDisabledReason}
              pending={busy}
              pendingLabel={t("chats.sendForm.sending")}
            >
              {t("chats.sendForm.button")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
