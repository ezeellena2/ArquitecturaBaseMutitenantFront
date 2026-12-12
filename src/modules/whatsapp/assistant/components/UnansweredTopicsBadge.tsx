import type { ComponentProps } from "react";
import { ConversationTopicsBadge } from "@/shared/ui/ConversationTopicsBadge";
import { unansweredTopics } from "../api/unansweredTopics";

export function UnansweredTopicsBadge({ children }: Pick<ComponentProps<typeof ConversationTopicsBadge>, "children">) {
  return <ConversationTopicsBadge api={unansweredTopics}>{children}</ConversationTopicsBadge>;
}
