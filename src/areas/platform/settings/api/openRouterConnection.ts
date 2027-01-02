/** La cuenta que paga Plataforma, contra la API. Solo la prueba transporta la clave y el guardado usa su comprobante. */
import { api } from "@/shared/api/httpClient";
import type { components } from "@/shared/api/generated/schema";
import type { OpenRouterConnectionApi } from "@/shared/openrouter/connection";

type Schemas = components["schemas"];
type Status = Awaited<ReturnType<OpenRouterConnectionApi["get"]>>;
type Tested = Awaited<ReturnType<OpenRouterConnectionApi["test"]>>;
const path = "/api/platform/settings/integrations/openrouter";

// El panel valida cada respuesta antes de usarla. La caché de red no conserva ninguna.
export const platformOpenRouter: OpenRouterConnectionApi = {
  scope: "platform",
  get: signal => api.get<Status>(path, { signal, cache: "no-store" }),
  test: (body, key, signal) => api.post<Tested>(path + "/test", body satisfies Schemas["TestOpenRouterConnectionHttpRequest"],
    { signal, cache: "no-store", headers: { "Idempotency-Key": key } }),
  save: (body, signal) => api.put<Status>(path, body satisfies Schemas["SaveOpenRouterConnectionHttpRequest"], { signal, cache: "no-store" }),
};
