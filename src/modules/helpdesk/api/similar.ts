/** K2. El título solo viaja en el cuerpo. Las proyecciones se contrastan al regenerar el contrato de S4. */
import { api } from "@/shared/api/httpClient";
import type { ConversationMessage } from "./conversation";
import type { HelpdeskRequestListItemResponse } from "./types";

export type SimilarRequest = Pick<HelpdeskRequestListItemResponse, "id" | "number" | "title" | "status">;
export type JoinBody = { version: number; text?: string };
const requests = "/api/organization/helpdesk/requests";

export function findSimilar(title: string, signal: AbortSignal) {
  return api.post<{ items: SimilarRequest[] }>(requests + "/similar/search", { title }, { signal, cache: "no-store" });
}

export function joinRequest(id: string, body: JoinBody, key: string, signal: AbortSignal) {
  return api.post<ConversationMessage>(requests + "/" + encodeURIComponent(id) + "/joins", body, {
    signal, cache: "no-store", headers: { "Idempotency-Key": key },
  });
}
