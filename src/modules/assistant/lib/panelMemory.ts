/**
 * Lo que el panel recuerda al cerrarse, para seguir al volver a abrirlo: qué conversación tenía y lo que quedó escrito en la
 * caja, nunca los mensajes. Cerrado no queda montado: en el Inicio habría dos sesiones, y una borra las consultas de la otra.
 */
import type { QueryClient } from "@tanstack/react-query";
import type { AssistantScope } from "../api/assistant";
import { setRuntimeData } from "../runtime/useAssistantRuntime";

export interface PanelMemory {
  readonly conversationId: string | null;
  readonly text: string;
}

const nothing: PanelMemory = { conversationId: null, text: "" };

// Fuera de `assistantQueryKeyRoot`, que cada sesión borra al cerrarse. Lo borra el `queryClient.clear()` de cambiar de acceso o
// de organización y de salir, y la clave separa además a cada persona en cada organización.
const memoryKey = (scope: AssistantScope) => ["assistant-panel", scope.access, scope.tenantId, scope.userId] as const;

// El panel puede estar cerrado o abierto al elegir un ejemplo. Solo el panel del mismo acceso lo recoge.
export const panelExampleKey = (scope: AssistantScope) => [...memoryKey(scope), "example"] as const;

export function offerPanelExample(client: QueryClient, scope: AssistantScope, text: string): void {
  setRuntimeData(client, panelExampleKey(scope), text);
}

export function readPanelMemory(client: QueryClient, scope: AssistantScope): PanelMemory {
  return client.getQueryData<PanelMemory>(memoryKey(scope)) ?? nothing;
}

export function rememberInPanel(client: QueryClient, scope: AssistantScope, change: Partial<PanelMemory>): void {
  setRuntimeData<PanelMemory>(client, memoryKey(scope), { ...readPanelMemory(client, scope), ...change });
}

/** Una conversación borrada desde cualquier lado: el panel no la vuelve a pedir ni repone lo que se le estaba escribiendo. */
export function forgetPanelConversation(client: QueryClient, scope: AssistantScope, conversationId: string): void {
  if (readPanelMemory(client, scope).conversationId === conversationId) rememberInPanel(client, scope, nothing);
}
