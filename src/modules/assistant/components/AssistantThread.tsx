import { createContext, Suspense, useContext, type ComponentType } from "react";
import { MessagePrimitive, ThreadPrimitive, useAuiState } from "@assistant-ui/react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { AssistantAttachmentSummaryResponse, AssistantMessageResponse, AssistantRouteKey } from "@/modules/assistant/api/types";
import { useModuleAssistantProposal } from "@/shared/modules/useModules";
import type { ModuleAssistantProposalProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { Banner } from "@/shared/ui/Banner";
import { Spinner } from "@/shared/ui/Spinner";
import { Sparkles } from "lucide-react";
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
  /** Identifica la pregunta y la opción elegida aunque se repitan las etiquetas. */
  onSelectChoice?: (messageId: string, choiceId: string) => void;
  retry?: { messageId: string; retryAfter?: number | null; onRetry: () => void };
}
const MessageContext = createContext<(MessageContextValue & { AuthoredProposal?: ComponentType<ModuleAssistantProposalProps> }) | null>(null);
/// «✦ Asistente» arriba de cada respuesta (F037): dice quién habla sin sacarle ancho a la tabla o a la tarjeta de abajo.
function AnswerLabel() {
  const { t } = useTranslation("assistant");
  return <p className="flex items-center gap-1.5 text-[0.875rem] font-semibold text-[var(--marca-tx)]"><Sparkles className="size-4" aria-hidden="true" />{t("title")}</p>;
}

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
  return <MessagePrimitive.Root className={`flex min-w-0 flex-col ${role === "user" ? "ml-auto max-w-[76%] gap-1.5 rounded-[1rem_1rem_0.25rem_1rem] bg-[var(--marca-t)] px-4 py-2.5 max-md:max-w-[85%]" : "w-full gap-2"}`}>
    {role === "assistant" ? <AnswerLabel /> : null}
    {role === "assistant" && (context.turn?.start ? context.turn.start.assistantMessageId === id : durable?.status === "Generating")
      ? <ToolStatus turn={context.turn?.start ? context.turn : null} pending={context.turnPending} /> : null}
    <MessagePrimitive.Parts components={{ Text: MarkdownPart }} />
    {role === "user" && durable?.audio && context.links.scope.access === "business"
      ? <AssistantAudioMessage key={durable.audio.requestId} audio={durable.audio} /> : null}
    {role === "assistant" && proposal ? proposal.kind === "action" ? <AssistantActionCard proposal={proposal} />
      // El código de la tarjeta llega al pedirlo: sin este límite, la primera propuesta escondía el Asistente entero.
      : AuthoredProposal && context.links.scope.access === "business" ? <Suspense fallback={<Spinner className="self-start" />}><AuthoredProposal proposal={proposal} /></Suspense> : null : null}
    {role === "assistant" && durable?.report && context.links.scope.access !== "consumer" ? <AssistantReportCard report={durable.report} scope={context.links.scope} /> : null}
    {durable?.attachments.map((attachment) => <Button key={attachment.id} variant="outline" className="h-auto min-h-9 max-w-full max-md:min-h-11 self-start py-1.5 text-left whitespace-normal [overflow-wrap:anywhere]" onClick={() => context.onDownload(attachment)}>{attachment.fileName}</Button>)}
    {durable?.links.map((link, index) => {
      if (context.canOpenLink && !context.canOpenLink(link.routeKey)) return null;
      const target = resolveAssistantLink(link, context.links);
      return target?.to ? <Link key={index} className="inline-flex items-center self-start text-[0.875rem] font-semibold max-md:min-h-11 text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]" to={target.to}>{t(target.labelKey)}</Link>
        : target?.organizationId ? <Button key={index} variant="link" className="self-start max-md:min-h-11" onClick={() => context.links.onOpenOrganization?.(target.organizationId!)}>{t(target.labelKey, { name: target.organizationName })}</Button> : null;
    })}
    {role === "assistant" && durable?.sources && durable.sources.some((item) => item.path?.startsWith("/")) ? (
      <div className="mt-1 flex flex-wrap gap-2">
        {durable.sources.filter((item): item is typeof item & { path: string } => Boolean(item.path?.startsWith("/"))).slice(0, 3).map((item, index) => (
          <Link key={`${item.screen}-${index}`} to={item.path}
            className="relative inline-flex min-h-8.5 items-center gap-1.5 rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-2.5 text-[0.8125rem] font-semibold text-[var(--marca-tx)] hover:bg-[var(--marca-t)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)] max-md:min-h-10 max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.75">
            {item.label}
          </Link>
        ))}
      </div>
    ) : null}
    {role === "assistant" && context.onSelectChoice && durable?.choices && durable.choices.length > 0 && status?.type !== "running" ? (
      <div className="mt-1 flex flex-wrap gap-2">
        {durable.choices.map((item) => (
          <Button key={item.id} type="button" variant="outline" size="sm" disabled={context.pending}
            className="h-auto min-h-9.5 max-w-full whitespace-normal wrap-anywhere max-md:min-h-11" onClick={() => context.onSelectChoice?.(durable.id, item.id)}>
            {item.label}
          </Button>
        ))}
      </div>
    ) : null}
    {status?.type === "incomplete" ? status.reason === "cancelled" ? <Banner tone="warning">{t("status.stopped")}</Banner>
      : <Banner tone="danger" className="flex-wrap [&>p]:basis-48" action={context.retry?.messageId === id
        ? <AssistantRetryButton key={context.turn?.start?.turnId ?? id} retryAfter={context.retry.retryAfter} pending={context.pending} onRetry={context.retry.onRetry} /> : undefined}>
        {streamError ? assistantStreamErrorMessage(streamError, t, context.canConfigure) : t("status.failed")}</Banner> : null}
    {role === "assistant" && status?.type !== "running" && durable?.status !== "Failed" ? <AssistantMessageActions message={durable} pending={context.pending} /> : null}
  </MessagePrimitive.Root>;
}

/** Dibuja el hilo de mensajes del Asistente con adjuntos, reportes, fuentes «Ver…», opciones y estado del turno. */
export function AssistantThread(context: MessageContextValue) {
  const { t } = useTranslation("assistant");
  const { Content: AuthoredProposal } = useModuleAssistantProposal();
  // Una conversación reabierta con la respuesta en curso ya trae su mensaje: la espera se dice ahí, no en otro aparte.
  const waiting = context.turnPending && !context.turn?.start && !context.messages.some((item) => item.status === "Generating");
  return <MessageContext.Provider value={{ ...context, AuthoredProposal }}>
    <ThreadPrimitive.Root data-slot="assistant-thread" className="flex min-h-0 flex-1 flex-col" role="group" aria-label={t("title")}>
      <ThreadPrimitive.Viewport className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-4 py-5 md:px-8 md:py-6">
        <div className="flex w-full min-w-0 shrink-0 flex-col gap-6"><ThreadPrimitive.Messages components={{ Message }} />{waiting ? <div className="flex flex-col gap-2"><AnswerLabel /><ToolStatus turn={null} pending /></div> : null}</div>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  </MessageContext.Provider>;
}
