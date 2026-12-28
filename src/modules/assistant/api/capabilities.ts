/** Catálogo de la sesión actual. El inventario de Plataforma tiene ruta y permisos propios. */
import { api } from "@/shared/api/httpClient";
import { assistantPath, withAssistantQuery, type AssistantScope } from "./assistant";
import type { AssistantCapabilitiesResponse } from "./types";

export type CatalogView = "mine" | "organization" | "platform";

export function fetchCapabilities(scope: AssistantScope, view: CatalogView, signal?: AbortSignal) {
  const path = view === "platform" ? "/api/platform/assistant/catalog"
    : withAssistantQuery(`${assistantPath(scope)}/capabilities`, { all: view === "organization" });
  return api.get<AssistantCapabilitiesResponse>(path, { signal });
}
