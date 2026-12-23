import { Trans, useTranslation } from "react-i18next";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useEffect, useRef, useState } from "react";
import type { AssistantAuthoringKind } from "@/modules/assistant/api/types";
import { useLocation } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage, isRateLimitError } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { formatWait } from "@/shared/format/countdown";
import { Banner } from "@/shared/ui/Banner";
import { FormError } from "@/shared/ui/FormError";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { AppBarTools } from "@/shared/ui/app/AppBarTools";
import { AppIconButton } from "@/shared/ui/app/AppBar";
import { Menu, Plus, Sparkles, SquarePen } from "lucide-react";
import { NumberText } from "@/shared/ui/format/NumberText";
import { ChevronLeftIcon } from "@/shared/ui/icons";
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
import { QuickQueries } from "./QuickQueries";
import { assistantStreamErrorMessage, canRetryAssistantFailure, isUnavailableConversation } from "../errors";
import { assistantConversationTitle } from "../lib/conversationTitle";
import { Surface } from "@/shared/ui/Surface";
import type { AssistantHomeProps } from "../pages/assistantHomeProps";
import type { AssistantStateResponse } from "../api/types";
import type { useAssistantSession } from "../hooks/useAssistantSession";

export function AssistantWorkspace({ props, session, state }: { props: AssistantHomeProps; session: ReturnType<typeof useAssistantSession>; state: AssistantStateResponse }) {
  const { t } = useTranslation("assistant");
  const { scope, format, phone, selectedId, generation, collapsed, setCollapsed, historyOpen, setHistoryOpen, retentionOpen, setRetentionOpen, phoneActions, setPhoneActions, historyTrigger, restoreHistory, restoreRetention, restoreActions, dialog, dialogPending, files, fileError, fileErrorId, invalidFiles, hasAttachmentError, uploadingId, operations, runtime, select, quick, actions, download, retryFailed, acceptNotice, confirmDialog, closeDialog, setFileError, prepareAuthoring, clearAuthoring, currentAuthoringKind } = session;
  const location = useLocation();
  const prefilled = useRef<string | undefined>(undefined);
  const [recorded, setRecorded] = useState<{ generation: number; audio: DraftAudio; authoringKind?: AssistantAuthoringKind }>();
  const recordingIntent = useRef<{ generation: number; kind?: AssistantAuthoringKind } | undefined>(undefined);
  const [recordingGeneration, setRecordingGeneration] = useState<number>();
  const audio = scope.access === "business" && state.audioRecording && recorded?.generation === generation ? recorded.audio : undefined;
  const code = runtime.blockedCode ?? (operations.error instanceof ApiError ? operations.error.code : null);
  const configured = state.configured && code !== "Assistant.Settings.NotConfigured";
  const personal = scope.access === "consumer";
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
    ? runtime.error instanceof ApiError ? apiErrorMessage(runtime.error, t)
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
    <ChevronLeftIcon className={collapsed ? "size-4.5 rotate-180" : "size-4.5"} />
  </Button>;
  const history = <ConversationList toggle={phone ? undefined : historyToggle} scope={scope} lifetime={operations.lifetime} enabled={operations.active && state.noticeAccepted && code !== "Assistant.Notice.AcceptanceRequired"} selectedId={selectedId} retentionDays={state.retentionDays} onNew={() => select(null)} onSelect={select} actions={actions}
    onRetentionInfo={() => { setHistoryOpen(false); setRetentionOpen(true); }}
    onActions={phone ? (conversation) => { setHistoryOpen(false); setPhoneActions({ title: assistantConversationTitle(conversation, t), items: actions(conversation) }); } : undefined} />;
  const editingProposal = !!selectedId && runtime.messages.some(({ proposal }) => proposal &&
    (proposal.kind === "action" ? !phone : proposal.state === "new"));
  const placeholder = editingProposal ? t("composer.proposalPlaceholder") : phone ? t("composer.phonePlaceholder")
    : t(`composer.${scope.access}Placeholder`, { organization: props.organizationName ?? t("composer.organization") });
  const unavailable = !configured || limited || notice || !!selectedId && !runtime.canSend && !runtime.isPending;
  const composer = <><AttachmentComposer key={generation} limits={state} files={files} errorId={hasAttachmentError ? fileErrorId : undefined}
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
    audioDraft={audio ? <div className="flex flex-wrap items-start gap-2 rounded-lg border border-[var(--borde)] p-2">
      <div className="min-w-0 flex-1"><AssistantAudioMessage key={audio.requestId} audio={audio} focusOnPlay /></div>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setRecorded(undefined)}>{t("audio.remove")}</Button>
    </div> : undefined}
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
      {state.remainingMessages != null && state.remainingMessages > 0 && state.remainingMessages <= 10 ? <p className="pb-3 text-center text-sm text-[var(--t2)]"><Trans ns="assistant" i18nKey="limit.remaining" count={state.remainingMessages} components={{ remaining: <NumberText value={state.remainingMessages} /> }} /></p> : null}
      {hasAttachmentError ? <p id={fileErrorId} role="alert" className="px-5 pb-3 text-[var(--peligro)]">{fileError ? <span className="block">{typeof fileError === "string" ? fileError
        : <LimitReachedText monthly={fileError.limit === "monthly"} organizationName={props.organizationName} inOrganization={scope.access === "business"} personal={personal}
          state={fileError.limit === "daily" ? { ...state, dailyLimit: fileError.dailyLimit ?? state.dailyLimit, dailyResetAtUtc: fileError.dailyResetAtUtc ?? state.dailyResetAtUtc }
            : fileError.monthlyResetAtUtc !== undefined ? { ...state, monthlyResetAtUtc: fileError.monthlyResetAtUtc } : state} />}</span> : null}{invalidFiles.map(({ id, file }) =>
        <span key={id} id={`${fileErrorId}-${id}`} className="block">{t("attachments.tooLargeNamed", { name: file.name, size: format.formatFileSize(state.maxAttachmentBytes) })}</span>)}</p> : null}
    </>;
  // «Conversación no disponible» (0064 §6): esta versión no la puede leer; se dice en el hilo, sin la caja, y se borra desde su ⋮.
  const unreadable = !!selectedId && isUnavailableConversation(runtime.detail.error);
  const prompts: { label: string; kind: AssistantAuthoringKind }[] = session.canAuthor ? [
    ...(props.hasPermission("forms.manage") ? [{ label: t("authoring.formPrompt"), kind: "Form" as const }] : []),
    ...(props.hasPermission("formcatalogs.manage") ? [{ label: t("authoring.catalogPrompt"), kind: "Catalog" as const }] : []),
  ] : [];
  const queries = <>
    <QuickQueries scope={scope} queries={state.quickQueries} disabled={busy || notice} onSelect={quick} />
    {prompts.length > 0 && !notice && !limited ? <div className="flex flex-wrap gap-2 justify-center">
      {prompts.map(({ label, kind }) => <Button key={kind} type="button" variant="outline" size="sm" disabled={busy}
        onClick={() => prepareAuthoring(label, kind)}>{label}</Button>)}
    </div> : null}
  </>;
  return <AssistantRuntimeProvider runtime={runtime.runtime}><div className="relative flex min-h-0 flex-1 overflow-hidden text-[var(--t1)]">
    {!phone ? <aside aria-label={t("history.title")} className={`flex min-h-0 shrink-0 flex-col border-r border-[var(--borde)] bg-[var(--superficie)] ${collapsed ? "w-15" : "w-66 lg:w-80 xl:w-[36%] xl:max-w-[30rem] lg:border-r-0 lg:bg-[var(--s2)] lg:p-4"}`}>
      {collapsed ? <div className="flex flex-col items-center gap-2 py-3">
        {historyToggle}
        <Button variant="icon" size="icon" className="size-9" aria-label={t("history.new")} title={t("history.new")} onClick={() => select(null)}><Plus className="size-4.5" /></Button>
      </div> : history}
    </aside> : null}
    <section aria-label={t("title")} className="flex min-h-0 min-w-0 flex-1 flex-col">
      {props.banner}
      {phone ? <><AppBarTools placement="leading"><AppIconButton ref={historyTrigger} label={t("history.title")} onClick={() => setHistoryOpen(true)}><Menu className="size-5.5" /></AppIconButton></AppBarTools><AppBarTools><AppIconButton label={t("history.new")} onClick={() => select(null)}><SquarePen className="size-5.5" /></AppIconButton></AppBarTools></> : null}
      {!configured ? <div className="min-h-0 flex-1 overflow-auto px-5 py-7 md:px-8"><div className="flex w-full min-w-0 flex-col gap-3.5 max-md:min-h-full max-md:justify-center"><NotConfigured canConfigure={state.canConfigure} onConfigure={props.onConfigure} />{props.children}</div></div> : <>
        {unreadable ? <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto px-5 py-7 md:px-8"><Surface role="alert" className="flex max-w-120 flex-col items-center gap-3 p-7 text-center">
          <span className="flex size-9 items-center justify-center rounded-full bg-[var(--s2)] text-[var(--t3)]"><Sparkles className="size-5" aria-hidden="true" /></span>
          <strong className="text-[1.0625rem] font-semibold text-balance">{t("history.unavailableBody")}</strong>
        </Surface></div> : selectedId ? <>
          {readOnlyDeleted ? <div className="w-full min-w-0 shrink-0 px-5 pt-4 md:px-8"><Banner tone="info">{t("history.deletedAccountNotice")}</Banner></div> : null}
          <AssistantThread turn={runtime.turn} turnPending={runtime.isPending} messages={runtime.messages} links={{ scope, hasPermission: props.hasPermission, organizationIds: props.organizationIds, organizationNames: props.organizationNames, onOpenOrganization: props.onOpenOrganization }} canOpenLink={props.canOpenLink} pending={busy} canConfigure={state.canConfigure}
            onDownload={download} retry={runtime.messages.at(-1)?.status === "Failed" && runtime.canSend && canRetryAssistantFailure(runtime.turn?.error) ? { messageId: runtime.messages.at(-1)!.id, retryAfter: runtime.turn?.error?.retryAfter, onRetry: retryFailed } : undefined} />
        </> : <div className="min-h-0 flex-1 overflow-auto px-5 py-7 md:px-8"><div className="flex w-full min-w-0 flex-col gap-3.5 max-md:min-h-full max-md:justify-center"><div className="mb-1 flex items-center justify-center gap-3 max-md:flex-col"><span className="flex size-9 items-center justify-center rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]"><Sparkles className="size-5" aria-hidden="true" /></span><h2 className="text-center text-[1.625rem] font-semibold">{t("welcome")}</h2></div>{props.welcome}{!phone ? limited ? <LimitReached organizationName={props.organizationName} inOrganization={scope.access === "business"} personal={personal} monthly={monthly} state={limitState} onUsage={canViewUsage ? props.onUsage : undefined} /> : <>{limitNotice}{composer}</> : null}{queries}{props.children}</div></div>}
        {(selectedId || phone) && !unreadable && !readOnlyDeleted ? <div className="flex w-full min-w-0 shrink-0 flex-col gap-3 px-5 pb-4 md:px-8">{limited ? <LimitReached organizationName={props.organizationName} inOrganization={scope.access === "business"} personal={personal} monthly={monthly} state={limitState} onUsage={canViewUsage ? props.onUsage : undefined} /> : <>{limitNotice}{composer}</>}</div> : null}
      </>}
      {actionError && !dialog && !notice ? <p role="alert" className="px-5 pb-3 text-[var(--peligro)]">{actionError}</p> : null}
      {runtimeError ? <p role="alert" className="px-5 pb-3 text-[var(--peligro)]">{runtimeError}</p> : null}
      {runtime.error instanceof ApiError && runtime.error.isNetworkError ? <Button variant="link" onClick={() => { void runtime.retryNetwork().catch(() => undefined); }}>{t("retry")}</Button> : null}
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
    {dialog && !notice ? <ConversationDialog value={dialog} pending={dialogPending} error={actionError} onClose={closeDialog} onConfirm={confirmDialog} /> : null}
  </div></AssistantRuntimeProvider>;
}
