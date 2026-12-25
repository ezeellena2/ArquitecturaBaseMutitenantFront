import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api/httpClient";
import { optionPage, type ResourceOptions } from "@/shared/api/resourceOptions";
import type { VersionResponse } from "@/shared/api/types";
import type { AssistantCreatedModelResponse, AssistantModelListQuery, AssistantModelPricePageResponse, AssistantModelPriceResponse, CreateAssistantModelRequest, UpdateAssistantModelRequest } from "@/modules/assistant/api/types";
import { assistantQueryKeyRoot, withAssistantQuery, type AssistantScope } from "./assistant";

const path = "/api/platform/assistant/models";
export const assistantModelsRoot = (scope: AssistantScope) => [...assistantQueryKeyRoot(scope), "models"] as const;
export const assistantModelsKey = (scope: AssistantScope, query: AssistantModelListQuery) => [...assistantModelsRoot(scope), query] as const;
export async function fetchAssistantModels(query: AssistantModelListQuery, signal?: AbortSignal) {
  return api.get<AssistantModelPricePageResponse>(withAssistantQuery(path, query), { signal });
}
export function assistantModelOptions(scope: AssistantScope): ResourceOptions<AssistantModelPriceResponse, AssistantModelPricePageResponse> {
  const root = assistantModelsRoot(scope);
  return {
    queryKeyRoot: [...root, "options"],
    lookupKeyRoot: root,
    id: (model) => model.id,
    queryFn: ({ page, pageSize, search }, signal) => fetchAssistantModels({ page, pageSize, search: search ?? undefined }, signal),
  };
}

/** El modelo de transcripción se guarda con el identificador del proveedor; los demás, con su id del catálogo. */
export const isSpeechModel = (model: AssistantModelPriceResponse, saved: string) => model.provider === "OpenAI" && model.providerModelId === saved;

/** Resuelve solo los modelos guardados ausentes de la página inicial, con una lectura por vez. */
export async function fetchSavedAssistantModels(
  client: QueryClient, scope: AssistantScope, saved: readonly string[], firstPage: readonly AssistantModelPriceResponse[], signal: AbortSignal,
): Promise<AssistantModelPriceResponse[]> {
  const selected: AssistantModelPriceResponse[] = [];
  for (const value of saved) {
    const isSaved = (model: AssistantModelPriceResponse) => model.id === value || isSpeechModel(model, value);
    signal.throwIfAborted();
    if (firstPage.some(isSaved)) continue;
    const request = { page: 1, pageSize: optionPage.pageSize, search: value };
    const page = await client.fetchQuery({
      queryKey: assistantModelsKey(scope, request),
      queryFn: ({ signal: querySignal }) => fetchAssistantModels(request, querySignal),
      staleTime: 30_000,
    });
    const model = page.items.find(isSaved);
    if (model) selected.push(model);
  }
  signal.throwIfAborted();
  return selected;
}
export function createAssistantModel(body: CreateAssistantModelRequest, key: string, signal: AbortSignal) {
  return api.post<AssistantCreatedModelResponse>(path, body, { signal, headers: { "Idempotency-Key": key } });
}
export function updateAssistantModel(id: string, body: UpdateAssistantModelRequest, signal: AbortSignal) {
  return api.put<VersionResponse>(`${path}/${encodeURIComponent(id)}`, body, { signal });
}
