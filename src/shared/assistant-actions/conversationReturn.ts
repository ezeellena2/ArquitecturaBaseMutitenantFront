/**
 * La conversación que «Volver al Asistente» reabre: viaja en el `state` de la navegación, nunca en la dirección (ADR 0068 §9).
 * El Asistente la toma una sola vez, al montarse, y la saca del historial: recargar la página, volver atrás o elegir otra no
 * la trae de nuevo.
 */
const conversationKey = "assistantConversationId";

export function withAssistantConversation(conversationId: string | undefined): { readonly [conversationKey]: string } | undefined {
  return conversationId ? { [conversationKey]: conversationId } : undefined;
}

/** La conversación pedida y lo demás del `state`, que sigue siendo de quien lo puso. */
export function takeAssistantConversation(state: unknown): { readonly conversationId: string | null; readonly rest: unknown } {
  if (typeof state !== "object" || state === null || !(conversationKey in state)) return { conversationId: null, rest: state };
  const { [conversationKey]: value, ...rest } = state as Record<string, unknown>;
  return { conversationId: typeof value === "string" && value !== "" ? value : null, rest: Object.keys(rest).length > 0 ? rest : null };
}
