/** Pedido de «Armar con la IA» de un solo uso. El historial solo recibe una referencia sin texto. */
import type { QueryClient } from "@tanstack/react-query";
import { createRequestUuid } from "@/shared/api/requestUuid";
import type { ApiSchemas, MeResponse } from "@/shared/api/types";

type Kind = NonNullable<ApiSchemas["SendAssistantMessageHttpRequest"]["authoringKind"]>;
type Scope = { access: string; userId: string; tenantId: string | null };
type Request = { id: string; prompt: string; kind: Kind };

// Solo la última intención en esta pestaña. Salir o cambiar de acceso u organización limpia el cliente.
const root = ["assistant-authoring"] as const;
const key = ({ access, userId, tenantId }: Scope) => [...root, access, userId, tenantId] as const;

export function offerAuthoringRequest(client: QueryClient, me: MeResponse, prompt: string, kind: Kind) {
  client.removeQueries({ queryKey: root });
  if (me.access !== "business" || !me.activeTenantId || !prompt.trim()) return;
  const id = createRequestUuid();
  client.setQueryData<Request>(key({ access: me.access, userId: me.id, tenantId: me.activeTenantId }), { id, prompt, kind });
  return { authoringRequestId: id };
}

export function takeAuthoringRequest(client: QueryClient, scope: Scope, state: unknown) {
  if (!state || typeof state !== "object" || !("authoringRequestId" in state)) return;
  const queryKey = key(scope);
  const request = client.getQueryData<Request>(queryKey);
  if (!request || request.id !== state.authoringRequestId) return;
  client.removeQueries({ queryKey, exact: true });
  return request;
}
