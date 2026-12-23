import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import type { FormDocumentRow } from "../types";

/** Una propuesta ya descartada puede conservar el vencimiento anterior en la respuesta. */
export function documentDeadline(document: FormDocumentRow | undefined) {
  const utc = document?.state === "Proposed" ? document.expiresAtUtc
    : document?.state === "Discarded" || document?.state === "Unclassified" ? document.deleteAtUtc : null;
  return utc ? parseUtcInstant(utc).getTime() : null;
}
