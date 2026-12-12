import { useQuery } from "@tanstack/react-query";
import type { conversationTopicsApi } from "@/shared/api/conversationTopics";

export function useConversationTopicCounts(api: ReturnType<typeof conversationTopicsApi>, scope: string | null, search?: string) {
  return useQuery({
    queryKey: [...api.countsKey(search), scope], queryFn: ({ signal }) => api.counts(search, signal),
    enabled: scope !== null, meta: { silent: true },
  });
}
