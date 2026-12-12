import { conversationTopicsApi } from "@/shared/api/conversationTopics";
import { whatsappQueryRoot } from "../../api/untaken";

export const unansweredTopics = conversationTopicsApi("/api/organization/whatsapp/unanswered-topics", [...whatsappQueryRoot, "unanswered-topics"]);
