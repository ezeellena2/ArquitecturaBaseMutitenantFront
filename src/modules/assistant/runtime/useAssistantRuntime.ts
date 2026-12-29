import { useResourceAction } from "@/shared/hooks/useResourceAction";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { matchQuery, useQuery, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { ExportedMessageRepository, MessageNotSentError, useExternalStoreRuntime, type ExternalStoreAdapter, type ThreadMessageLike } from "@assistant-ui/react";
import type { AssistantConversationResponse, AssistantMessageResponse, SendAssistantMessageRequest } from "@/modules/assistant/api/types";
import { ApiError } from "@/shared/api/ApiError";
import { assistantScreens } from "@/shared/api/generated/assistant-screens";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { isUuid } from "@/shared/lib/uuid";
import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { assistantConversationQueryKey, assistantQueryKeyRoot, assistantStateQueryKey, fetchAssistantConversation, fetchAssistantState, sendAssistantMessageResponse, stopAssistantTurn, type AssistantScope } from "../api/assistant";
import { decodeAssistantStream } from "../api/stream";
import { AssistantLifetime, isAssistantConversationPending, waitForAssistantTerminal } from "./assistantLifetime";
import { beginAssistantTurn, isAssistantTurnPending, reduceAssistantTurn, type AssistantTurnState } from "./assistantTurnState";

interface ClosedAssistantPages {
  readonly firstPage: AssistantConversationResponse;
  readonly closedItems: readonly AssistantMessageResponse[];
  readonly tailCursor: string;
  readonly closedCursors: readonly string[];
}

const emptyMessages: AssistantMessageResponse[] = [];

/** En el historial hay preguntas iguales. La etiqueta sólo se usa para mostrar la opción del mensaje original. */
function offeredLabel(messages: readonly AssistantMessageResponse[], choice: NonNullable<SendAssistantMessageRequest["choice"]>) {
  const question = messages.find((item) => item.id === choice.messageId && item.role === "assistant" && item.status === "Complete");
  return question?.choices?.find((item) => item.id === choice.choiceId)?.label;
}

/** El turno, los mensajes y las páginas cerradas se escriben a mano y ninguna consulta los observa: con el `gcTime` de
 *  siempre, Query los borraría a los 5 minutos de crearlos aunque se sigan escribiendo, y el hilo volvería a la primera
 *  página. Como el centinela de `AssistantLifetime`, viven sin plazo: los borra la limpieza del efecto al cerrar o cambiar
 *  la conversación, y `queryClient.clear()` al cambiar de acceso o salir. Las escrituras con función solo cambian una
 *  entrada que ya existe (sin ella devuelven `undefined` y Query no crea nada), así que pueden seguir con `setQueryData`. */
export function setRuntimeData<T>(client: QueryClient, queryKey: QueryKey, data: T): void {
  client.getQueryCache().build(client, client.defaultQueryOptions({ queryKey, gcTime: Infinity }));
  client.setQueryData<T>(queryKey, data);
}

function closedPageNextCursor(page: AssistantConversationResponse): string | null {
  if (!page.messages.hasMore || !page.messages.nextCursor) return null;
  if (page.messages.items.some((message) => message.status === "Generating")) return null;
  // Si la página tiene alguna propuesta en «new», otro turno puede reemplazarla: queda abierta hasta resolverse (KAN-292).
  if (page.messages.items.some((message) => message.proposal?.state === "new")) return null;
  return page.messages.nextCursor;
}

function isDetailPending(
  conversation: AssistantConversationResponse | undefined,
  messages: readonly AssistantMessageResponse[] | undefined,
): boolean {
  return isAssistantConversationPending(conversation)
    || (messages?.some((message) => message.status === "Generating") ?? false);
}

interface SendOperation {
  operationId: string;
  scope: AssistantScope;
  conversationId: string;
  request: SendAssistantMessageRequest;
  documentExample: boolean;
  lifetime: AssistantLifetime;
  idempotencyKey?: string;
  admitted?: boolean;
}

// ADR 0060. La versión anterior conoce estas pantallas sin ficha. Retirar al cerrar su ventana de reversión.
const previousScreenOnly = new Set([
  "business.forms.entry", "business.forms.pdf", "business.forms.rules", "business.forms.suggestions",
  "business.forms.documents.build", "business.forms.documents.detail", "business.forms.documents.entry",
  "business.whatsapp.assistants.detail",
]);

function requestForPreviousServer(operation: SendOperation, error: unknown): SendAssistantMessageRequest | undefined {
  if (!(error instanceof ApiError) || error.status !== 400 || error.code !== "Assistant.Context.Invalid") return;
  const { context, choice } = operation.request;
  if (choice || !context?.screen || !previousScreenOnly.has(context.screen)) return;
  const { screen, record, filtered, unsaved } = context;
  if (!record?.type || !isUuid(record.id) || record.parentId != null) return;
  const declared = assistantScreens.find((item) => item.key === screen && item.access === operation.scope.access);
  if (declared?.record?.type !== record.type) return;
  return { ...operation.request, context: { screen, filtered, unsaved } };
}

interface StopOperation {
  scope: AssistantScope;
  conversationId: string;
  turnId: string;
  lifetime: AssistantLifetime;
  localSend?: SendOperation;
  idempotencyKey?: string;
}

function convertMessage(message: AssistantMessageResponse | ThreadMessageLike): ThreadMessageLike {
  if (!("text" in message)) return message;
  return {
    id: message.id, role: message.role, content: message.text, createdAt: parseUtcInstant(message.createdAtUtc),
    status: message.role === "assistant" ? sdkStatus(message.status) : undefined,
    metadata: { custom: { durable: message } },
  };
}

function sdkStatus(status: AssistantMessageResponse["status"]): ThreadMessageLike["status"] {
  switch (status) {
    case "Generating": return { type: "running" };
    case "Complete": return { type: "complete", reason: "stop" };
    case "Stopped": return { type: "incomplete", reason: "cancelled" };
    case "Failed": return { type: "incomplete", reason: "error" };
  }
}

export interface AssistantRuntimeOptions {
  scope: AssistantScope;
  conversationId: string | null;
  enabled: boolean;
  /** Un 403 de la conversación reemplaza la pantalla entera. No en el panel, que está al costado de otra que sí se puede ver. */
  blocksView?: boolean;
  ui?: Pick<ExternalStoreAdapter<AssistantMessageResponse | ThreadMessageLike>, "onNew" | "adapters">;
}

/** UI reutilizable: datos raw de Query, estado efímero y acciones con cuerpos/versiones explícitos. */
export function useAssistantRuntime({ scope, conversationId, enabled, blocksView = true, ui }: AssistantRuntimeOptions) {
  const client = useQueryClient();
  const identity = useMemo(() => ({ access: scope.access, tenantId: scope.tenantId, userId: scope.userId }), [scope.access, scope.tenantId, scope.userId]);
  const root = useMemo(() => assistantQueryKeyRoot(identity), [identity]);
  const turnKey = useMemo(() => [...root, "turn", conversationId] as const, [root, conversationId]);
  const detailKey = useMemo(() => assistantConversationQueryKey(identity, conversationId ?? ""), [identity, conversationId]);
  const messagesKey = useMemo(() => [...root, "messages", conversationId] as const, [root, conversationId]);
  const closedPagesKey = useMemo(() => [...root, "closedPages", conversationId] as const, [root, conversationId]);
  // Cada activación es un ciclo nuevo: una operación vieja nunca revive con el módulo.
  const lifetime = useMemo(() => new AssistantLifetime(client, [...root, "lifetime", conversationId, enabled]), [client, root, conversationId, enabled]);
  const active = useSyncExternalStore(lifetime.subscribe, lifetime.getSnapshot, lifetime.getSnapshot) && enabled;
  // Estado y el historial son de la cuenta: pasar de una conversación a otra no corta la lectura que tengan en curso.
  const account = useMemo(() => new AssistantLifetime(client, [...root, "account", enabled]), [client, root, enabled]);
  useEffect(() => {
    if (enabled) account.attach();
    else account.close();
    return () => account.close();
  }, [account, enabled]);
  const subscribeTurn = useCallback(
    (listener: () => void) => client.getQueryCache().subscribe((event) => {
      if (matchQuery({ queryKey: turnKey, exact: true }, event.query)) listener();
    }),
    [client, turnKey],
  );
  const readTurn = useCallback(() => client.getQueryData<AssistantTurnState>(turnKey) ?? null, [client, turnKey]);
  const turn = useSyncExternalStore(subscribeTurn, readTurn, readTurn);
  const subscribeMessages = useCallback(
    (listener: () => void) => client.getQueryCache().subscribe((event) => {
      if (matchQuery({ queryKey: messagesKey, exact: true }, event.query)) listener();
    }),
    [client, messagesKey],
  );
  const readMessages = useCallback(() => client.getQueryData<AssistantMessageResponse[]>(messagesKey) ?? null, [client, messagesKey]);
  const pagedMessages = useSyncExternalStore(subscribeMessages, readMessages, readMessages);
  const readerRef = useRef<{ controller: AbortController; operation: SendOperation } | null>(null);
  const lastOperation = useRef<SendOperation | null>(null);
  const flightRef = useRef<SendOperation | null>(null);
  // Los callbacks de UI no van en variables de MutationCache; vencen con su
  // dueño y sólo sobreviven un error de red para el Retry del mismo POST.
  const admissions = useRef(new Map<string, { lifetime: AssistantLifetime; callback: () => void }>());
  const reconciliationControllers = useRef(new Set<AbortController>());
  const stopBeforeStart = useRef<{ resolve: () => void; reject: (error: unknown) => void } | null>(null);
  useEffect(() => {
    const ownedAdmissions = admissions.current;
    if (enabled) lifetime.attach();
    else lifetime.close();
    return () => {
      lifetime.close();
      for (const [id, admission] of ownedAdmissions) if (admission.lifetime === lifetime) ownedAdmissions.delete(id);
      client.removeQueries({ queryKey: turnKey, exact: true });
      client.removeQueries({ queryKey: messagesKey, exact: true });
      client.removeQueries({ queryKey: closedPagesKey, exact: true });
      const privateDetail = client.getQueryCache().find({ queryKey: detailKey, exact: true });
      // Otro consumidor activo de la misma ficha conserva su caché. El módulo
      // quita su ficha al salir; no toca otra conversación ni otro scope.
      if (privateDetail && privateDetail.getObserversCount() <= 1) client.removeQueries({ queryKey: [...root, "detail", conversationId ?? ""] });
      stopBeforeStart.current?.reject(new DOMException("", "AbortError"));
      stopBeforeStart.current = null;
    };
  }, [client, lifetime, turnKey, detailKey, messagesKey, closedPagesKey, root, conversationId, enabled]);
  useEffect(() => {
    if (active) return;
    admissions.current.clear();
    lastOperation.current = null;
    flightRef.current = null;
    readerRef.current = null;
    stopBeforeStart.current?.reject(new DOMException("", "AbortError"));
    stopBeforeStart.current = null;
  }, [active]);
  const sendAction = useResourceAction<SendOperation>({ isCurrent: (operation) => operation.lifetime.getSnapshot() });
  const stopAction = useResourceAction<StopOperation>({ isCurrent: (operation) => operation.lifetime.getSnapshot() });
  const pendingMutations = Number(sendAction.isPending) + Number(stopAction.isPending);
  const localSendOwner = (ownerLifetime: AssistantLifetime) => lastOperation.current?.lifetime === ownerLifetime ? lastOperation.current : undefined;

  const readDetail = async (
    id: string,
    querySignal: AbortSignal,
    ownerLifetime = lifetime,
    requestScope = identity,
    incremental = false,
  ): Promise<AssistantConversationResponse> => {
    const controller = ownerLifetime.controller();
    const operationRoot = assistantQueryKeyRoot(requestScope);
    const operationMessagesKey = [...operationRoot, "messages", id] as const;
    const operationClosedPagesKey = [...operationRoot, "closedPages", id] as const;
    try {
      const signal = AbortSignal.any([controller.signal, querySignal]);
      const fetchCursorPage = async (cursor: string): Promise<AssistantConversationResponse> => {
        const next = await client.fetchQuery({
          queryKey: assistantConversationQueryKey(requestScope, id, { cursor }),
          staleTime: 0,
          queryFn: async ({ signal: pageSignal }) => {
            const combined = AbortSignal.any([signal, pageSignal]);
            const page = await fetchAssistantConversation(requestScope, id, { cursor }, combined);
            combined.throwIfAborted();
            ownerLifetime.assertActive();
            return page;
          },
          meta: { silent: true },
        });
        signal.throwIfAborted();
        ownerLifetime.assertActive();
        return next;
      };

      const cached = incremental ? client.getQueryData<ClosedAssistantPages>(operationClosedPagesKey) : undefined;
      if (cached) {
        try {
          const cursors = new Set<string>([...cached.closedCursors, cached.tailCursor]);
          let page = await fetchCursorPage(cached.tailCursor);
          const tailPages: Array<{ cursor: string; page: AssistantConversationResponse }> = [{ cursor: cached.tailCursor, page }];
          while (page.messages.hasMore && page.messages.nextCursor) {
            const cursor = page.messages.nextCursor;
            if (cursors.has(cursor)) throw ApiError.client(502, "Assistant.Runtime.InvalidCursor");
            cursors.add(cursor);
            page = await fetchCursorPage(cursor);
            tailPages.push({ cursor, page });
          }
          // Si la cola creció y cerró páginas nuevas, avanzamos el cursor cerrado para no volver a pedirlas.
          let closedItems: readonly AssistantMessageResponse[] = cached.closedItems;
          const closedCursors = [...cached.closedCursors];
          let tailCursor = cached.tailCursor;
          for (const entry of tailPages) {
            const next = closedPageNextCursor(entry.page);
            if (!next) break;
            closedItems = [...closedItems, ...entry.page.messages.items];
            closedCursors.push(entry.cursor);
            tailCursor = next;
          }
          if (tailCursor !== cached.tailCursor) {
            setRuntimeData<ClosedAssistantPages>(client, operationClosedPagesKey, {
              firstPage: cached.firstPage,
              closedItems,
              tailCursor,
              closedCursors,
            });
          }
          const unique = new Map([
            ...cached.closedItems,
            ...tailPages.flatMap((entry) => entry.page.messages.items),
          ].map((message) => [message.id, message]));
          setRuntimeData(client, operationMessagesKey, [...unique.values()]);
          const latestPage = tailPages.at(-1)!.page;
          return { ...cached.firstPage, conversation: latestPage.conversation, activeTurnId: latestPage.activeTurnId };
        } catch (error) {
          // Si el cursor guardado dejó de ser válido (400), limpiamos las páginas cerradas y releemos desde el inicio.
          if (!(error instanceof ApiError) || error.status !== 400) throw error;
          client.removeQueries({ queryKey: operationClosedPagesKey, exact: true });
        }
      }

      const firstPage = await fetchAssistantConversation(requestScope, id, {}, signal);
      signal.throwIfAborted();
      ownerLifetime.assertActive();
      // El contrato ordena desde el primer mensaje. Cada página es un DTO real;
      // la proyección para el SDK es una lista aparte y nunca sustituye la ficha.
      const pages: AssistantConversationResponse[] = [firstPage];
      const cursors = new Set<string>();
      let page = firstPage;
      while (page.messages.hasMore && page.messages.nextCursor) {
        const cursor = page.messages.nextCursor;
        if (cursors.has(cursor)) throw ApiError.client(502, "Assistant.Runtime.InvalidCursor");
        cursors.add(cursor);
        page = await fetchCursorPage(cursor);
        pages.push(page);
      }
      const closedItems: AssistantMessageResponse[] = [];
      const closedCursors: string[] = [];
      let tailCursor: string | null = null;
      for (const current of pages) {
        const next = closedPageNextCursor(current);
        if (!next) break;
        closedItems.push(...current.messages.items);
        if (tailCursor !== null) closedCursors.push(tailCursor);
        tailCursor = next;
      }
      if (tailCursor !== null) {
        setRuntimeData<ClosedAssistantPages>(client, operationClosedPagesKey, {
          firstPage,
          closedItems,
          tailCursor,
          closedCursors,
        });
      } else {
        client.removeQueries({ queryKey: operationClosedPagesKey, exact: true });
      }
      const unique = new Map(pages.flatMap((item) => item.messages.items).map((message) => [message.id, message]));
      setRuntimeData(client, operationMessagesKey, [...unique.values()]);
      const latestPage = pages.at(-1)!;
      return { ...firstPage, conversation: latestPage.conversation, activeTurnId: latestPage.activeTurnId };
    } finally { ownerLifetime.release(controller); }
  };

  const state = useQuery({
    queryKey: assistantStateQueryKey(identity), enabled: active,
    queryFn: async ({ signal: querySignal }) => {
      const controller = account.controller();
      try {
        const signal = AbortSignal.any([querySignal, controller.signal]);
        const result = await fetchAssistantState(identity, signal);
        signal.throwIfAborted();
        account.assertActive();
        return result;
      } finally { account.release(controller); }
    },
    // Un State revocado vuelve al núcleo; no bloquea todo el acceso.
    meta: { silent: true },
  });
  const detail = useQuery({
    queryKey: detailKey,
    staleTime: 0,
    enabled: active && conversationId !== null && state.data?.noticeAccepted === true,
    queryFn: async ({ signal }) => {
      const previousDetail = client.getQueryData<AssistantConversationResponse>(detailKey);
      const previousMessages = client.getQueryData<AssistantMessageResponse[]>(messagesKey);
      const wasPending = isDetailPending(previousDetail, previousMessages);
      return readDetail(conversationId!, signal, lifetime, identity, wasPending);
    },
    meta: { blocksView, silent: true },
  });
  async function reconcile(operation: SendOperation | StopOperation, signal: AbortSignal): Promise<AssistantConversationResponse> {
    const expectedOwner = "operationId" in operation ? operation : operation.localSend;
    const controller = operation.lifetime.controller();
    reconciliationControllers.current.add(controller);
    const reconciliationSignal = AbortSignal.any([signal, controller.signal]);
    const assertOwner = () => {
      reconciliationSignal.throwIfAborted();
      operation.lifetime.assertActive();
      if (localSendOwner(operation.lifetime) !== expectedOwner) throw new DOMException("", "AbortError");
    };
    try {
      assertOwner();
      const operationRoot = assistantQueryKeyRoot(operation.scope);
      const operationTurnKey = [...operationRoot, "turn", operation.conversationId];
      const operationMessagesKey = [...operationRoot, "messages", operation.conversationId];
      const current = client.getQueryData<AssistantTurnState>(operationTurnKey);
      if (current && isAssistantTurnPending(current)) setRuntimeData(client, operationTurnKey, { ...current, phase: "reconciling" });
      // Una señal nueva permite la relectura después de abortar el lector por Detener.
      const result = await waitForAssistantTerminal(client, assistantConversationQueryKey(operation.scope, operation.conversationId), async (querySignal) => {
        assertOwner();
        const result = await readDetail(operation.conversationId, querySignal, operation.lifetime, operation.scope, true);
        assertOwner();
        return result;
      }, reconciliationSignal, (data) => isDetailPending(data, client.getQueryData<AssistantMessageResponse[]>(operationMessagesKey)));
      assertOwner();
      const allMessages = client.getQueryData<AssistantMessageResponse[]>(operationMessagesKey) ?? result.messages.items;
      const message = allMessages.find((item) => item.id === current?.start?.assistantMessageId)
        ?? allMessages.findLast((item) => item.role === "assistant");
      if (current && message) setRuntimeData(client, operationTurnKey, { ...current, text: message.text, phase: message.status === "Generating" ? "reconciling" : message.status });
      await client.invalidateQueries({ queryKey: assistantStateQueryKey(operation.scope) });
      assertOwner();
      return result;
    } finally {
      reconciliationControllers.current.delete(controller);
      operation.lifetime.release(controller);
    }
  }

  const performStop = async (operation: StopOperation, key: string) => {
    operation.idempotencyKey ??= key;
    const controller = operation.lifetime.controller();
    try {
      await stopAssistantTurn(operation.scope, operation.conversationId, operation.turnId, {}, operation.idempotencyKey, controller.signal);
      controller.signal.throwIfAborted();
      operation.lifetime.assertActive();
      if (localSendOwner(operation.lifetime) !== operation.localSend) return;
      const reader = readerRef.current;
      const current = client.getQueryData<AssistantTurnState>([...assistantQueryKeyRoot(operation.scope), "turn", operation.conversationId]);
      const durable = client.getQueryData<AssistantConversationResponse>(assistantConversationQueryKey(operation.scope, operation.conversationId));
      // Un Retry tardío conserva su ruta/clave, pero no cancela ni reconcilia otro turno.
      const localPending = isAssistantTurnPending(current);
      if (localPending && current?.start) {
        if (current.start.turnId !== operation.turnId) return;
      } else if (localPending && flightRef.current?.lifetime === operation.lifetime) {
        if (flightRef.current !== operation.localSend) return;
      } else if (durable?.activeTurnId && durable.activeTurnId !== operation.turnId) return;
      if (reader?.operation.lifetime === operation.lifetime
        && (current?.start?.turnId === operation.turnId || reader.operation === operation.localSend)) reader.controller.abort();
      await reconcile(operation, controller.signal);
    } catch (error) {
      operation.lifetime.assertActive();
      if (localSendOwner(operation.lifetime) !== operation.localSend) throw new DOMException("", "AbortError");
      throw error;
    } finally { operation.lifetime.release(controller); }
  };
  const stopMutation = useIdempotentMutation((operation: StopOperation, key) => stopAction.guarded(performStop)(operation, key), { meta: { ...stopAction.meta, handlesError: true }, sameOperation: (a, b) => a.lifetime === b.lifetime && a.turnId === b.turnId });

  const performSend = async (operation: SendOperation, key: string) => {
    const firstAttempt = operation.idempotencyKey === undefined;
    const idempotencyKey = operation.idempotencyKey ??= key;
    operation.lifetime.assertActive();
    if (lastOperation.current !== operation) throw ApiError.client(409, "Assistant.Runtime.OperationExpired");
    if (flightRef.current && flightRef.current.operationId !== operation.operationId && flightRef.current.lifetime === operation.lifetime) {
      throw ApiError.client(409, "Assistant.Runtime.SendDisabled");
    }
    flightRef.current = operation;
    if (operation.admitted) {
      const controller = operation.lifetime.controller();
      try { return await reconcile(operation, controller.signal); }
      finally {
        operation.lifetime.release(controller);
        if (flightRef.current === operation) flightRef.current = null;
      }
    }
    // Cancelar por Query antes de abrir otro envío evita que una relectura del
    // dueño anterior publique datos o errores tardíos sobre la ficha actual.
    await client.cancelQueries({ queryKey: assistantConversationQueryKey(operation.scope, operation.conversationId), exact: true });
    operation.lifetime.assertActive();
    if (lastOperation.current !== operation) throw new DOMException("", "AbortError");
    const controller = operation.lifetime.controller();
    const reconciliation = operation.lifetime.controller();
    readerRef.current = { controller, operation };
    const previous = client.getQueryData<AssistantTurnState>(turnKey);
    setRuntimeData(client, turnKey, previous?.request === operation.request && previous.start
      ? { ...previous, phase: "reconciling" } : beginAssistantTurn(operation.conversationId, operation.request, operation.documentExample));
    let admitted = false;
    try {
      const post = () => sendAssistantMessageResponse(operation.scope, operation.conversationId, operation.request, idempotencyKey, controller.signal);
      const response = await post().catch((error: unknown) => {
        // El 400 de contexto es previo a la admisión. Si ya hubo un corte, el cuerpo original pudo haberse admitido.
        const compatible = firstAttempt && requestForPreviousServer(operation, error);
        if (!compatible) throw error;
        controller.signal.throwIfAborted();
        operation.lifetime.assertActive();
        // Un reintento manual de red debe reproducir exactamente el último cuerpo enviado con esta clave.
        operation.request = compatible;
        setRuntimeData(client, turnKey, beginAssistantTurn(operation.conversationId, compatible, operation.documentExample));
        return post();
      });
      controller.signal.throwIfAborted();
      operation.lifetime.assertActive();
      admitted = true;
      operation.admitted = true;
      const admission = admissions.current.get(operation.operationId);
      admissions.current.delete(operation.operationId);
      admission?.callback();
      for await (const event of decodeAssistantStream(response, controller.signal)) {
        controller.signal.throwIfAborted();
        operation.lifetime.assertActive();
        client.setQueryData<AssistantTurnState>(turnKey, (previous) => previous ? reduceAssistantTurn(previous, event) : previous);
        if (event.event === "start" && stopBeforeStart.current) {
          const waiting = stopBeforeStart.current;
          stopBeforeStart.current = null;
          // El error queda en la mutación de Stop y en el Promise del caller; no se pierde la lectura.
          void stopMutation.mutateAsync({ scope: operation.scope, conversationId: operation.conversationId, turnId: event.data.turnId, lifetime: operation.lifetime, localSend: operation }).then(waiting.resolve, waiting.reject);
        }
      }
    } catch (error) {
      reconciliation.signal.throwIfAborted();
      operation.lifetime.assertActive();
      if (!admitted) {
        if (!(error instanceof ApiError) || !error.isNetworkError) admissions.current.delete(operation.operationId);
        const current = client.getQueryData<AssistantTurnState>(turnKey);
        if (current) setRuntimeData(client, turnKey, { ...current, phase: "Failed" });
        operation.lifetime.release(reconciliation);
        if (flightRef.current === operation) flightRef.current = null;
        stopBeforeStart.current?.reject(error);
        stopBeforeStart.current = null;
        if (operation.request.choice && error instanceof ApiError && error.code === "Assistant.QuickQuery.NotAvailable") {
          // El permiso pudo cambiar entre la lectura y el POST, incluso durante un reintento de red.
          await detail.refetch();
        }
        throw error;
      }
      // EOF, protocolo, red o cancelación del lector después de admitir: sólo releer, nunca reenviar.
    } finally {
      operation.lifetime.release(controller);
      if (readerRef.current?.controller === controller) readerRef.current = null;
    }
    try { return await reconcile(operation, reconciliation.signal); }
    finally {
      operation.lifetime.release(reconciliation);
      if (flightRef.current === operation) flightRef.current = null;
      const waiting = stopBeforeStart.current;
      stopBeforeStart.current = null;
      waiting?.reject(ApiError.client(409, "Assistant.Turn.NotGenerating"));
    }
  };
  const sendMutation = useIdempotentMutation((operation: SendOperation, key) => sendAction.guarded(performSend)(operation, key), { meta: { ...sendAction.meta, handlesError: true }, sameOperation: (a, b) => a.operationId === b.operationId });

  const durableMessages = pagedMessages ?? detail.data?.messages.items ?? emptyMessages;
  const durableGenerating = durableMessages.some((message) => message.status === "Generating");
  const durablePending = isAssistantConversationPending(detail.data) || durableGenerating;
  const activeTurnId = detail.data?.activeTurnId;
  // useMutation conserva el último resultado al cambiar las props. El error
  // pertenece al scope/conversación de su operación, igual que sus datos privados.
  // Un corte propio (AbortError) no es un error para mostrar.
  const ownError = (mutation: typeof sendMutation | typeof stopMutation) =>
    active && mutation.variables?.lifetime === lifetime && mutation.error?.name !== "AbortError" ? mutation.error : null;
  const sendError = ownError(sendMutation);
  const stopError = ownError(stopMutation);
  const sendErrorCode = active ? sendError?.code ?? turn?.error?.code : undefined;
  const blockedCode = sendErrorCode && ["Assistant.Limit.DailyReached", "Assistant.Limit.MonthlyReached",
    "Assistant.Limit.PersonalMonthlyReached", "Assistant.Settings.NotConfigured", "Assistant.Notice.AcceptanceRequired",
    "Legal.AcceptanceRequired"].includes(sendErrorCode)
    ? sendErrorCode : null;
  const canSend = active && !!conversationId && !!detail.data && !detail.data.conversation.hasDeletedAccount && state.data?.configured === true && state.data.noticeAccepted
    && state.data.remainingMessages !== 0 && state.data.monthlyBudgetProgress?.status !== "LimitReached" && !state.data.monthlyLimitReached
    && !pendingMutations && !isAssistantTurnPending(turn) && !durablePending && !blockedCode;

  const send = (request: SendAssistantMessageRequest, onAdmitted?: () => void, documentExample = false) => {
    if (!lifetime.getSnapshot() || !canSend || !conversationId || flightRef.current?.lifetime === lifetime) return Promise.reject(ApiError.client(409, "Assistant.Runtime.SendDisabled"));
    const operation: SendOperation = {
      operationId: globalThis.crypto.randomUUID(), scope: identity, conversationId, lifetime, documentExample,
      request: { ...request, attachmentIds: request.attachmentIds ? [...request.attachmentIds] : request.attachmentIds },
    };
    lastOperation.current = operation;
    admissions.current.clear();
    if (onAdmitted) admissions.current.set(operation.operationId, { lifetime, callback: onAdmitted });
    for (const controller of reconciliationControllers.current) controller.abort();
    flightRef.current = operation;
    stopMutation.reset();
    return sendMutation.mutateAsync(operation);
  };
  const retryNetwork = () => {
    const operation = lastOperation.current;
    if (!operation || operation.lifetime !== lifetime || !(sendMutation.error instanceof ApiError) || !sendMutation.error.isNetworkError) {
      return Promise.reject(ApiError.client(409, "Assistant.Runtime.NoNetworkRetry"));
    }
    return sendMutation.mutateAsync(operation);
  };
  const refreshChoice = async (choice: NonNullable<SendAssistantMessageRequest["choice"]>) => {
    // Al volver a leer sin un turno activo se revalidan también las preguntas de las páginas anteriores.
    lifetime.assertActive();
    const { data } = await detail.refetch({ throwOnError: true });
    lifetime.assertActive();
    if (!data || data.conversation.id !== conversationId || data.conversation.hasDeletedAccount || data.activeTurnId
      || !offeredLabel(readMessages() ?? data.messages.items, choice)) return null;
    return data.conversation.version;
  };
  const stop = (): Promise<void> => {
    lifetime.assertActive();
    const current = readTurn();
    // El dueño viaja con Stop: un Retry no captura el envío que esté activo después.
    const localSend = localSendOwner(lifetime);
    if (current?.start && isAssistantTurnPending(current)) {
      return stopMutation.mutateAsync({ scope: identity, conversationId: current.conversationId, turnId: current.start.turnId, lifetime, localSend });
    }
    if (conversationId && activeTurnId) {
      return stopMutation.mutateAsync({ scope: identity, conversationId, turnId: activeTurnId, lifetime, localSend });
    }
    if (current?.phase === "sending" && !stopBeforeStart.current) {
      return new Promise<void>((resolve, reject) => { stopBeforeStart.current = { resolve, reject }; });
    }
    return Promise.reject(ApiError.client(409, "Assistant.Turn.NotGenerating"));
  };
  const retryFailed = (request: SendAssistantMessageRequest, documentExample = false) => {
    const durableFailed = durableMessages.findLast((message) => message.role === "assistant")?.status === "Failed";
    if ((turn && turn.phase !== "Failed") || (!turn?.error && !durableFailed)) {
      return Promise.reject(ApiError.client(409, "Assistant.Runtime.NoFailedRetry"));
    }
    return send(request, undefined, documentExample);
  };
  const refreshState = async () => {
    lifetime.assertActive();
    const result = await state.refetch();
    lifetime.assertActive();
    if (result.isSuccess) {
      // Destraba solo lo que Estado confirma con lo mismo que mira la admisión (el cupo del día cuenta las reservas). Los topes
      // del mes, el de la organización y el personal, no se destraban acá: Estado mira solo lo gastado, sin los turnos en curso
      // ni la reserva del turno nuevo, y monthlyLimitReached=false no garantiza que el próximo envío entre.
      const recovered = (code: string | undefined) => code === "Assistant.Notice.AcceptanceRequired" && result.data.noticeAccepted
        || code === "Assistant.Settings.NotConfigured" && result.data.configured
        || code === "Assistant.Limit.DailyReached" && result.data.remainingMessages != null && result.data.remainingMessages > 0;
      if (recovered(sendError?.code)) sendMutation.reset();
      client.setQueryData<AssistantTurnState>(turnKey, (current) => {
        return current && recovered(current.error?.code) ? { ...current, error: undefined } : current;
      });
    }
    return result;
  };

  const exposedMessages = useMemo(() => {
    if (!active) return [];
    const doneMessage = turn?.result?.message;
    if (!doneMessage) return durableMessages;
    const index = durableMessages.findIndex((message) => message.id === doneMessage.id);
    if (index < 0) return [...durableMessages, doneMessage];
    return durableMessages[index].status === "Generating"
      ? durableMessages.map((message, i) => (i === index ? doneMessage : message))
      : durableMessages;
  }, [active, durableMessages, turn?.result?.message]);

  const messages: Array<AssistantMessageResponse | ThreadMessageLike> = (active ? durableMessages : []).map((message) => {
    if (turn?.result?.message.id === message.id && message.status === "Generating") return turn.result.message;
    if (message.id !== turn?.start?.assistantMessageId || message.status !== "Generating") return message;
    return { id: message.id, role: message.role, content: turn.text || message.text, createdAt: parseUtcInstant(message.createdAtUtc),
      status: sdkStatus(isAssistantTurnPending(turn) ? "Generating" : turn.phase === "Stopped" ? "Stopped" : turn.phase === "Failed" ? "Failed" : "Complete"),
      metadata: { custom: { durable: message } } };
  });
  if (active && turn?.start) {
    if (!messages.some((message) => message.id === turn.start?.userMessageId)) {
      const text = turn.request.choice ? offeredLabel(durableMessages, turn.request.choice) : turn.request.text;
      messages.push({ id: turn.start.userMessageId, role: "user", content: text ?? "" });
    }
    if (!messages.some((message) => message.id === turn.start?.assistantMessageId)) messages.push(turn.result?.message ?? {
      id: turn.start.assistantMessageId, role: "assistant", content: turn.text,
      status: sdkStatus(isAssistantTurnPending(turn) ? "Generating" : turn.phase === "Stopped" ? "Stopped" : turn.phase === "Failed" ? "Failed" : "Complete"),
    });
  } else if (active && turn?.result && !messages.some((message) => message.id === turn.result?.message.id)) messages.push(turn.result.message);
  const runtime = useExternalStoreRuntime({
    // La snapshot completa elimina ramas privadas anteriores al cambiar scope/conversación o clear.
    messageRepository: ExportedMessageRepository.fromArray(messages.map(convertMessage)),
    // SDK genera un placeholder propio si isRunning no tiene un tail assistant.
    // La UI usa isPending para el busy previo a start; los mensajes llevan sólo ids reales.
    messages, convertMessage, isRunning: (pendingMutations > 0 || isAssistantTurnPending(turn))
      && !!turn?.start && messages.at(-1)?.id === turn.start.assistantMessageId
      || (!turn && durableGenerating && messages.at(-1)?.role === "assistant"),
    isLoading: detail.isLoading, isDisabled: !active, isSendDisabled: !canSend && (!ui || conversationId !== null),
    unstable_enableToolInvocations: false,
    adapters: ui?.adapters,
    onNew: ui?.onNew ?? (async (message) => {
      if (message.attachments?.length) throw new MessageNotSentError();
      const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
      await send({ text, attachmentIds: [], conversationVersion: detail.data?.conversation.version });
    }),
    // La mutación ya publica su error en la UI; evita que el SDK vuelva a
    // registrarlo (incluido el ProblemDetails) como un rechazo sin manejar.
    onCancel: async () => { await stop().catch(() => undefined); },
    // Import limpia sólo la proyección del SDK. Nunca acepta escrituras en la API/caché.
    onImport: () => {},
  });
  useEffect(() => () => {
    // API pública: borra repository/export del objeto que ya no tiene UI.
    // El SDK no ofrece actualizar su última snapshot visible tras desmontar;
    // disable/scope sí reciben el adapter vacío durante el render montado.
    runtime.thread.import({ messages: [] });
  }, [runtime, lifetime, enabled]);

  return { runtime, account, state, detail, turn, messages: exposedMessages, canSend,
    canStop: active && (!!activeTurnId || isAssistantTurnPending(turn) && (!!turn?.start || turn?.phase === "sending")),
    isPending: active && (pendingMutations > 0 || isAssistantTurnPending(turn) || durablePending),
    error: active ? stopError ?? sendError ?? turn?.error ?? null : null,
    blockedCode, send, retryNetwork, retryFailed, stop, refreshState, refreshChoice };
}
