import type { ComponentProps } from "react";
import { ConversationTopicsBadge } from "@/shared/ui/ConversationTopicsBadge";
import { missingFormTopics } from "../api/missingTopics";

export function MissingFormsBadge({ children }: Pick<ComponentProps<typeof ConversationTopicsBadge>, "children">) {
  return <ConversationTopicsBadge api={missingFormTopics}>{children}</ConversationTopicsBadge>;
}
