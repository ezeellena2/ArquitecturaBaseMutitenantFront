import type { WhatsAppChatFileResponse } from "../../api/types";
import { chatsScopeQueryRoot, fetchChatFile, type ChatsScope } from "../api/chats";
import type { PrivateFileSource } from "@/shared/hooks/usePrivateFile";

export const chatAttachmentAccept = "image/jpeg,image/png,audio/*,video/*,.pdf,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

/** Límites técnicos del canal de WhatsApp para adjuntos del chat, en MB decimales. */
export const maximumChatAttachmentBytes: Readonly<Record<WhatsAppChatFileResponse["kind"], number>> = {
  Image: 5_000_000,
  Audio: 16_000_000,
  Video: 16_000_000,
  Document: 100_000_000,
};

/** Previsualización y límite temprano. El tipo y el tamaño definitivos se validan en el servidor. */
export function chatAttachmentKind(file: File): WhatsAppChatFileResponse["kind"] {
  if (file.type.startsWith("image/")) return "Image";
  if (file.type.startsWith("audio/")) return "Audio";
  if (file.type.startsWith("video/")) return "Video";
  if (!file.type || file.type === "application/octet-stream") {
    if (/\.(?:jpe?g|png)$/i.test(file.name)) return "Image";
    if (/\.(?:aac|amr|m4a|mp3|oga|ogg|opus)$/i.test(file.name)) return "Audio";
    if (/\.(?:3gp|mp4)$/i.test(file.name)) return "Video";
  }
  return "Document";
}

export interface ChatFileLocation {
  readonly scope: ChatsScope;
  readonly conversationId: string;
}

export function chatFileSource({ scope, conversationId }: ChatFileLocation, id: string, variant: "thumbnail" | "content"): PrivateFileSource {
  return {
    queryKey: [...chatsScopeQueryRoot(scope), "file", conversationId, id, variant],
    load: (signal) => fetchChatFile(scope, conversationId, id, variant, signal),
  };
}
