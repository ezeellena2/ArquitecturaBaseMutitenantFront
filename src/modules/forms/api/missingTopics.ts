import { conversationTopicsApi } from "@/shared/api/conversationTopics";
import { formsQueryRoot } from "./catalogs";

export const missingFormTopics = conversationTopicsApi("/api/organization/forms/missing", [...formsQueryRoot, "missing"]);
