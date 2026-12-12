import type { components, paths } from "./generated/schema";
import { api } from "./httpClient";
import { toSearch } from "./toSearch";
import type { VersionResponse } from "./types";

type TopicPath = "/api/organization/whatsapp/unanswered-topics" | "/api/organization/forms/missing";
type Schemas = components["schemas"];

export type ConversationTopicQuery = NonNullable<paths[TopicPath]["get"]["parameters"]["query"]>;
export type ConversationTopic = Schemas["UnansweredTopicResponse"];
export type ConversationTopicCounts = Schemas["UnansweredTopicFilterCountsResponse"];
export type ConversationTopicsPage = Schemas["PagedResultOfUnansweredTopicResponse"];
type ChangeTopicRequest = Schemas["ChangeConversationTopicHttpRequest"];

export function conversationTopicsApi(path: TopicPath, queryKeyRoot: readonly string[]) {
  const change = (id: string, action: "review" | "dismiss", request: ChangeTopicRequest, signal?: AbortSignal) =>
    api.post<VersionResponse>(`${path}/${encodeURIComponent(id)}/${action}`, request, { signal });
  return {
    queryKeyRoot,
    queryKey: (query: ConversationTopicQuery) => [...queryKeyRoot, "list", query] as const,
    countsKey: (search?: string) => [...queryKeyRoot, "counts", search ?? ""] as const,
    fetch: (query: ConversationTopicQuery, signal?: AbortSignal) =>
      api.get<ConversationTopicsPage>(`${path}${toSearch(query, true)}`, { signal }),
    counts: (search?: string, signal?: AbortSignal) =>
      api.get<ConversationTopicCounts>(`${path}/filter-counts${toSearch({ search }, true)}`, { signal }),
    review: (id: string, request: ChangeTopicRequest, signal?: AbortSignal) => change(id, "review", request, signal),
    dismiss: (id: string, request: ChangeTopicRequest, signal?: AbortSignal) => change(id, "dismiss", request, signal),
  };
}
