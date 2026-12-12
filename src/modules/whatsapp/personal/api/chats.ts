import { api } from "@/shared/api/httpClient";
import { toSearch } from "@/shared/api/toSearch";
import type { ApiPaths, ApiSchemas } from "@/shared/api/types";
import { personalMessagesQueryRoot } from "./messages";

const chatsPath = "/api/me/whatsapp/chats";
type AccountChatsQuery = NonNullable<ApiPaths[typeof chatsPath]["get"]["parameters"]["query"]>;
type LinkChatRequest = ApiPaths["/api/me/whatsapp/chats/{linkId}/link"]["post"]["requestBody"]["content"]["application/json"];
export type AccountWhatsAppChat = ApiSchemas["PersonalWhatsAppChatResponse"];
type AccountChatsPage = ApiSchemas["PagedResultOfPersonalWhatsAppChatResponse"];
export const accountChatsQueryKey = (query: AccountChatsQuery) => [...personalMessagesQueryRoot, "account-chats", query] as const;

export function listAccountWhatsAppChats(query: AccountChatsQuery, signal?: AbortSignal) {
  return api.get<AccountChatsPage>(`${chatsPath}${toSearch(query, true)}`, { signal });
}

export function sendChatLinkCode(linkId: string, key: string) {
  return api.post<ApiSchemas["RequestLoginCodeResponse"]>(`${chatsPath}/${encodeURIComponent(linkId)}/code`, undefined, { headers: { "Idempotency-Key": key } });
}

export function linkAccountWhatsAppChat(linkId: string, request: LinkChatRequest, key: string) {
  return api.post<AccountWhatsAppChat>(`${chatsPath}/${encodeURIComponent(linkId)}/link`, request, { headers: { "Idempotency-Key": key } });
}
