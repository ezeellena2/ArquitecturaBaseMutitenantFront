import { Building2, ChartColumn, Fingerprint, History, KeyRound, Mail, MessagesSquare, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantRuntimeProvider, MessageNotSentError, SuggestionPrimitive, ThreadPrimitive, useExternalStoreRuntime, type ThreadMessageLike } from "@assistant-ui/react";
import type { AssistantStateResponse } from "@/modules/assistant/api/types";
import type { AssistantScope } from "../api/assistant";

const keys = {
  business: ["active_users", "expired_invitations", "owners", "recent_changes"],
  platform: ["pending_organizations", "pending_recoveries", "today_security", "assistant_usage"],
  consumer: ["my_organizations", "my_signin", "my_messages"],
} as const;

const queryIcons = new Map<string, LucideIcon>([
  ["active_users", Users], ["expired_invitations", Mail], ["owners", KeyRound], ["recent_changes", History],
  ["pending_organizations", Building2], ["pending_recoveries", ShieldCheck], ["today_security", Fingerprint],
  ["assistant_usage", ChartColumn], ["my_organizations", Building2], ["my_signin", Fingerprint], ["my_messages", MessagesSquare],
]);

export function QuickQueries({ scope, queries, disabled, onSelect }: {
  scope: AssistantScope; queries: AssistantStateResponse["quickQueries"]; disabled: boolean; onSelect: (key: string) => void;
}) {
  const { t } = useTranslation("assistant");
  const allowed = queries.filter(({ key }) => (keys[scope.access] as readonly string[]).includes(key));
  // Las sugerencias despachan claves del endpoint fijo; no son consultas al
  // proveedor ni consumen el borrador o los adjuntos de la caja principal.
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({ messages: [], convertMessage: (message) => message, isSendDisabled: disabled,
    suggestions: allowed.map(({ key }) => ({ prompt: key, title: t(`quick.${key}`) })),
    onNew: async (message) => {
      const key = message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
      if (disabled || !allowed.some((item) => item.key === key)) throw new MessageNotSentError();
      onSelect(key);
    },
  });
  return <AssistantRuntimeProvider runtime={runtime}><div className="grid w-full min-w-0 grid-cols-1 gap-2 xl:grid-cols-2">
    <ThreadPrimitive.Suggestions>{({ suggestion }) => {
      const Icon = queryIcons.get(suggestion.prompt) ?? MessagesSquare;
      return <SuggestionPrimitive.Trigger send clearComposer={false} asChild><button type="button" disabled={disabled}
        className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-[var(--borde)] bg-[var(--superficie)] px-3.5 py-2 text-left text-sm font-medium text-[var(--t1)] hover:border-[var(--marca)] hover:bg-[var(--marca-t)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] disabled:opacity-50">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--marca-tx)]" />
        <span className="min-w-0 wrap-anywhere"><SuggestionPrimitive.Title /></span>
      </button></SuggestionPrimitive.Trigger>;
    }}</ThreadPrimitive.Suggestions>
  </div></AssistantRuntimeProvider>;
}
