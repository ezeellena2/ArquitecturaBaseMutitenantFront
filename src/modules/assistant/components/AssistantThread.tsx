import { createContext, useContext, type ComponentType } from "react";
import { MessagePrimitive, ThreadPrimitive, useAuiState } from "@assistant-ui/react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { AssistantAttachmentSummaryResponse, AssistantMessageResponse, AssistantRouteKey } from "@/modules/assistant/api/types";
import { useModuleAssistantProposal } from "@/shared/modules/useModules";
import type { ModuleAssistantProposalProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { Sparkles, TriangleAlert } from "lucide-react";
import { AssistantMarkdown } from "./AssistantMarkdown";
import { AssistantMessageActions } from "./AssistantMessageActions";
import { resolveAssistantLink, type AssistantLinkContext } from "../lib/assistantLinks";
import { ToolStatus } from "./ToolStatus";
import type { AssistantTurnState } from "../runtime/assistantTurnState";
import { assistantStreamErrorMessage } from "../errors";
import { AssistantRetryButton } from "./AssistantRetryButton";
import { AssistantActionCard } from "./AssistantActionCard";
import { AssistantAudioMessage } from "./AssistantAudioMessage";
import { AssistantReportCard } from "./AssistantReportCard";

interface MessageContextValue {
  turn: AssistantTurnState | null;
  turnPending: boolean;
  messages: readonly AssistantMessageResponse[];
  links: AssistantLinkContext;
  canOpenLink?: (routeKey: AssistantRouteKey) => boolean;
  pending: boolean;
  /// Si quien mira puede configurar el asistente: decide el texto de lo que arregla quien paga (0064 §7).
  canConfigure: boolean;
  onDownload: (attachment: AssistantAttachmentSummaryResponse) => void;
  retry?: { messageId: string; retryAfter?: number | null; onRetry: () => void };
}
const MessageContext = createContext<(MessageContextValue & { AuthoredProposal?: ComponentType<ModuleAssistantProposalProps> }) | null>(null);
function MarkdownPart() {
  const id = useAuiState((state) => state.message.id);
  const role = useAuiState((state) => state.message.role);
  const context = useContext(MessageContext)!;
  const writing = role === "assistant" && context.turnPending && context.turn?.phase === "writing" && context.turn.start?.assistantMessageId === id;
  return <div data-cursor-state={writing ? "writing" : undefined} className="[&[data-cursor-state=writing]>div>:last-child]:after:ml-0.75 [&[data-cursor-state=writing]>div>:last-child]:after:inline-block [&[data-cursor-state=writing]>div>:last-child]:after:h-4.25 [&[data-cursor-state=writing]>div>:last-child]:after:w-2 [&[data-cursor-state=writing]>div>:last-child]:after:rounded-[2px] [&[data-cursor-state=writing]>div>:last-child]:after:bg-[var(--marca)] [&[data-cursor-state=writing]>div>:last-child]:after:align-[-0.1875rem] [&[data-cursor-state=writing]>div>:last-child]:after:content-[''] [&[data-cursor-state=writing]>div>:last-child]:after:animate-pulse motion-reduce:[&[data-cursor-state=writing]>div>:last-child]:after:animate-none"><AssistantMarkdown /></div>;
}

function Message() {
  const { t } = useTranslation("assistant");
  const id = useAuiState((state) => state.message.id);
  const role = useAuiState((state) => state.message.role);
  const status = useAuiState((state) => state.message.status);
  const context = useContext(MessageContext)!;
  const durable = context.messages.find((message) => message.id === id);
  const { AuthoredProposal } = context;
  const proposal = durable?.proposal;
  const streamError = context.turn?.start?.assistantMessageId === id ? context.turn.error : undefined;
  return <MessagePrimitive.Root className={`flex gap-3 ${role === "user" ? "ml-auto max-w-[76%] rounded-[1rem_1rem_0.25rem_1rem] bg-[var(--marca-t)] px-3.5 py-2.5" : "w-full"}`}>
    {role === "assistant" ? <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]"><Sparkles className="size-4" aria-hidden="true" /></span> : null}
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
    {role === "assistant" && context.turn?.start?.assistantMessageId === id ? <ToolStatus turn={context.turn} pending={context.turnPending} /> : null}
    <MessagePrimitive.Parts components={{ Text: MarkdownPart }} />
    {role === "user" && durable?.audio && context.links.scope.access === "business"
      ? <AssistantAudioMessage key={durable.audio.requestId} audio={durable.audio} /> : null}
    {role === "assistant" && proposal ? proposal.kind === "action" ? <AssistantActionCard proposal={proposal} />
      : AuthoredProposal && context.links.scope.access === "business" ? <AuthoredProposal proposal={proposal} /> : null : null}
    {role === "assistant" && durable?.report && context.links.scope.access === "business" ? <AssistantReportCard report={durable.report} scope={context.links.scope} /> : null}
    {durable?.attachments.map((attachment) => <Button key={attachment.id} variant="outline" onClick={() => context.onDownload(attachment)}>{attachment.fileName}</Button>)}
    {durable?.links.map((link, index) => {
      if (context.canOpenLink && !context.canOpenLink(link.routeKey)) return null;
      const target = resolveAssistantLink(link, context.links);
      return target?.to ? <Link key={index} className="text-[var(--marca-tx)] underline" to={target.to}>{t(target.labelKey)}</Link>
        : target?.organizationId ? <Button key={index} variant="link" onClick={() => context.links.onOpenOrganization?.(target.organizationId!)}>{t(target.labelKey, { name: target.organizationName })}</Button> : null;
    })}
    {status?.type === "incomplete" ? status.reason === "cancelled" ? <p role="status" className="text-sm text-[var(--t2)]">{t("status.stopped")}</p>
      : <div role="alert" className="flex items-center gap-3 rounded-lg bg-[var(--peligro-banda)] px-3 py-2 text-[var(--peligro-tx)]"><TriangleAlert className="size-4 shrink-0" aria-hidden="true" /><p className="flex-1 text-sm">{streamError ? assistantStreamErrorMessage(streamError, t, context.canConfigure) : t("status.failed")}</p>
        {context.retry?.messageId === id ? <AssistantRetryButton key={context.turn?.start?.turnId ?? id} retryAfter={context.retry.retryAfter} pending={context.pending} onRetry={context.retry.onRetry} /> : null}</div> : null}
    {role === "assistant" && status?.type !== "running" && durable?.status !== "Failed" ? <AssistantMessageActions message={durable} pending={context.pending} /> : null}
    </div>
  </MessagePrimitive.Root>;
}

export function AssistantThread(context: MessageContextValue) {
  const { t } = useTranslation("assistant");
  const { Content: AuthoredProposal } = useModuleAssistantProposal();
  return <MessageContext.Provider value={{ ...context, AuthoredProposal }}>
    <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col" role="group" aria-label={t("title")}>
      <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto p-5 md:px-8 md:py-6">
        <div className="mx-auto mt-auto flex w-full max-w-190 shrink-0 flex-col gap-6"><ThreadPrimitive.Messages components={{ Message }} />{context.turnPending && !context.turn?.start ? <ToolStatus turn={null} pending /> : null}</div>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  </MessageContext.Provider>;
}
