import type { ReactNode } from "react";
import { useCurrentUser } from "@/auth/useCurrentUser";
import type { conversationTopicsApi } from "@/shared/api/conversationTopics";
import { useConversationTopicCounts } from "@/shared/hooks/useConversationTopicCounts";

export function ConversationTopicsBadge({ api, children }: { api: ReturnType<typeof conversationTopicsApi>; children: (count: number) => ReactNode }) {
  const scope = useCurrentUser().data?.activeTenantId ?? null;
  const counts = useConversationTopicCounts(api, scope);
  const count = counts.data?.pending.topics ?? 0;
  return count > 0 ? children(count) : null;
}
