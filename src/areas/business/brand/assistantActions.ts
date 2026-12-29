/** La propuesta abre Marca para revisar los cambios y guardarlos en la pantalla (ADR 0068). */
import type { AssistantActionAdapter } from "@/shared/assistant-actions";

const path = "/org/marca";
export const brandAssistantActions: readonly AssistantActionAdapter[] = [
  { action: "brand.edit@1", href: () => path, appliedHref: () => path, reviewHref: path },
];
