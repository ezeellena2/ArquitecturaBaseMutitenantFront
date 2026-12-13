import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/Sheet";
import type { WhatsAppChatMessageResponse } from "../../api/types";
import { assistantActionQueryKey, fetchAssistantAction, type OrganizationChatsScope } from "../api/chats";

export function AssistantActionDetails({ scope, conversationId, actionId, documentAction, phone }: {
  scope: OrganizationChatsScope;
  conversationId: string;
  actionId: string;
  documentAction?: WhatsAppChatMessageResponse["documentAction"];
  phone: boolean;
}) {
  const { t } = useTranslation("whatsapp");
  const [open, setOpen] = useState(false);
  const details = useQuery({
    queryKey: assistantActionQueryKey(scope, conversationId, actionId),
    queryFn: ({ signal }) => fetchAssistantAction(scope, conversationId, actionId, signal),
    enabled: open,
    staleTime: 0,
    meta: { silent: true },
  });
  const title = t(documentAction === "Proposed" ? "chats.assistantAction.whyProposed"
    : documentAction === "Asked" ? "chats.assistantAction.whyAsked" : "chats.assistantAction.title");
  const trigger = <button type="button" className="w-fit px-1 text-xs font-medium text-[var(--marca-tx)] underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
    {title}
  </button>;
  const action = !details.isError && !details.isFetching ? details.data : undefined;
  const documentReason = action?.documentReason;
  const documentRows = documentReason ? (["recognized", "read", "uncertain", "verified"] as const).flatMap((key) => {
    const value = documentReason[key];
    return value ? [{ key, label: t(`chats.assistantAction.document.${key}`), value, valueClassName: "whitespace-pre-wrap" }] : [];
  }) : [];
  const body = action ? <DetailGrid layout="stacked" items={[
    ...(action.assistantName ? [{ key: "assistant", label: t("chats.attention.assistant"), value: action.assistantName }] : []),
    ...(action.caseName ? [{ key: "case", label: t("chats.assistantAction.case"), value: action.caseName }] : []),
    ...(action.why ? [{ key: "why", label: t("chats.assistantAction.reason"), value: action.why, valueClassName: "whitespace-pre-wrap" }] : []),
    ...documentRows,
    ...(action.used.length > 0 ? [{ key: "used", label: t("chats.assistantAction.used"),
      value: <ul className="list-inside list-disc">{action.used.map((field, index) => <li key={`${field.formId}:${field.fieldId ?? index}`}>{field.label}</li>)}</ul> }] : []),
    ...(action.text ? [{ key: "text", label: t("chats.assistantAction.reply"), value: action.text, valueClassName: "whitespace-pre-wrap" }] : []),
  ]} /> : details.isError ? <div className="grid gap-2">
    <p role="alert">{apiErrorMessage(details.error, t)}</p>
    <Button type="button" variant="outline" size="sm" onClick={() => { void details.refetch(); }}>{t("common:actions.retry")}</Button>
  </div> : <p role="status">{t("common:states.loading")}</p>;

  if (phone) return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild>{trigger}</SheetTrigger>
    <SheetContent aria-describedby={undefined}>
      <SheetHeader><SheetTitle>{title}</SheetTitle></SheetHeader>
      {body}
      <SheetFooter><SheetClose asChild><Button type="button" variant="outline">{t("common:actions.close")}</Button></SheetClose></SheetFooter>
    </SheetContent>
  </Sheet>;

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent aria-label={title} align={documentAction === "Proposed" ? "start" : "end"}
      className="grid w-84 max-w-[calc(100vw-2rem)] gap-3 px-4 py-3">
      <h3 className="font-semibold">{title}</h3>
      {body}
    </PopoverContent>
  </Popover>;
}
