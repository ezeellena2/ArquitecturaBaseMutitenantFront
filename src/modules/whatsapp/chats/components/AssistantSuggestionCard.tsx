import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import type { ApiSchemas } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat, type FormatState } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { toastError } from "@/shared/ui/sonner";
import { dismissAssistantSuggestion, sendAssistantSuggestion, type OrganizationChatsScope } from "../api/chats";

type Suggestion = ApiSchemas["WhatsAppFormSuggestionResponse"];
type SuggestedValue = NonNullable<Suggestion["prefill"]>[number]["value"];

const retiredSuggestion = (error: ApiError) => error.status === 404 || error.code === "WhatsApp.Suggestion.AlreadyHandled"
  || error.code === "WhatsApp.Suggestion.ConversationChanged" || error.code === "WhatsApp.Suggestion.VersionChanged";

function displaySuggestedValue(value: SuggestedValue, format: FormatState): string {
  if (value.number != null) return format.formatDecimalText(value.number);
  if (value.date != null) return format.formatDate(value.date);
  if (value.bool != null) return format.formatBoolean(value.bool);
  return value.choiceLabel ?? value.text ?? format.formatEmpty();
}

export function AssistantSuggestionCard({ scope, conversationId, suggestion, contactName, disabledReason, onRefresh }: {
  readonly scope: OrganizationChatsScope;
  readonly conversationId: string;
  readonly suggestion: Suggestion;
  readonly contactName: string;
  readonly disabledReason?: string;
  readonly onRefresh: () => Promise<unknown>;
}) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const titleId = useId();
  const prefill = suggestion.prefill ?? [];
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [closed, setClosed] = useState(false);
  const send = useIdempotentMutation((fields: readonly string[] | undefined, key: string) =>
    sendAssistantSuggestion(scope, conversationId, suggestion.id, key, fields), {
    meta: { handlesError: true },
    sameOperation: (previous, next) => previous === next ||
      (previous != null && next != null && previous.length === next.length && previous.every((field, index) => field === next[index])),
  });
  const dismiss = useMutation({
    mutationFn: () => dismissAssistantSuggestion(scope, conversationId, suggestion.id),
    onSuccess: () => { setClosed(true); void onRefresh(); },
    onError: (error) => { toastActionError(error, t); void onRefresh(); },
  });

  if (closed) return null;
  const canSend = !disabledReason && !send.isPending && !dismiss.isPending;
  const display = (item: (typeof prefill)[number]) => displaySuggestedValue(item.value, format);
  const sendError = send.error;
  const targetChanged = sendError instanceof ApiError && retiredSuggestion(sendError);
  const restore = (next: boolean) => {
    if (send.isPending) return;
    setOpen(next);
    if (next) {
      send.reset();
      setSelected(prefill.map((item) => item.fieldId));
    }
  };

  return <Dialog open={open} onOpenChange={restore}>
    <section aria-labelledby={titleId} className="grid gap-3 rounded-md border border-[var(--borde)] bg-[var(--s2)] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p id={titleId} className="font-semibold">{t("chats.suggestion.title")}</p>
        <p className="break-words">{suggestion.name}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={send.isPending || dismiss.isPending}
          onClick={() => dismiss.mutate()}>{t("chats.suggestion.dismiss")}</Button>
        <DialogTrigger asChild><Button type="button" size="sm" disabledReason={disabledReason} disabled={send.isPending || dismiss.isPending}>
          {t("chats.suggestion.review")}
        </Button></DialogTrigger>
      </div>
    </div>
    {prefill.length > 0 ? <DetailGrid wholeLabels items={prefill.map((item) => ({ key: item.fieldId, label: item.label, value: display(item) }))} /> : null}
    </section>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{t("chats.suggestion.sendTo", { name: contactName })}</DialogTitle></DialogHeader>
        <DialogBody className="grid gap-4">
          <DetailGrid items={[{
            key: "form", label: t("chats.suggestion.form"), value: suggestion.versionNumber == null ? suggestion.name
              : t("chats.suggestion.formVersion", { name: suggestion.name, version: format.formatInteger(suggestion.versionNumber) }),
          }]} />
          {prefill.length > 0 ? <fieldset className="grid gap-2">
            <legend className="mb-2 font-medium">{t("chats.suggestion.prefilled")}</legend>
            {prefill.map((item) => <label key={item.fieldId} className="grid grid-cols-[auto_1fr] items-start gap-2">
              <Checkbox checked={selected.includes(item.fieldId)} disabled={send.isPending || targetChanged}
                onCheckedChange={(checked) => setSelected((current) => checked === true
                  ? [...current, item.fieldId] : current.filter((id) => id !== item.fieldId))} />
              <span className="grid min-w-0 gap-0.5 break-words"><span>{item.label}</span><span className="text-[var(--t2)]">{display(item)}</span></span>
            </label>)}
          </fieldset> : null}
          {sendError ? <p role="alert" className="text-[var(--peligro-tx)]">{apiErrorMessage(sendError, t)}</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={send.isPending} onClick={() => restore(false)}>{t("common:actions.cancel")}</Button>
          <Button type="button" disabled={!canSend || targetChanged} onClick={() => {
            const fields = suggestion.prefill == null ? undefined : prefill.map((item) => item.fieldId).filter((id) => selected.includes(id));
            send.mutate(fields, {
              onSuccess: () => { setOpen(false); setClosed(true); void onRefresh(); },
              onError: (error) => {
                if (!retiredSuggestion(error)) return;
                const formName = error.problem.formName;
                toastError(error.code === "WhatsApp.Suggestion.VersionChanged" && typeof formName === "string"
                  ? t("chats.suggestion.versionChanged", { name: formName }) : apiErrorMessage(error, t));
                setOpen(false);
                setClosed(true);
                void onRefresh();
              },
            });
          }}>{t("chats.suggestion.send")}</Button>
        </DialogFooter>
      </DialogContent>
  </Dialog>;
}
