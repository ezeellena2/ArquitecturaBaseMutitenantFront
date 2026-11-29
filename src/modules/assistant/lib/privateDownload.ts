import type { AssistantOperationContext } from "../hooks/useAssistantOperations";
import { ApiError } from "@/shared/api/ApiError";
import { saveBlobAs } from "@/shared/lib/saveFile";

/**
 * Guarda un archivo privado del chat solo si es de un tipo admitido y la operación sigue viva: si termina mientras se lee el
 * Blob, no se crea la URL; si termina después, `saveBlobAs` la libera enseguida con la señal de la operación.
 */
export async function saveAssistantDownload(response: Response, name: string, allowed: readonly string[], context: AssistantOperationContext): Promise<void> {
  context.assertActive();
  const mediaType = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (!mediaType || !allowed.includes(mediaType)) throw new ApiError(422, { code: "Assistant.Attachment.UnsupportedType" });
  const blob = await response.blob();
  context.assertActive();
  saveBlobAs(blob, name, { signal: context.signal });
}
