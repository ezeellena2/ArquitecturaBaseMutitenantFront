import { useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { MessageNotSentError } from "@assistant-ui/react";
import { Bookmark, BookmarkMinus, FileDown, FileText } from "lucide-react";
import type { AssistantAuthoringKind, AssistantAttachmentSummaryResponse, AssistantConversationSummaryResponse, AssistantMessageResponse, SendAssistantMessageRequest } from "@/modules/assistant/api/types";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { takeAssistantConversation } from "@/shared/assistant-actions";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import type { RowAction } from "@/shared/ui/RowActions";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { useFormat } from "@/shared/format/useFormat";
import { useModuleAssistantProposal } from "@/shared/modules/useModules";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { acceptAssistantNotice, assistantConversationQueryKey, assistantQueryKeyRoot, createAssistantConversation, deleteAssistantConversation, fetchAssistantConversation, runAssistantQuick, setAssistantFeedback, updateAssistantConversation } from "../api/assistant";
import { deleteAssistantAttachment, downloadAssistantAttachment, uploadAssistantAttachment } from "../api/attachments";
import { exportAssistantConversation } from "../api/export";
import { useAssistantRuntime } from "../runtime/useAssistantRuntime";
import { useAssistantOperations, type AssistantOperationContext, type AssistantConversationOperationContext } from "../hooks/useAssistantOperations";
import { saveAssistantDownload } from "../lib/privateDownload";
import {
  assistantDownloadTypes, assistantFileAccept, isAllowedAssistantFile, isAssistantFormExample, isAuthoringAttachment, validateAssistantFiles,
  type PendingAssistantFile,
} from "../lib/assistantFiles";
import { type ConversationDialogState } from "../components/ConversationDialog";
import type { AssistantHomeProps } from "../pages/assistantHomeProps";
import { assistantLimitRefusal, assistantUploadRefusal, isAssistantGone, isUnavailableConversation, type AssistantLimitRefusal } from "../errors";
import { takeLinkedConversation } from "../lib/conversationLink";
import { assistantConversationTitle } from "../lib/conversationTitle";
import { forgetPanelConversation, panelExampleKey, readPanelMemory, rememberInPanel, type PanelMemory } from "../lib/panelMemory";

/** Coordina el estado vivo de una conversación del Asistente (turnos, adjuntos, contexto, diálogos y permisos). */
export function useAssistantSession(props: AssistantHomeProps) {
  const { access, tenantId, userId } = props.scope;
  const scope = useMemo(() => ({ access, tenantId, userId }), [access, tenantId, userId]);
  const { t } = useTranslation("assistant");
  const format = useFormat();
  const { allowAuthoring } = useModuleAssistantProposal();
  const canAuthor = access === "business" && allowAuthoring;
  const client = useQueryClient();
  const { phone } = useAppChrome();
  // «Volver al Asistente» trae la conversación de la propuesta. Se toma una vez y sale del historial, así recargar, volver
  // atrás o elegir otra no la repone. Si ya no existe o es ajena, su 404 sigue el camino de siempre (`recoverConversation`).
  const location = useLocation();
  const navigate = useNavigate();
  const { aside = false } = props;
  const remember = (change: Partial<PanelMemory>) => { if (aside) rememberInPanel(client, scope, change); };
  const [selectedId, setSelectedId] = useState<string | null>(() => takeAssistantConversation(location.state).conversationId
    ?? (aside ? readPanelMemory(client, scope).conversationId : takeLinkedConversation(location.search).conversationId));
  const forgetReturn = useEffectEvent(() => {
    const { conversationId, rest } = takeAssistantConversation(location.state);
    const search = aside ? location.search : takeLinkedConversation(location.search).rest;
    if (!conversationId && search === location.search) return;
    if (conversationId) remember({ conversationId });
    void navigate({ ...location, search }, { replace: true, state: rest });
  });
  useEffect(() => { forgetReturn(); }, []);
  const [generation, setGeneration] = useState(0);
  const narrow = useMediaQuery("(max-width: 1023px)", { ignorePrint: true });
  const [historyPreference, setCollapsed] = useState<boolean>();
  const collapsed = historyPreference ?? narrow;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [phoneActions, setPhoneActions] = useState<{ title: string | null; items: RowAction[] } | null>(null);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const restoreHistory = useRestoreFocusOnClose(historyOpen, historyTrigger);
  const restoreRetention = useRestoreFocusOnClose(retentionOpen, historyTrigger);
  const restoreActions = useRestoreFocusOnClose(!!phoneActions, historyTrigger);
  const [dialog, setDialog] = useState<ConversationDialogState | null>(null);
  const [dialogPending, setDialogPending] = useState(false);
  const dialogSubmission = useRef<ConversationDialogState | null>(null);
  const dialogRef = useRef(dialog);
  useLayoutEffect(() => { dialogRef.current = dialog; }, [dialog]);
  const [files, setFiles] = useState<PendingAssistantFile[]>([]);
  const filesRef = useRef(files);
  const authoringDraft = useRef<{ kind: AssistantAuthoringKind } | undefined>(undefined);
  const audioSend = useRef<{ generation: number } | null>(null);
  const prepareAuthoring = useCallback((prompt: string, kind: AssistantAuthoringKind) => {
    if (!canAuthor) return;
    authoringDraft.current = { kind };
    latest.current.runtime.thread.composer.setText(prompt);
  }, [canAuthor]);
  function clearAuthoring() { authoringDraft.current = undefined; }
  function currentAuthoringKind() { return canAuthor ? authoringDraft.current?.kind : undefined; }
  function changeFiles(items: PendingAssistantFile[]) { filesRef.current = items; setFiles(items); }
  const [fileError, setFileError] = useState<string | AssistantLimitRefusal | null>(null);
  // El archivo que se está subiendo dice «Subiendo…» en su lugar de la caja (0064 §4, «Una subida a la vez»).
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileErrorId = useId();
  const invalidFiles = files.filter((item) => item.invalid);
  const hasAttachmentError = invalidFiles.length > 0 || !!fileError;
  const operations = useAssistantOperations(scope, generation);
  const runtime = useAssistantRuntime({ scope, conversationId: selectedId, enabled: true, blocksView: !aside, ui: {
    onNew: async (message) => {
      const current = latest.current;
      if (!operations.lifetime.getSnapshot() || !current.state.data?.configured || !current.state.data.noticeAccepted || current.state.data.remainingMessages === 0 || current.state.data.monthlyBudgetProgress?.status === "LimitReached" || current.state.data.monthlyLimitReached || current.detail.data?.conversation.hasDeletedAccount || current.isPending || operations.pending) throw new MessageNotSentError();
      const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n").trim();
      if (!text || !await send(text, (message.attachments ?? []).map((item) => item.id), undefined, currentAuthoringKind())) throw new MessageNotSentError();
    },
    adapters: {
      attachments: {
        accept: assistantFileAccept(canAuthor),
        add: async ({ file }) => {
          operations.lifetime.assertActive();
          const limits = latest.current.state.data;
          if (!limits) throw new MessageNotSentError();
          const current = filesRef.current;
          const issue = validateAssistantFiles([file], current.length, limits, canAuthor,
            current.some((item) => isAuthoringAttachment(item.file)));
          if (issue && issue !== "tooLarge") throw new MessageNotSentError();
          const id = crypto.randomUUID();
          changeFiles([...current, { id, file, ...(issue === "tooLarge" ? { invalid: "tooLarge" as const } : {}) }]);
          return { id, file, name: file.name, contentType: file.type, type: file.type.startsWith("image/") ? "image" : "document", status: { type: "requires-action", reason: "composer-send" } };
        },
        // Los bytes se suben una sola vez, con la versión releída, en send.
        send: async (attachment) => ({ ...attachment, status: { type: "complete" }, content: [] }),
        remove: async (attachment) => { if (operations.lifetime.getSnapshot()) await removeFile(attachment.id); },
      },
      feedback: { submit: ({ message, type }) => {
        const durable = latest.current.messages.find((item) => item.id === message.id);
        if (durable) { const rating = type === "positive" ? "up" : "down"; feedback(durable, durable.rating === rating ? null : rating); }
      } },
    },
  } });
  const latest = useRef(runtime);
  useLayoutEffect(() => { latest.current = runtime; });
  const getContextRef = useRef(props.getContext);
  useLayoutEffect(() => { getContextRef.current = props.getContext; });
  const detail = runtime.detail.data;
  const state = runtime.state.data;
  const root = assistantQueryKeyRoot(scope);
  const pendingKey = (id: string) => [...root, "pendingAttachments", id] as const;
  useEffect(() => operations.lifetime.subscribe(() => {
    if (!operations.lifetime.getSnapshot()) { clearAuthoring(); changeFiles([]); void latest.current.runtime.thread.composer.reset(); setDialog(null); dialogSubmission.current = null; setDialogPending(false); setPhoneActions(null); setFileError(null); setUploadingId(null); }
  }), [operations.lifetime]);
  useEffect(() => () => { client.removeQueries({ queryKey: assistantQueryKeyRoot(scope) }); }, [client, scope]);
  const restoreText = useEffectEvent(() => {
    if (aside) latest.current.runtime.thread.composer.setText(readPanelMemory(client, scope).text);
  });
  useEffect(() => { restoreText(); }, []);
  const example = useQuery<string | null>({ queryKey: panelExampleKey(scope), queryFn: skipToken, enabled: false });
  const takeExample = useEffectEvent(() => {
    const key = panelExampleKey(scope);
    const suggestion = client.getQueryData<string | null>(key);
    if (!aside || !suggestion) return;
    client.setQueryData(key, null);
    const input = latest.current.runtime.thread.composer;
    const draft = input.getState().text;
    const text = draft.trim() ? `${draft}\n${suggestion}` : suggestion;
    input.setText(text);
    remember({ text });
  });
  useEffect(() => { if (aside && example.data) takeExample(); }, [aside, example.data]);
  function select(id: string | null) {
    remember({ conversationId: id, text: "" });
    operations.lifetime.close();
    setGeneration((value) => value + 1);
    setSelectedId(id);
    changeFiles([]);
    setFileError(null);
    setUploadingId(null);
    setHistoryOpen(false);
    setRetentionOpen(false);
    setPhoneActions(null);
    setDialog(null);
    dialogSubmission.current = null;
    setDialogPending(false);
    client.removeQueries({ queryKey: [...root, "pendingAttachments"] });
  }
  async function read(id: string, context: AssistantOperationContext) {
    const result = await client.fetchQuery({ queryKey: assistantConversationQueryKey(scope, id), staleTime: 0,
      queryFn: async ({ signal }) => {
        const data = await fetchAssistantConversation(scope, id, {}, AbortSignal.any([signal, context.signal]));
        context.assertActive(); signal.throwIfAborted(); return data;
      }, meta: { silent: true },
    });
    context.assertActive();
    return result;
  }
  function adopt(id: string, context: AssistantOperationContext) {
    context.assertActive();
    // Mantiene el dueño del recorrido inicial; React publica el runtime de la
    // conversación real antes de entregar exactamente un primer mensaje.
    flushSync(() => setSelectedId(id));
    context.assertActive();
    remember({ conversationId: id });
  }
  const fire = (work: (context: AssistantConversationOperationContext) => Promise<void>, conversationId?: string | null) => { void operations.run(work, conversationId).catch(() => undefined); };
  async function invalidateHistory(context: AssistantOperationContext) {
    await client.invalidateQueries({ queryKey: [...root, "conversations"] });
    context.assertActive();
  }
  function acceptNotice() {
    const noticeVersion = state!.noticeVersion;
    fire(async (context) => {
      await acceptAssistantNotice(scope, { noticeVersion }, context.key, context.signal);
      context.assertActive();
      await latest.current.refreshState();
      context.assertActive();
    });
  }
  function quick(key: string) {
    const request = { conversationId: selectedId, version: detail?.conversation.version };
    fire(async (context) => {
      const result = await runAssistantQuick(scope, key, request, context.key, context.signal);
      context.assertActive();
      context.ownConversation(result.conversation.id);
      await read(result.conversation.id, context);
      adopt(result.conversation.id, context);
      await latest.current.detail.refetch();
      context.assertActive();
      await invalidateHistory(context);
    }, selectedId);
  }
  async function send(text: string, attachmentIds: readonly string[], audioRequestId?: string, authoringKind?: AssistantAuthoringKind): Promise<boolean> {
    const sentDraft = authoringDraft.current;
    const chosen = filesRef.current.filter((item) => attachmentIds.includes(item.id));
    const limits = latest.current.state.data;
    if (!limits) return false;
    const issue = validateAssistantFiles(chosen.map((item) => item.file), 0, limits, canAuthor);
    if (issue) { setFileError(invalidFiles.length ? null : t(`attachments.${issue}`, { count: limits.maxAttachments, maxFiles: format.formatInteger(limits.maxAttachments), size: format.formatFileSize(limits.maxAttachmentBytes) })); return false; }
    setFileError(null);
    let id = selectedId;
    let created = false;
    let delivered = false;
    const existing = id ? client.getQueryData<Record<string, AssistantAttachmentSummaryResponse>>(pendingKey(id)) : undefined;
    const uploads = chosen.map((item) => ({ ...item, key: crypto.randomUUID(), version: undefined as number | undefined, attachmentId: existing?.[item.id]?.id }));
    try {
      await operations.run(async (context) => {
        if (!id) {
          const summary = await createAssistantConversation(scope, {}, context.key, context.signal);
          context.assertActive(); id = summary.id; created = true;
        }
        context.ownConversation(id);
        let current = await read(id, context);
        if (created) adopt(id, context);
        for (const upload of uploads) {
          if (upload.attachmentId) continue;
          upload.version ??= current.conversation.version;
          const attachment = await uploadRefused(upload.id, () => uploadAssistantAttachment(scope, id!, { file: upload.file, conversationVersion: upload.version! }, upload.key, context.signal), context);
          if (!attachment) return;
          context.assertActive(); upload.attachmentId = attachment.id;
          client.setQueryData<Record<string, AssistantAttachmentSummaryResponse>>(pendingKey(id), (previous) => ({ ...previous, [upload.id]: attachment }));
          current = await read(id, context);
        }
        context.assertActive();
        if (!delivered) {
          const screenContext = getContextRef.current?.();
          const request: SendAssistantMessageRequest = { text, attachmentIds: uploads.flatMap((item) => item.attachmentId ? [item.attachmentId] : []),
            conversationVersion: current.conversation.version, ...(audioRequestId ? { audioRequestId } : {}), ...(authoringKind ? { authoringKind } : {}),
            ...(screenContext ? { context: screenContext } : {}) };
          const sentIds = new Set(chosen.map((item) => item.id));
          const uploaded = client.getQueryData<Record<string, AssistantAttachmentSummaryResponse>>(pendingKey(id));
          const pickedId = chosen.length === 1 ? chosen[0]?.id : undefined;
          const example = isAssistantFormExample(authoringKind, pickedId ? uploaded?.[pickedId]?.mediaType : undefined);
          // El envío tiene su propio Retry inmutable en el runtime. El Retry de
          // preparar/adjuntar jamás vuelve a emitir un mensaje ya entregado.
          try { await latest.current.send(request, () => {
            context.assertActive();
            delivered = true;
            if (authoringDraft.current === sentDraft) clearAuthoring();
            changeFiles(filesRef.current.filter((item) => !sentIds.has(item.id)));
            client.removeQueries({ queryKey: pendingKey(id!), exact: true });
            // Retry de red pudo devolver el borrador al SDK. La admisión quita
            // sólo esa consulta; conserva cualquier edición/archivo posterior.
            const composer = latest.current.runtime.thread.composer;
            if (composer.getState().text.trim() === text) composer.setText("");
            // Se olvida recién acá: si se cierra antes de que el servidor la reciba, lo escrito no se pierde.
            remember({ text: composer.getState().text });
            const attachments = composer.getState().attachments;
            for (let index = attachments.length - 1; index >= 0; index--) if (sentIds.has(attachments[index]!.id)) void composer.getAttachmentByIndex(index).remove().catch(() => undefined);
          }, example); }
          catch { context.assertActive(); return; }
          context.assertActive();
        }
        await invalidateHistory(context);
      }, selectedId);
      return delivered;
    } catch { return false; }
  }
  /// Una subida que el back frena antes de leer el archivo (sin cupo, otra a la vez, la cola llena) se dice debajo de la
  /// caja y no manda la consulta: el archivo queda para volver a probar. Sin cupo, con la frase del tope (283). Lo demás
  /// sigue al error de la operación.
  async function uploadRefused(fileId: string | null, upload: () => Promise<AssistantAttachmentSummaryResponse>, context: AssistantOperationContext) {
    setUploadingId(fileId);
    try { return await upload(); }
    catch (error) {
      const refusal = assistantLimitRefusal(error) ?? assistantUploadRefusal(error, t);
      if (!refusal) throw error;
      context.assertActive(); setFileError(refusal); return null;
    } finally { setUploadingId((current) => current === fileId ? null : current); }
  }
  async function removeFile(fileId: string) {
    const attachment = selectedId ? client.getQueryData<Record<string, AssistantAttachmentSummaryResponse>>(pendingKey(selectedId))?.[fileId] : undefined;
    if (!attachment || !selectedId) { changeFiles(filesRef.current.filter((item) => item.id !== fileId)); return; }
    const id = selectedId;
    await operations.run(async (context) => {
      await deleteAssistantAttachment(scope, id, attachment.id, attachment.version, context.signal);
      context.assertActive();
      changeFiles(filesRef.current.filter((item) => item.id !== fileId));
      await read(id, context);
    }, id);
  }
  // Reintentar una elección por texto perdería la pregunta que la ofreció. Se puede volver a tocar el botón.
  const lastUserMessage = runtime.messages.findLast((message) => message.role === "user");
  const failedChoice = !!(lastUserMessage?.isChoice || runtime.turn?.request.choice);
  function retryFailed() {
    const original = lastUserMessage;
    const authoringKind = canAuthor ? runtime.turn?.request.authoringKind ?? undefined : undefined;
    if (!selectedId || !original?.text || failedChoice || !runtime.canSend || operations.pending) return;
    const id = selectedId;
    const copies = original.attachments.map((attachment) => ({ attachment, key: crypto.randomUUID(), version: undefined as number | undefined, uploadedId: undefined as string | undefined }));
    fire(async (context) => {
      let current = await read(id, context);
      for (const copy of copies) {
        if (copy.uploadedId) continue;
        const response = await downloadAssistantAttachment(scope, id, copy.attachment.id, context.signal);
        context.assertActive();
        const mediaType = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
        if (mediaType !== copy.attachment.mediaType) throw ApiError.client(422, "Assistant.Attachment.UnsupportedType");
        const bytes = await response.arrayBuffer();
        context.assertActive();
        const file = new File([bytes], copy.attachment.fileName, { type: mediaType });
        if (!isAllowedAssistantFile(file, canAuthor)) throw ApiError.client(422, "Assistant.Attachment.UnsupportedType");
        copy.version ??= current.conversation.version;
        const attachment = await uploadRefused(null, () => uploadAssistantAttachment(scope, id, { file, conversationVersion: copy.version! }, copy.key, context.signal), context);
        if (!attachment) return;
        context.assertActive(); copy.uploadedId = attachment.id;
        current = await read(id, context);
      }
      // Ni una descarga ni una subida fallida entrega sólo el texto. El Retry
      // de red del POST final conserva su propio cuerpo y clave en el runtime.
      const example = isAssistantFormExample(authoringKind, copies.length === 1 ? copies[0]?.attachment.mediaType : undefined);
      try { await latest.current.retryFailed({ text: original.text, attachmentIds: copies.map((copy) => copy.uploadedId!),
        conversationVersion: current.conversation.version, ...(original.audio ? { audioRequestId: original.audio.requestId } : {}), ...(authoringKind ? { authoringKind } : {}) }, example); }
      catch { context.assertActive(); return; }
      context.assertActive();
      await invalidateHistory(context);
    }, id);
  }
  function feedback(message: AssistantMessageResponse, rating: "up" | "down" | null) {
    if (!selectedId) return;
    const id = selectedId;
    fire(async (context) => {
      await setAssistantFeedback(scope, id, message.id, { rating, version: message.version }, context.signal);
      context.assertActive(); await latest.current.detail.refetch(); context.assertActive();
    }, id);
  }
  function download(attachment: AssistantAttachmentSummaryResponse) {
    if (!selectedId) return;
    const id = selectedId;
    fire(async (context) => {
      const response = await downloadAssistantAttachment(scope, id, attachment.id, context.signal);
      context.assertActive();
      await saveAssistantDownload(response, attachment.fileName, assistantDownloadTypes, context);
    }, id);
  }
  function exportConversation(conversation: AssistantConversationSummaryResponse, format: "markdown" | "pdf") {
    fire(async (context) => {
      const response = await exportAssistantConversation(scope, conversation.id, { format }, context.signal);
      context.assertActive();
      await saveAssistantDownload(response, `${conversation.title ?? t("history.untitled")}.${format === "pdf" ? "pdf" : "md"}`, [format === "pdf" ? "application/pdf" : "text/markdown"], context);
    }, conversation.id);
  }
  function actions(conversation: AssistantConversationSummaryResponse) {
    const title = assistantConversationTitle(conversation, t);
    const edit = (kind: "rename" | "delete", trigger: HTMLButtonElement | null) => {
      setHistoryOpen(false);
      // Una conversación que no se puede leer (0064 §6) se borra con la versión de su fila: su GET responde 409.
      if (!conversation.available) { setDialog({ kind, conversation, trigger }); return; }
      // Un envío propio ya puede haber cambiado la versión aunque su fila de
      // historial todavía no se haya invalidado. La base se captura al abrir;
      // confirmar conserva esa versión y no reintenta un conflicto posterior.
      fire(async (context) => {
        const current = await read(conversation.id, context);
        setDialog({ kind, conversation: current.conversation, trigger, activeTurn: current.activeTurnId !== null });
      }, conversation.id);
    };
    const remove = { label: t("history.delete"), accessibleName: t("history.delete"), icon: TrashIcon, destructive: true, onSelect: (trigger: HTMLButtonElement | null) => edit("delete", trigger) };
    // Lo único que se puede hacer con una conversación no disponible es borrarla (Asistente-Org, «Conversación no disponible»).
    if (!conversation.available) return [{ ...remove, accessibleName: `${remove.accessibleName}: ${title}` }];
    return [
      ...(conversation.hasDeletedAccount ? [] : [{ label: t(conversation.isSaved ? "history.unsave" : "history.save"), accessibleName: t(conversation.isSaved ? "history.unsave" : "history.save"), icon: conversation.isSaved ? BookmarkMinus : Bookmark, onSelect: () => fire(async (context) => {
        // Con la respuesta en curso, el envío propio ya cambió la versión.
        const { conversation: current } = await read(conversation.id, context);
        await updateAssistantConversation(scope, conversation.id, { isSaved: !conversation.isSaved, version: current.version }, context.signal);
        context.assertActive();
        toastSuccess(t(conversation.isSaved ? "history.unsaveDone" : "history.saveDone"));
        await invalidateHistory(context);
        if (selectedId === conversation.id) { await latest.current.detail.refetch(); context.assertActive(); }
      }, conversation.id) }]),
      { label: t("history.rename"), accessibleName: t("history.rename"), icon: PencilIcon, onSelect: (trigger: HTMLButtonElement | null) => edit("rename", trigger) },
      ...(["markdown", "pdf"] as const).map((format) => ({ label: t(`history.export.${format}`), accessibleName: t(`history.export.${format}`), icon: format === "pdf" ? FileDown : FileText, onSelect: () => exportConversation(conversation, format) })),
      remove,
    ].map((action) => ({ ...action, accessibleName: `${action.accessibleName}: ${title}` }));
  }
  function confirmDialog(title: string) {
    if (!dialog || dialogSubmission.current) return;
    const original = dialog;
    // El envío puede seguir activo: el diálogo sólo espera su propia confirmación.
    dialogSubmission.current = original;
    setDialogPending(true);
    void operations.run(async (context) => {
      const assertDialog = () => { context.assertActive(); if (dialogRef.current !== original) throw new DOMException("", "AbortError"); };
      assertDialog();
      if (original.kind === "delete") {
        await deleteAssistantConversation(scope, original.conversation.id, original.conversation.version, context.signal);
        assertDialog();
        toastSuccess(t("history.deleteDone"));
        operations.retireConversation(original.conversation.id);
        forgetPanelConversation(client, scope, original.conversation.id);
        client.removeQueries({ queryKey: [...root, "detail", original.conversation.id] });
        if (selectedId === original.conversation.id) {
          // Publica la selección vacía y limpia runtime/streams/previews antes
          // de cualquier espera: los Retry del recurso ya borrado vencen acá.
          flushSync(() => select(null));
          void client.invalidateQueries({ queryKey: [...root, "conversations"] });
          return;
        }
      } else await updateAssistantConversation(scope, original.conversation.id, { title, isSaved: original.conversation.isSaved, version: original.conversation.version }, context.signal);
      assertDialog();
      await invalidateHistory(context);
      assertDialog();
      if (original.kind === "rename" && selectedId === original.conversation.id) { await latest.current.detail.refetch(); context.assertActive(); }
      setDialog(null);
    }, original.kind === "delete" ? undefined : original.conversation.id).finally(() => {
      if (dialogSubmission.current !== original) return;
      dialogSubmission.current = null;
      setDialogPending(false);
    }).catch(() => undefined);
  }
  function closeDialog() {
    dialogRef.current = null;
    setDialog(null);
    if (isConcurrencyConflict(operations.error)) {
      fire(async (context) => { await invalidateHistory(context); if (selectedId) { await latest.current.detail.refetch(); context.assertActive(); } });
    }
  }
  const recoverUnavailable = useEffectEvent(() => { props.onUnavailable?.(); });
  const recoverConversation = useEffectEvent((queryKey: readonly unknown[], error: unknown) => {
    const expected = assistantConversationQueryKey(scope, selectedId ?? "");
    if (expected.slice(0, 6).some((part, index) => part !== queryKey[index])) return;
    if (!selectedId || !operations.lifetime.getSnapshot() || !(error instanceof ApiError) || error.status !== 404) return;
    if (isAssistantGone(error)) { recoverUnavailable(); return; }
    toastError(apiErrorMessage(error, t));
    // El historial nuevo debe tener su dueño activo antes de la relectura.
    flushSync(() => select(null));
    void client.invalidateQueries({ queryKey: [...root, "conversations"] });
  });
  const blockedCode = runtime.blockedCode ?? (operations.error instanceof ApiError ? operations.error.code : null);
  const configured = state?.configured === true && blockedCode !== "Assistant.Settings.NotConfigured";
  // La conversación abierta y ya leída, la que se guarda, renombra, exporta o borra desde su ⋮.
  const openConversation = configured && selectedId && detail?.conversation.id === selectedId && !isUnavailableConversation(runtime.detail.error)
    ? detail.conversation : undefined;
  // Estado lo dice al releerlo; un envío o una acción, apenas vuelve.
  const unavailable = runtime.state.error instanceof ApiError && [403, 404].includes(runtime.state.error.status)
    || isAssistantGone(runtime.error) || isAssistantGone(operations.error);
  useEffect(() => { if (unavailable) recoverUnavailable(); }, [unavailable]);
  useEffect(() => client.getQueryCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") recoverConversation(event.query.queryKey, event.query.state.error);
  }), [client]);
  function sendAudio(audioRequestId: string, authoringKind?: AssistantAuthoringKind) {
    if (access !== "business" || !state?.audioRecording || !operations.lifetime.getSnapshot() || runtime.isPending
      || operations.pending || filesRef.current.length > 0 || audioSend.current?.generation === generation) return Promise.resolve(false);
    const attempt = { generation };
    audioSend.current = attempt;
    return send(runtime.runtime.thread.composer.getState().text.trim(), [], audioRequestId, canAuthor ? authoringKind : undefined).finally(() => {
      if (audioSend.current === attempt) audioSend.current = null;
    });
  }

  function selectChoice(messageId: string, choiceId: string) {
    if (access !== "business" || !selectedId || !operations.lifetime.getSnapshot() || operations.pending || !runtime.canSend) return;
    const choice = { messageId, choiceId };
    fire(async (context) => {
      const conversationVersion = await runtime.refreshChoice(choice);
      context.assertActive();
      if (conversationVersion === null) { toastError(t("streamErrors.accessRevoked")); return; }
      // Una elección no lleva ni consume el texto, los archivos o el contexto del borrador.
      // Una API anterior que no reconoce choice recibe un mensaje vacío y no puede elegir por nombre.
      try { await latest.current.send({ choice, text: null, attachmentIds: [], conversationVersion }); }
      catch { context.assertActive(); return; }
      context.assertActive();
      await invalidateHistory(context);
    }, selectedId);
  }

  function sendText(text: string): Promise<boolean> {
    const trimmed = text.trim();
    const current = latest.current;
    if (!trimmed || !operations.lifetime.getSnapshot() || !current.state.data?.configured || !current.state.data.noticeAccepted
      || current.state.data.remainingMessages === 0 || current.state.data.monthlyBudgetProgress?.status === "LimitReached"
      || current.state.data.monthlyLimitReached || current.detail.data?.conversation.hasDeletedAccount || current.isPending || operations.pending) {
      return Promise.resolve(false);
    }
    return send(trimmed, [], undefined, undefined);
  }

  return { scope, t, format, phone, selectedId, blockedCode, configured, openConversation, generation, collapsed, setCollapsed, historyOpen, setHistoryOpen, retentionOpen, setRetentionOpen, phoneActions, setPhoneActions, historyTrigger, restoreHistory, restoreRetention, restoreActions, dialog, dialogPending, files, fileError, fileErrorId, invalidFiles, hasAttachmentError, uploadingId, operations, runtime, state, select, quick, actions, download, retryFailed, acceptNotice, confirmDialog, closeDialog, unavailable, setFileError, canAuthor, prepareAuthoring, clearAuthoring, currentAuthoringKind, sendAudio, sendText,
    selectChoice, failedChoice, rememberText: (text: string) => remember({ text }) };
}
