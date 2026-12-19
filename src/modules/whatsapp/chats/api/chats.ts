import { ApiError } from "@/shared/api/ApiError";
import type { components, paths } from "@/shared/api/generated/schema";
import { api, type UploadProgress } from "@/shared/api/httpClient";
import type { PageSize } from "@/shared/api/pageSizes";
import { offeredFormsQueryPart, type ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import type { ApiSchemas, PagedRequest, VersionResponse } from "@/shared/api/types";
import type { inboxPermission } from "../../access";
import type {
  AddWhatsAppNoteRequest,
  PagedResultOfWhatsAppReferenceResponse,
  PagedResultOfWhatsAppTemplateOptionResponse,
  PagedResultOfWhatsAppTransferPersonResponse,
  PagedResultOfWhatsAppTransferTeamResponse,
  SendWhatsAppFormRequest,
  SendWhatsAppFormResponse,
  SendWhatsAppMessageRequest,
  SendWhatsAppTemplateRequest,
  TransferWhatsAppConversationRequest,
  WhatsAppChatAttachmentAcceptedResponse,
  WhatsAppReferenceResponse,
  WhatsAppChatMessageResponse,
  WhatsAppConversationFilter,
  WhatsAppConversationListResponse,
  WhatsAppConversationResponse,
  WhatsAppConversationRowResponse,
  WhatsAppFormPickerRow,
  WhatsAppSendableFormsResponse,
  WhatsAppTemplateOptionResponse,
  WhatsAppTransferPersonResponse,
  WhatsAppTransferTeamResponse,
} from "../../api/types";
import { whatsappQueryRoot } from "../../api/untaken";

/** Las dos bandejas de la organización, con el segmento de su ruta (`customers/conversations`, `internal/conversations`). */
export type InboxKey = keyof typeof inboxPermission;

/** Dónde se atiende: una bandeja de la organización o las Consultas de Plataforma, con las mismas acciones. */
export type ChatsScope = { readonly kind: "organization"; readonly inbox: InboxKey } | { readonly kind: "platform" };

/** Solo las bandejas de la organización (`customers` e `internal`): las Consultas de Plataforma no mandan formularios (E14). */
export type OrganizationChatsScope = Extract<ChatsScope, { readonly kind: "organization" }>;
type ChatSchemas = components["schemas"];
export type WhatsAppAssistantAction = ChatSchemas["WhatsAppAssistantActionResponse"];
type UpdateWhatsAppPin = ChatSchemas["UpdateWhatsAppPinHttpRequest"];
type ConversationVersion = ChatSchemas["ConversationVersionHttpRequest"];

export type SendableFormsQuery = Omit<PagedRequest, "sort">;

export interface ConversationsQuery {
  readonly page: number;
  readonly pageSize: PageSize;
  readonly search?: string;
  readonly teamId?: string;
  readonly state?: NonNullable<WhatsAppConversationFilter>;
}

const conversationsPath = (scope: ChatsScope) => scope.kind === "platform"
  ? "/api/platform/whatsapp/conversations" : `/api/organization/whatsapp/${scope.inbox}/conversations`;
const conversationPath = (scope: ChatsScope, id: string) => `${conversationsPath(scope)}/${encodeURIComponent(id)}`;
const scopeKey = (scope: ChatsScope) => scope.kind === "platform" ? "platform" : scope.inbox;
const withQuery = (path: string, query: object) => { const search = toSearch(query); return search ? `${path}?${search}` : path; };
const idempotent = (key: string) => ({ headers: { "Idempotency-Key": key } });

export const chatsQueryRoot = [...whatsappQueryRoot, "chats"] as const;
/** Todo lo de una bandeja (la lista y sus conversaciones): lo que se invalida después de tomar, mandar o pasar. */
export const chatsScopeQueryRoot = (scope: ChatsScope) => [...chatsQueryRoot, scopeKey(scope)] as const;
export const conversationsQueryKey = (scope: ChatsScope, query: ConversationsQuery) => [...chatsScopeQueryRoot(scope), "list", query] as const;
export const conversationQueryKey = (scope: ChatsScope, id: string, page: PagedRequest) =>
  [...chatsScopeQueryRoot(scope), "conversation", id, page] as const;

export function fetchConversations(scope: ChatsScope, query: ConversationsQuery, signal?: AbortSignal) {
  return api.get<WhatsAppConversationListResponse>(withQuery(conversationsPath(scope), query), { signal });
}

export function fetchConversation(scope: ChatsScope, id: string, page: PagedRequest, signal?: AbortSignal) {
  return api.get<WhatsAppConversationResponse>(withQuery(conversationPath(scope, id), page), { signal });
}

export function setConversationAssistantMode(scope: OrganizationChatsScope, id: string, request: UpdateWhatsAppPin): Promise<VersionResponse> {
  return api.post(`${conversationPath(scope, id)}/assistant-mode`, request);
}

export function pinConversation(scope: OrganizationChatsScope, id: string, request: UpdateWhatsAppPin): Promise<VersionResponse> {
  return api.post(`${conversationPath(scope, id)}/pin`, request);
}

export function resolveConversation(scope: OrganizationChatsScope, id: string, request: ConversationVersion): Promise<VersionResponse> {
  return api.post(`${conversationPath(scope, id)}/resolve`, request);
}

export const assistantActionQueryKey = (scope: OrganizationChatsScope, id: string, actionId: string) =>
  [...chatsScopeQueryRoot(scope), "action", id, actionId] as const;

export function fetchAssistantAction(scope: OrganizationChatsScope, id: string, actionId: string, signal?: AbortSignal): Promise<WhatsAppAssistantAction> {
  return api.get(`${conversationPath(scope, id)}/actions/${encodeURIComponent(actionId)}`, { signal, cache: "no-store" });
}

export function sendAssistantSuggestion(scope: OrganizationChatsScope, id: string, suggestionId: string, key: string,
  fieldIds?: readonly string[]): Promise<void> {
  const body: ApiSchemas["SendWhatsAppSuggestionHttpRequest"] | undefined = fieldIds === undefined ? undefined : { fieldIds: [...fieldIds] };
  return api.post(`${conversationPath(scope, id)}/suggestions/${encodeURIComponent(suggestionId)}/send`, body, idempotent(key));
}

export function dismissAssistantSuggestion(scope: OrganizationChatsScope, id: string, suggestionId: string): Promise<void> {
  return api.post(`${conversationPath(scope, id)}/suggestions/${encodeURIComponent(suggestionId)}/dismiss`);
}

export function takeConversation(scope: ChatsScope, id: string) {
  return api.post<WhatsAppConversationRowResponse>(`${conversationPath(scope, id)}/take`);
}

/** Toma el chat si estaba sin tomar (B4); si otra persona lo tomó, 409 `TakenByOther` y el mensaje no sale. */
export function sendMessage(scope: ChatsScope, id: string, request: SendWhatsAppMessageRequest, key: string) {
  return api.post<WhatsAppChatMessageResponse>(`${conversationPath(scope, id)}/messages`, request, idempotent(key));
}

type AttachmentUpload = paths["/api/platform/whatsapp/conversations/{id}/attachments"]["post"]["requestBody"]["content"]["multipart/form-data"];
export type SendChatAttachmentInput = Omit<AttachmentUpload, "file"> & { file: File };

export function sendChatAttachment(
  scope: ChatsScope,
  id: string,
  request: SendChatAttachmentInput,
  key: string,
  signal?: AbortSignal,
  onUploadProgress?: UploadProgress,
): Promise<WhatsAppChatAttachmentAcceptedResponse> {
  const form = new FormData();
  form.append("file", request.file);
  if (request.text !== undefined) form.append("text", request.text);
  return api.postForm(`${conversationPath(scope, id)}/attachments`, form, { ...idempotent(key), signal, onUploadProgress });
}

export function fetchChatFile(
  scope: ChatsScope,
  id: string,
  fileId: string,
  variant: "thumbnail" | "content",
  signal?: AbortSignal,
): Promise<Response> {
  return api.response(`${conversationPath(scope, id)}/files/${encodeURIComponent(fileId)}/${variant}`, {
    method: "GET", signal, cache: "no-store",
    headers: { Accept: variant === "thumbnail" ? "image/jpeg" : "*/*" },
  });
}

/** Las notas nunca salen a Meta: las ve solo el equipo. */
export function addNote(scope: ChatsScope, id: string, request: AddWhatsAppNoteRequest, key: string) {
  return api.post<WhatsAppChatMessageResponse>(`${conversationPath(scope, id)}/notes`, request, idempotent(key));
}

export function transferConversation(scope: ChatsScope, id: string, request: TransferWhatsAppConversationRequest) {
  return api.post<WhatsAppConversationRowResponse>(`${conversationPath(scope, id)}/transfer`, request);
}

/** Marca como revisado un mensaje «Sin confirmar» (0066): no lo reenvía; revisarlo dos veces devuelve la primera revisión. */
export function reviewMessage(scope: ChatsScope, id: string, messageId: string) {
  return api.post<WhatsAppChatMessageResponse>(`${conversationPath(scope, id)}/messages/${encodeURIComponent(messageId)}/review`);
}

export function sendTemplate(scope: ChatsScope, id: string, request: SendWhatsAppTemplateRequest, key: string) {
  return api.post<WhatsAppChatMessageResponse>(`${conversationPath(scope, id)}/templates`, request, idempotent(key));
}

export const sendableFormsPageSize = 20 as const;

/** Dentro del chat, que la sigue releyendo con lo suyo, y marcada como formularios ofrecidos: Formularios la vuelve a leer al
 * dar de baja, borrar, copiar o reactivar uno (E17), así «Enviar formulario» no ofrece uno que ya no se puede mandar. */
export const sendableFormsQueryRoot = (scope: OrganizationChatsScope, id: string) =>
  [...chatsScopeQueryRoot(scope), offeredFormsQueryPart, id] as const;
export const sendableFormsQueryKey = (scope: OrganizationChatsScope, id: string, query: SendableFormsQuery = {}) =>
  [...sendableFormsQueryRoot(scope, id), query] as const;

/** Formularios publicados, incluidos los de solo app, disponibilidad del botón e idioma del destinatario (E14 y E20). */
export function fetchSendableForms(scope: OrganizationChatsScope, id: string, query: SendableFormsQuery = {}, signal?: AbortSignal) {
  return api.get<WhatsAppSendableFormsResponse>(withQuery(`${conversationPath(scope, id)}/forms`, optionQuery(query)), { signal });
}

/** Envía un formulario publicado desde una conversación de la organización; 202 con `sessionId` y `messageId` (E14). */
export async function sendForm(scope: OrganizationChatsScope, id: string, request: SendWhatsAppFormRequest, key: string) {
  // Si el cuerpo se cortó, el mismo POST puede recuperar el recibo con la clave original.
  try {
    const receipt = await api.post<SendWhatsAppFormResponse>(`${conversationPath(scope, id)}/forms`, request, idempotent(key));
    if (typeof receipt?.sessionId !== "string" || !receipt.sessionId.trim()
      || typeof receipt.messageId !== "string" || !receipt.messageId.trim()) throw ApiError.network();
    return receipt;
  } catch (error) {
    if (error instanceof SyntaxError) throw ApiError.network();
    throw error;
  }
}

// Las opciones se piden de a páginas con búsqueda en el servidor (`useResourceOptions`); estas rutas no ordenan.
const optionQuery = ({ page, pageSize, search }: PagedRequest) => ({ page, pageSize, search });

/** Los formularios publicados para el `Picker` del diálogo «Enviar formulario» (E14, 262 y 285: de a 20). */
export function sendableFormOptions(scope: OrganizationChatsScope, id: string): ResourceOptions<WhatsAppFormPickerRow> {
  return {
    queryKeyRoot: sendableFormsQueryRoot(scope, id),
    pageSize: sendableFormsPageSize,
    id: (form) => form.definitionId,
    queryFn: async (query, signal) => (await fetchSendableForms(scope, id, optionQuery(query), signal)).forms,
  };
}

/** CC01: los equipos a los que se puede pasar el chat, con su cantidad de personas. */
export function transferTeamOptions(scope: ChatsScope, id: string): ResourceOptions<WhatsAppTransferTeamResponse> {
  return {
    queryKeyRoot: [...chatsScopeQueryRoot(scope), "transfer", id, "teams"], id: (team) => team.id,
    queryFn: (query, signal) => api.get<PagedResultOfWhatsAppTransferTeamResponse>(
      withQuery(`${conversationPath(scope, id)}/transfer-options/teams`, optionQuery(query)), { signal }),
  };
}

/** CC01: las personas del equipo del chat, con los chats que ya tienen tomados. */
export function transferPeopleOptions(scope: ChatsScope, id: string): ResourceOptions<WhatsAppTransferPersonResponse> {
  return {
    queryKeyRoot: [...chatsScopeQueryRoot(scope), "transfer", id, "people"], id: (person) => person.id,
    queryFn: (query, signal) => api.get<PagedResultOfWhatsAppTransferPersonResponse>(
      withQuery(`${conversationPath(scope, id)}/transfer-options/people`, optionQuery(query)), { signal }),
  };
}

/** Las plantillas que se le pueden mandar, con la vista previa (CC03) y el costo estimado que calcula el back. */
export function templateOptions(scope: ChatsScope, id: string): ResourceOptions<WhatsAppTemplateOptionResponse> {
  return {
    queryKeyRoot: [...chatsScopeQueryRoot(scope), "templates", id], id: (template) => template.templateId,
    queryFn: (query, signal) => api.get<PagedResultOfWhatsAppTemplateOptionResponse>(
      withQuery(`${conversationPath(scope, id)}/template-options`, optionQuery(query)), { signal }),
  };
}

/** CC14: los equipos de la bandeja para su filtro «Equipo», con el permiso de la bandeja (los ve quien la atiende). */
export function inboxTeamOptions(scope: ChatsScope): ResourceOptions<WhatsAppReferenceResponse> {
  const path = scope.kind === "platform" ? "/api/platform/whatsapp/inbox-teams" : `/api/organization/whatsapp/${scope.inbox}/inbox-teams`;
  return {
    queryKeyRoot: [...chatsScopeQueryRoot(scope), "inbox-teams"], id: (team) => team.id,
    queryFn: (query, signal) => api.get<PagedResultOfWhatsAppReferenceResponse>(withQuery(path, optionQuery(query)), { signal }),
  };
}
