/** Comparte el espacio de conversación del Asistente entre el Inicio y el panel lateral (hilo, caja, audio, avisos y topes). */
import { Trans, useTranslation } from "react-i18next";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AssistantAuthoringKind } from "@/modules/assistant/api/types";
import { Link, useLocation } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage, isRateLimitError } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { formatWait } from "@/shared/format/countdown";
import { Banner } from "@/shared/ui/Banner";
import { FormError } from "@/shared/ui/FormError";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { cn } from "@/shared/lib/utils";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { RowActions } from "@/shared/ui/RowActions";
import { Info, Mic, PanelLeft, PanelLeftClose, Sparkles, SquarePen } from "lucide-react";
import { NumberText } from "@/shared/ui/format/NumberText";
import { AssistantNotice } from "./AssistantNotice";
import { AssistantThread } from "./AssistantThread";
import { AttachmentComposer } from "./AttachmentComposer";
import { AudioRecorder } from "./AudioRecorder";
import { AssistantAudioMessage } from "./AssistantAudioMessage";
import { audioRecordingType, type DraftAudio } from "../lib/audioRecording";
import { isAllowedAssistantFile, isAuthoringAttachment, validateAssistantFiles } from "../lib/assistantFiles";
import { ConversationList } from "./ConversationList";
import { ConversationDialog } from "./ConversationDialog";
import { LimitReached, LimitReachedText } from "./LimitReached";
import { NotConfigured } from "./NotConfigured";
import { QuickQueries, QuickQuery } from "./QuickQueries";
import { assistantStreamErrorMessage, canRetryAssistantFailure, isUnavailableConversation } from "../errors";
import { assistantConversationTitle } from "../lib/conversationTitle";
import type { AssistantHomeProps } from "../pages/assistantHomeProps";
import type { AssistantStateResponse } from "../api/types";
import type { useAssistantSession } from "../hooks/useAssistantSession";

export interface AssistantWorkspacePanel {
  readonly onClose: () => void;
  readonly topSlot?: ReactNode;
  readonly emptyState: (disabled: boolean) => ReactNode;
}

export function AssistantWorkspace({ props, session, state, panel }: {
  props: AssistantHomeProps;
  session: ReturnType<typeof useAssistantSession>;
  state: AssistantStateResponse;
  panel?: AssistantWorkspacePanel;
}) {
  const { t } = useTranslation("assistant");
  const { scope, format, phone, selectedId, blockedCode: code, configured, openConversation, generation, collapsed, setCollapsed, historyOpen, setHistoryOpen, retentionOpen, setRetentionOpen, phoneActions, setPhoneActions, historyTrigger, restoreHistory, restoreRetention, restoreActions, dialog, dialogPending, files, fileError, fileErrorId, invalidFiles, hasAttachmentError, uploadingId, operations, runtime, select, quick, actions, download, retryFailed, acceptNotice, confirmDialog, closeDialog, setFileError, prepareAuthoring, clearAuthoring, currentAuthoringKind } = session;
  const location = useLocation();
  const prefilled = useRef<string | undefined>(undefined);
  const [recorded, setRecorded] = useState<{ generation: number; audio: DraftAudio; authoringKind?: AssistantAuthoringKind }>();
  const recordingIntent = useRef<{ generation: number; kind?: AssistantAuthoringKind } | undefined>(undefined);
  const [recordingGeneration, setRecordingGeneration] = useState<number>();
  const audio = scope.access === "business" && state.audioRecording && recorded?.generation === generation ? recorded.audio : undefined;
  const personal = scope.access === "consumer";
  const capabilitiesPath = personal ? "/asistente/capacidades" : scope.access === "platform" ? "/plataforma/asistente/capacidades" : "/org/asistente/capacidades";
  const monthlyResetFromError = [operations.error, runtime.error]
    .find((item): item is ApiError => item instanceof ApiError && item.code === "Assistant.Limit.PersonalMonthlyReached")
    ?.problem.monthlyResetAtUtc;
  const limitState = typeof monthlyResetFromError === "string" ? { ...state, monthlyResetAtUtc: monthlyResetFromError } : state;
  const monthly = state.monthlyBudgetProgress?.status === "LimitReached" || state.monthlyLimitReached
    || code === "Assistant.Limit.MonthlyReached" || code === "Assistant.Limit.PersonalMonthlyReached";
  const limited = state.remainingMessages === 0 || code === "Assistant.Limit.DailyReached" || monthly;
  const readOnlyDeleted = !!selectedId && runtime.detail.data?.conversation.hasDeletedAccount === true;
  const notice = configured && (!state.noticeAccepted || code === "Assistant.Notice.AcceptanceRequired");
  const busy = operations.pending || runtime.isPending;
  const recordingType = scope.access === "business" ? audioRecordingType(state.audioRecording) : undefined;
  const recordingBusy = !!recordingType && recordingGeneration === generation;
  const navigation: unknown = location.state;
  const prefill = navigation && typeof navigation === "object" && "authoringPrompt" in navigation
    ? navigation.authoringPrompt : null;
  const prefillKind = navigation && typeof navigation === "object" && "authoringKind" in navigation
    ? navigation.authoringKind : null;
  useEffect(() => {
    if (!session.canAuthor || !configured || notice || prefilled.current === location.key || typeof prefill !== "string" || !prefill.trim()) return;
    prefilled.current = location.key;
    const input = runtime.runtime.thread.composer;
    if (input.getState().text.trim()) return;
    if (prefillKind === "Form" || prefillKind === "Catalog") prepareAuthoring(prefill, prefillKind);
    else input.setText(prefill);
  }, [configured, location.key, notice, prefill, prefillKind, prepareAuthoring, runtime.runtime, session.canAuthor]);
  const actionError = actionErrorMessage(operations.error, t);
  // P2 (E9, Asistente-Org «Demasiadas consultas seguidas»): el aviso va arriba de la caja con la cuenta, porque mandar es un
  // ícono; lo escrito queda y mandar vuelve a mano cuando termina.
  const rateLimit = [operations.error, runtime.error].find(isRateLimitError) ?? null;
  const limit = useRetryAfterOf(rateLimit);
  const limitNotice = limit.isRunning ? <FormError tone="warning" message={t("rateLimited", { time: formatWait(limit.seconds, t) })} /> : null;
  const runtimeError = runtime.error && "code" in runtime.error && !runtime.blockedCode && !isRateLimitError(runtime.error)
    ? runtime.error.code === "Assistant.QuickQuery.NotAvailable" && runtime.turn?.request.choice
      ? t("streamErrors.accessRevoked")
      : runtime.error instanceof ApiError ? apiErrorMessage(runtime.error, t)
      : runtime.turn?.start ? null : assistantStreamErrorMessage(runtime.error, t, state.canConfigure) : null;
  const canViewUsage = scope.access === "business" ? props.hasPermission("assistant.configure") : scope.access === "platform" && props.hasPermission("platform.assistant.read");
  const restoreToggle = useRef(false);
  const toggleLabel = t(collapsed ? "history.show" : "history.hide");
  const historyToggle = <Button type="button" variant="icon" size="icon" className="size-9"
    ref={(node) => {
      if (node && restoreToggle.current) {
        restoreToggle.current = false;
        node.focus();
      }
    }}
    aria-label={toggleLabel} title={toggleLabel} aria-expanded={!collapsed}
    onClick={() => { restoreToggle.current = true; setCollapsed(!collapsed); }}>
    {collapsed ? <PanelLeft className="size-4.5" aria-hidden="true" /> : <PanelLeftClose className="size-4.5" aria-hidden="true" />}
  </Button>;
  const history = <ConversationList toggle={phone ? undefined : historyToggle} scope={scope} lifetime={runtime.account} enabled={operations.active && state.noticeAccepted && code !== "Assistant.Notice.AcceptanceRequired"} selectedId={selectedId} retentionDays={state.retentionDays} onNew={() => select(null)} onSelect={select} actions={actions}
    onRetentionInfo={() => { setHistoryOpen(false); setRetentionOpen(true); }}
    onActions={phone ? (conversation) => { setHistoryOpen(false); setPhoneActions({ title: assistantConversationTitle(conversation, t), items: actions(conversation) }); } : undefined} />;
  const editingProposal = !!selectedId && runtime.messages.some(({ proposal }) => proposal &&
    (proposal.kind === "action" ? !phone : proposal.state === "new"));
  const placeholder = editingProposal ? t("composer.proposalPlaceholder") : phone || panel ? t("composer.phonePlaceholder")
    : t(`composer.${scope.access}Placeholder`, { organization: props.organizationName ?? t("composer.organization") });
  const unavailable = !configured || limited || notice || !!selectedId && !runtime.canSend && !runtime.isPending;
  const composer = <AttachmentComposer key={generation} limits={state} files={files} errorId={hasAttachmentError ? fileErrorId : undefined}
    placeholder={placeholder} unavailable={unavailable} sendBlocked={limit.isRunning || recordingBusy} pending={busy} canStop={runtime.canStop}
    uploadingId={uploadingId} allowAuthoring={session.canAuthor}
    audioControls={!audio && recordingType && state.audioRecording ? <AudioRecorder
      mimeType={recordingType} maxBytes={state.audioRecording.maxBytes} disabled={unavailable || busy || files.length > 0}
      onBusyChange={(active) => setRecordingGeneration((current) => active ? generation : current === generation ? undefined : current)}
      onStart={() => { recordingIntent.current = { generation, kind: currentAuthoringKind() }; }}
      onReady={(recording) => {
        const kind = recordingIntent.current?.generation === generation ? recordingIntent.current.kind : undefined;
        setRecorded({ generation, audio: recording, authoringKind: kind });
      }} onError={setFileError} /> : undefined}
    blockAttachments={recordingBusy}
    audioDraft={audio ? <div className="flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl bg-[var(--marca-t)] p-3">
      <Mic aria-hidden="true" className="size-4.5 shrink-0 text-[var(--marca-tx)]" />
      <div className="flex min-w-48 flex-1 flex-col gap-1">
        <span className="text-[0.8125rem] font-medium text-[var(--t2)]">{t("audio.transcript")}</span>
        <AssistantAudioMessage key={audio.requestId} audio={audio} focusOnPlay />
      </div>
      <Button type="button" variant="outline" size="sm" className="max-md:min-h-11" disabled={busy} onClick={() => setRecorded(undefined)}>{t("audio.remove")}</Button>
    </div> : undefined}
    onWrite={session.rememberText}
    onClearDraft={clearAuthoring}
    onSendAudio={audio ? () => { void session.sendAudio(audio.requestId, recorded?.authoringKind).then((sent) => {
      if (sent) setRecorded((current) => current?.audio.requestId === audio.requestId ? undefined : current);
    }); } : undefined}
    onFiles={(chosen) => {
      const issue = validateAssistantFiles(chosen, files.length, state, session.canAuthor,
        files.some((item) => isAuthoringAttachment(item.file)));
      // El exceso permitido queda local para corregirlo; no admite un MIME
      // rechazado que la prioridad tooLarge de la validación de lote ocultó.
      const retainOversized = issue === "tooLarge" && chosen.every((file) => isAllowedAssistantFile(file, session.canAuthor));
      setFileError(issue && !retainOversized ? t(`attachments.${issue}`, { count: state.maxAttachments, maxFiles: format.formatInteger(state.maxAttachments), size: format.formatFileSize(state.maxAttachmentBytes) }) : null);
      if (!issue || retainOversized) for (const file of chosen) void runtime.runtime.thread.composer.addAttachment(file).catch(() => undefined);
    }}
    onStop={() => { void runtime.stop().catch(() => undefined); }} />
  const attachmentError = hasAttachmentError ? <FormError id={fileErrorId} message={<>{fileError ? <span className="block">{typeof fileError === "string" ? fileError
    : <LimitReachedText monthly={fileError.limit === "monthly"} organizationName={props.organizationName} inOrganization={scope.access === "business"} personal={personal}
      state={fileError.limit === "daily" ? { ...state, dailyLimit: fileError.dailyLimit ?? state.dailyLimit, dailyResetAtUtc: fileError.dailyResetAtUtc ?? state.dailyResetAtUtc }
        : fileError.monthlyResetAtUtc !== undefined ? { ...state, monthlyResetAtUtc: fileError.monthlyResetAtUtc } : state} />}</span> : null}{invalidFiles.map(({ id, file }) =>
    <span key={id} id={`${fileErrorId}-${id}`} className="block">{t("attachments.tooLargeNamed", { name: file.name, size: format.formatFileSize(state.maxAttachmentBytes) })}</span>)}</>} /> : null;
  const remaining = state.remainingMessages != null && state.remainingMessages > 0 && state.remainingMessages <= 10
    ? <Trans ns="assistant" i18nKey="limit.remaining" count={state.remainingMessages} components={{ remaining: <NumberText value={state.remainingMessages} /> }} /> : null;
  // «Conversación no disponible» (0064 §6): esta versión no la puede leer; se dice en el hilo, sin la caja, y se borra desde su ⋮.
  const unreadable = !!selectedId && isUnavailableConversation(runtime.detail.error);
  const prompts: { label: string; kind: AssistantAuthoringKind }[] = session.canAuthor ? [
    ...(props.hasPermission("forms.manage") ? [{ label: t("authoring.formPrompt"), kind: "Form" as const }] : []),
    ...(props.hasPermission("formcatalogs.manage") ? [{ label: t("authoring.catalogPrompt"), kind: "Catalog" as const }] : []),
  ] : [];
  const limitReached = limited ? <LimitReached organizationName={props.organizationName} inOrganization={scope.access === "business"} personal={personal}
    monthly={monthly} state={limitState} onUsage={canViewUsage ? props.onUsage : undefined} /> : null;
  // V7F: sin una conversación abierta, el Inicio es la tarjeta del Asistente con lo demás debajo; con una, la tarjeta toma
  // todo el alto y el hilo se desplaza adentro. La caja de escribir vive en el pie de la tarjeta en los dos casos.
  const conversing = configured && !!selectedId;
  const bar = <div className="flex min-h-13 shrink-0 items-center gap-1 border-b border-[var(--borde)] px-2 md:px-3">
    {phone ? <button ref={historyTrigger} type="button" onClick={() => setHistoryOpen(true)}
      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left text-[0.9375rem] font-semibold text-[var(--t2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
      <PanelLeft className="size-5 shrink-0 text-[var(--marca-tx)]" aria-hidden="true" />{t("history.title")}
    </button> : <>
      {collapsed ? historyToggle : null}
      <h2 className="min-w-0 flex-1 px-2 text-[0.9375rem] font-semibold">{t("title")}</h2>
    </>}
    {phone || collapsed ? <AppIconButton label={t("history.new")} className="text-[var(--marca-tx)] md:size-9" onClick={() => select(null)}><SquarePen className="size-5" aria-hidden="true" /></AppIconButton> : null}
    {openConversation ? <RowActions label={t("history.currentActions")} title={assistantConversationTitle(openConversation, t)} actions={actions(openConversation)} /> : null}
  </div>;
  const welcomeContext = scope.access === "platform" ? t("common:navigation.platform") : props.organizationName;
  const welcome = <div className={cn("flex min-w-0 flex-col gap-4 px-4 pt-8 md:px-5", phone && "min-h-0 flex-1 overflow-auto pb-4", limited && !phone && "pb-5")}>
    <div className="flex items-center justify-center gap-3.5 max-md:flex-col max-md:text-center">
      <span className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><Sparkles className="size-6" aria-hidden="true" /></span>
      <div className="min-w-0">
        {welcomeContext ? <p className="text-[0.8125rem] text-[var(--t2)] [overflow-wrap:anywhere]">{welcomeContext}</p> : null}
        <h2 className="text-[1.5rem] leading-tight font-bold tracking-[-0.02em]">{t("welcome")}</h2>
      </div>
    </div>
    {props.welcome}
    {limitReached ?? (remaining ? <Banner tone="info">{remaining}</Banner> : null)}
    <QuickQueries scope={scope} queries={state.quickQueries} disabled={busy || notice} onSelect={quick}>
      {!notice && !limited ? prompts.map(({ label, kind }) => <QuickQuery key={kind} icon={Sparkles} disabled={busy} onClick={() => prepareAuthoring(label, kind)}>{label}</QuickQuery>) : null}
    </QuickQueries>
    {phone ? props.children : null}
  </div>;
  const body = !configured ? <div className={phone ? "min-h-0 flex-1 overflow-auto" : undefined}><NotConfigured canConfigure={state.canConfigure} onConfigure={props.onConfigure} />{phone ? props.children : null}</div>
    : unreadable ? <div role="alert" className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-auto p-7 text-center">
      <span className="flex size-13 items-center justify-center rounded-2xl bg-[var(--s2)] text-[var(--t3)]"><Sparkles className="size-6" aria-hidden="true" /></span>
      <strong className="max-w-100 text-[1.0625rem] font-semibold text-balance">{t("history.unavailableBody")}</strong>
    </div>
    : selectedId ? <>
      {readOnlyDeleted ? <div className="w-full min-w-0 shrink-0 px-4 pt-4 md:px-5"><Banner tone="info">{t("history.deletedAccountNotice")}</Banner></div> : null}
      <AssistantThread turn={runtime.turn} turnPending={runtime.isPending} messages={runtime.messages} links={{ scope, hasPermission: props.hasPermission, organizationIds: props.organizationIds, organizationNames: props.organizationNames, onOpenOrganization: props.onOpenOrganization }} canOpenLink={props.canOpenLink} pending={busy} canConfigure={state.canConfigure}
        onDownload={download} onSelectChoice={scope.access === "business" && !readOnlyDeleted ? session.selectChoice : undefined}
        retry={runtime.messages.at(-1)?.status === "Failed" && runtime.canSend && !session.failedChoice && canRetryAssistantFailure(runtime.turn?.error)
          ? { messageId: runtime.messages.at(-1)!.id, retryAfter: runtime.turn?.error?.retryAfter, onRetry: retryFailed } : undefined} />
    </>
    : panel ? <>
      {limitReached ?? (remaining ? <div className="px-4 pt-3"><Banner tone="info">{remaining}</Banner></div> : null)}
      {panel.emptyState(busy || notice || limited)}
    </>
    : welcome;
  const writable = configured && !unreadable && !readOnlyDeleted;
  const footer = <div className={cn("flex w-full min-w-0 shrink-0 flex-col gap-2.5 empty:hidden", panel ? "border-t border-[var(--borde)] px-3.5 py-3" : "px-4 pt-4 pb-4 md:px-5")}>
    {actionError && !dialog && !notice ? <FormError message={actionError} /> : null}
    {runtimeError ? <FormError message={runtimeError} /> : null}
    {runtime.error instanceof ApiError && runtime.error.isNetworkError ? <Button variant="link" className="self-start" onClick={() => { void runtime.retryNetwork().catch(() => undefined); }}>{t("retry")}</Button> : null}
    {writable && !limited ? <>{limitNotice}{composer}{attachmentError}{selectedId && remaining ? <p className="text-center text-sm text-[var(--t2)]">{remaining}</p> : null}</> : null}
    {writable && selectedId ? limitReached : null}
    {!notice && location.pathname !== capabilitiesPath ? <Button asChild variant="link" className="self-center">
      <Link to={capabilitiesPath} onClick={panel?.onClose}><Info aria-hidden="true" />{t("capabilities.title")}</Link>
    </Button> : null}
  </div>;
  if (panel) {
    return <AssistantRuntimeProvider runtime={runtime.runtime}>
      {configured && !notice ? panel.topSlot : null}
      {body}
      {footer}
      {notice ? <AssistantNotice pending={operations.pending} error={actionError} onAccept={acceptNotice} onPrivacy={props.onPrivacy} onClose={panel.onClose} /> : null}
      {dialog && !notice ? <ConversationDialog value={dialog} pending={dialogPending} error={actionError} audio={scope.access === "business"} onClose={closeDialog} onConfirm={confirmDialog} /> : null}
    </AssistantRuntimeProvider>;
  }
  return <AssistantRuntimeProvider runtime={runtime.runtime}><div className="relative flex min-h-0 flex-1 overflow-hidden text-[var(--t1)] md:gap-3.5">
    {!phone && !collapsed ? <aside aria-label={t("history.title")} className="flex min-h-0 w-66 shrink-0 flex-col md:pb-4 lg:w-80 lg:pb-5 xl:w-104">{history}</aside> : null}
    <section aria-label={t("title")} className={cn("flex min-h-0 min-w-0 flex-1 flex-col md:gap-3.5 md:pb-4 lg:pb-5", !phone && !conversing && "overflow-auto")}>
      {props.banner}
      <div data-slot={conversing ? "assistant-conversation" : undefined}
        className={cn("flex min-w-0 flex-col", phone ? "min-h-0 flex-1" : "overflow-hidden rounded-[var(--radius-card)] border border-[var(--borde)] bg-[var(--superficie)]", !phone && (conversing ? "min-h-0 flex-1" : "shrink-0"))}>
        {bar}
        {body}
        {footer}
      </div>
      {!phone && !conversing ? props.children : null}
    </section>
    {phone && historyOpen && !notice ? <Dialog open onOpenChange={setHistoryOpen}><DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreHistory}><DialogHeader><DialogTitle>{t("history.title")}</DialogTitle></DialogHeader><DialogBody>{history}</DialogBody></DialogContent></Dialog> : null}
    {phone && phoneActions && !notice ? <Dialog open onOpenChange={(open) => { if (!open) setPhoneActions(null); }}><DialogContent size="sm" aria-describedby={undefined} onCloseAutoFocus={restoreActions}>
      <DialogHeader><DialogTitle>{phoneActions.title ?? t("history.untitled")}</DialogTitle></DialogHeader>
      <div role="menu" className="flex flex-col pb-5">{phoneActions.items.map((action) => <button key={action.label} type="button" role="menuitem" aria-label={action.accessibleName}
        className={`min-h-13.5 border-t border-[var(--borde)] px-5 text-left text-[1.03125rem] ${"destructive" in action && action.destructive ? "text-[var(--peligro)]" : "text-[var(--t1)]"}`}
        onClick={() => { setPhoneActions(null); action.onSelect(historyTrigger.current); }}>{action.label}</button>)}</div>
    </DialogContent></Dialog> : null}
    {retentionOpen && !notice ? <Dialog open onOpenChange={setRetentionOpen}><DialogContent size="sm" onCloseAutoFocus={restoreRetention}>
      <DialogHeader><DialogTitle>{t("history.recent")}</DialogTitle></DialogHeader>
      <DialogBody><DialogDescription>{t("history.retention", { days: format.formatInteger(state.retentionDays) })}</DialogDescription></DialogBody>
      <DialogFooter><Button onClick={() => setRetentionOpen(false)}>{t("common:notice.understood")}</Button></DialogFooter>
    </DialogContent></Dialog> : null}
    {notice ? <AssistantNotice pending={operations.pending} error={actionError} onAccept={acceptNotice} onPrivacy={props.onPrivacy} /> : null}
    {dialog && !notice ? <ConversationDialog value={dialog} pending={dialogPending} error={actionError} audio={scope.access === "business"} onClose={closeDialog} onConfirm={confirmDialog} /> : null}
  </div></AssistantRuntimeProvider>;
}
