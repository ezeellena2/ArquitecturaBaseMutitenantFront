import { api } from "@/shared/api/httpClient";
import type { components } from "@/shared/api/generated/schema";
import { assistantQueryKeyRoot, type AssistantScope } from "./assistant";
type Schemas = components["schemas"];
export const assistantOperationsKey = (scope: AssistantScope) => [...assistantQueryKeyRoot(scope), "operations"] as const;
export type AssistantOperationsResponse = Required<Schemas["AssistantOperationsResponse"]>;
export type UpdateAssistantOperations = Required<Schemas["UpdateAssistantOperationsHttpRequest"]> & {
  version: number; reason: string; speechModel: string; speechKeyAction: NonNullable<Schemas["AssistantKeyAction"]>;
};
export const fetchAssistantOperations = (signal?: AbortSignal) => api.get<AssistantOperationsResponse>("/api/platform/assistant/operations", { signal });
export const updateAssistantOperations = (body: UpdateAssistantOperations, key: string, signal: AbortSignal) =>
  api.put<AssistantOperationsResponse>("/api/platform/assistant/operations", body, { signal, headers: { "Idempotency-Key": key } });
