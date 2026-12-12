import type { components, paths } from "@/shared/api/generated/schema";
import { api } from "@/shared/api/httpClient";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import { whatsappQueryRoot } from "../../api/untaken";

type Schemas = components["schemas"];

export type WhatsAppAgent = Schemas["ConversationAgentResponse"];
export type SaveWhatsAppAgentRequest = Schemas["SaveWhatsAppAgentHttpRequest"];
export type WhatsAppAgentSaved = Schemas["ConversationAgentSavedResponse"];
export type TestWhatsAppAgentRequest = Schemas["TestWhatsAppAgentHttpRequest"];
export type WhatsAppAgentTest = Schemas["ConversationAgentTestResponse"];
export type WhatsAppAttention = Schemas["WhatsAppAttentionResponse"];
type FormOptionsOperation = paths["/api/organization/whatsapp/assistant/agent/form-options"]["get"];
type FormOptionsPage = FormOptionsOperation["responses"][200]["content"]["application/json"];
export type WhatsAppAgentFormOption = FormOptionsPage["items"][number];

const base = "/api/organization/whatsapp";
const agentPath = `${base}/assistant/agent`;
const attentionPath = `${base}/attention`;

export const whatsAppAgentQueryKey = [...whatsappQueryRoot, "agent"] as const;
export const whatsAppAttentionQueryKey = [...whatsappQueryRoot, "attention"] as const;

export function whatsAppAgentFormOptions(tenantId: string | null): ResourceOptions<WhatsAppAgentFormOption> {
  return {
    queryKeyRoot: [...whatsAppAgentQueryKey, tenantId, "form-options"],
    id: (option) => option.id,
    queryFn: ({ page, pageSize, search }, signal) =>
      api.get(`${agentPath}/form-options${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export function fetchWhatsAppAgent(signal?: AbortSignal): Promise<WhatsAppAgent> {
  return api.get(agentPath, { signal });
}

export function saveWhatsAppAgent(request: SaveWhatsAppAgentRequest, signal?: AbortSignal): Promise<WhatsAppAgentSaved> {
  return api.put(agentPath, request, { signal });
}

export function testWhatsAppAgent(request: TestWhatsAppAgentRequest, signal?: AbortSignal): Promise<WhatsAppAgentTest> {
  return api.post(`${agentPath}/test`, request, { signal });
}

export function fetchWhatsAppAttention(signal?: AbortSignal): Promise<WhatsAppAttention> {
  return api.get(attentionPath, { signal });
}

export function saveWhatsAppAttention(request: WhatsAppAttention, signal?: AbortSignal): Promise<WhatsAppAttention> {
  return api.put(attentionPath, request, { signal });
}
