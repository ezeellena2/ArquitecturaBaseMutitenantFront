/** K2. Los permisos de la ficha y los comprobantes de lectura pertenecen al acceso vigente. */
import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type { components } from "@/shared/api/generated/schema";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { HelpdeskDeliveryState, HelpdeskRequestDetailResponse } from "./types";

// Durante la convivencia con S1, los dobles de K2 permiten comprobar la vista sin editar el generado.
type Schema = components["schemas"];
type Contract<Name extends string, Preview> = Name extends keyof Schema ? Schema[Name] : Preview;
// Los servidores S1 todavía no publican estos dos campos. Los límites de K2 se reemplazan juntos al regenerar.
const limits = Object.assign({
  HelpdeskReplyHttpRequest: { text: { maxLength: 4000 } },
  HelpdeskConfirmationHttpRequest: { text: { maxLength: 3985 } },
}, validationConstraints);
export const replyLimit = limits.HelpdeskReplyHttpRequest.text.maxLength;
export const explanationLimit = limits.HelpdeskConfirmationHttpRequest.text.maxLength;

export type ConversationDetail = HelpdeskRequestDetailResponse & {
  version?: number;
  resolution?: string | null;
  confirmUntilUtc?: string | null;
  can: { reply?: boolean; confirm?: boolean; delete?: boolean; refresh?: boolean };
};
export type ConversationMessage = Contract<"HelpdeskMessageResponse", {
  id: string;
  authorName?: string | null;
  fromSupport: boolean;
  text: string;
  createdAtUtc: string;
  editedAtUtc?: string | null;
  deliveryState: HelpdeskDeliveryState;
}>;
export type ConversationPage = Contract<"HelpdeskMessagePageResponse", {
  items: ConversationMessage[];
  nextCursor?: string | null;
  hasMore: boolean;
  seenRevision?: number | null;
  receipt?: string | null;
}>;
type Seen = Contract<"HelpdeskSeenHttpRequest", { seenRevision: number; receipt: string }>;
type Confirmation = Contract<"HelpdeskConfirmationHttpRequest", { fixed: boolean; resolution: string; text?: string }>;

const path = (id: string) => `/api/organization/helpdesk/requests/${encodeURIComponent(id)}`;
const write = (key: string, signal: AbortSignal): RequestInit => ({
  signal, cache: "no-store", headers: { "Idempotency-Key": key },
});

export function fetchMessages(id: string, after: string | null, pageSize: number, signal: AbortSignal) {
  return api.get<ConversationPage>(`${path(id)}/messages${toSearch({ after, pageSize }, true)}`, { signal, cache: "no-store" });
}

export function markSeen(id: string, body: Seen, signal: AbortSignal) {
  return api.put<void>(`${path(id)}/seen`, body, { signal, cache: "no-store" });
}

export function sendReply(id: string, text: string, key: string, signal: AbortSignal) {
  const body: Contract<"HelpdeskReplyHttpRequest", { text: string }> = { text };
  return api.post<ConversationMessage>(`${path(id)}/replies`, body, write(key, signal));
}

export function confirmResolution(id: string, body: Confirmation, key: string, signal: AbortSignal) {
  return api.post<void>(`${path(id)}/confirmation`, body, write(key, signal));
}

export function refreshRequest(id: string, key: string, signal: AbortSignal) {
  return api.post<void>(`${path(id)}/refresh`, undefined, write(key, signal));
}

export function deleteRequest(id: string, version: number, signal: AbortSignal) {
  return api.delete<void>(path(id) + toSearch({ version }, true), { signal, cache: "no-store" });
}
