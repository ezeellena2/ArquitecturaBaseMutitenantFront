
import type { components, paths } from "@/shared/api/generated/schema";
import { api } from "@/shared/api/httpClient";
import type { ResourceOptions } from "@/shared/api/resourceOptions";
import { toSearch } from "@/shared/api/toSearch";
import { whatsappQueryRoot } from "../../api/untaken";

type Schemas = components["schemas"];

export type WhatsAppAgent = Schemas["WhatsAppAgentDetailResponse"];
export type SaveWhatsAppAgentRequest = Schemas["SaveWhatsAppAgentHttpRequest"];
export type WhatsAppAgentSaved = Schemas["ConversationAgentSavedResponse"];
export type TestWhatsAppAgentRequest = Schemas["TestWhatsAppAgentHttpRequest"];
export type WhatsAppAgentTest = Schemas["ConversationAgentTestResponse"];
export type WhatsAppAttention = Schemas["WhatsAppAttentionResponse"];
export type CreateWhatsAppAgentRequest = Schemas["CreateWhatsAppAgentHttpRequest"];
export type WhatsAppAgentListItem = Schemas["WhatsAppAgentListItemResponse"];
export type WhatsAppAgentList = Schemas["PagedResultOfWhatsAppAgentListItemResponse"];
export type WhatsAppAgentFilterCounts = Schemas["WhatsAppAgentFilterCountsResponse"];
type FormOptionsOperation = paths["/api/organization/whatsapp/assistant/agent/form-options"]["get"];
type FormOptionsPage = FormOptionsOperation["responses"][200]["content"]["application/json"];
export type WhatsAppAgentFormOption = FormOptionsPage["items"][number];
export type WhatsAppAgentListQuery = NonNullable<paths["/api/organization/whatsapp/assistant/agents"]["get"]["parameters"]["query"]>;

const base = "/api/organization/whatsapp";
const agentsPath = `${base}/assistant/agents`;
const agentPath = (agentId: string) => `${agentsPath}/${encodeURIComponent(agentId)}`;
const attentionPath = `${base}/attention`;

export const whatsAppAgentQueryRoot = [...whatsappQueryRoot, "agents"] as const;
export const whatsAppAgentDirectoryKey = (tenantId: string | null, query: WhatsAppAgentListQuery) => [...whatsAppAgentQueryRoot, tenantId, "list", query] as const;
export const whatsAppAgentCountKey = (tenantId: string | null, search?: string) => [...whatsAppAgentQueryRoot, tenantId, "counts", search] as const;
export const whatsAppAgentQueryKey = (tenantId: string | null, agentId: string) => [...whatsAppAgentQueryRoot, tenantId, "detail", agentId] as const;
export const whatsAppAttentionQueryKey = [...whatsappQueryRoot, "attention"] as const;

export function whatsAppAgentFormOptions(tenantId: string | null): ResourceOptions<WhatsAppAgentFormOption> {
  return {
    queryKeyRoot: [...whatsAppAgentQueryRoot, tenantId, "form-options"],
    id: (option) => option.id,
    queryFn: ({ page, pageSize, search }, signal) =>
      api.get(`${base}/assistant/agent/form-options${toSearch({ page, pageSize, search }, true)}`, { signal }),
  };
}

export function whatsAppAgentOptions(tenantId: string | null): ResourceOptions<WhatsAppAgentListItem> {
  return {
    queryKeyRoot: [...whatsAppAgentQueryRoot, tenantId, "options"],
    id: (agent) => agent.id,
    queryFn: ({ page, pageSize, search }, signal) => fetchWhatsAppAgents({ page, pageSize, search: search ?? undefined }, signal),
  };
}

export function fetchWhatsAppAgents(query: WhatsAppAgentListQuery, signal?: AbortSignal): Promise<WhatsAppAgentList> {
  return api.get(`${agentsPath}${toSearch(query, true)}`, { signal });
}

export function fetchWhatsAppAgentCounts(search?: string, signal?: AbortSignal): Promise<WhatsAppAgentFilterCounts> {
  return api.get(`${agentsPath}/filter-counts${toSearch({ search }, true)}`, { signal });
}

export function createWhatsAppAgent(request: CreateWhatsAppAgentRequest, idempotencyKey: string): Promise<WhatsAppAgent> {
  return api.post(agentsPath, request, { headers: { "Idempotency-Key": idempotencyKey } });
}

export function fetchWhatsAppAgent(agentId: string, signal?: AbortSignal): Promise<WhatsAppAgent> {
  return api.get(agentPath(agentId), { signal });
}

export function saveWhatsAppAgent(agentId: string, request: SaveWhatsAppAgentRequest, signal?: AbortSignal): Promise<WhatsAppAgentSaved> {
  return api.put(agentPath(agentId), request, { signal });
}

export function testWhatsAppAgent(agentId: string, request: TestWhatsAppAgentRequest, signal?: AbortSignal): Promise<WhatsAppAgentTest> {
  return api.post(`${agentPath(agentId)}/test`, request, { signal });
}

export function setWhatsAppAgentActive(agentId: string, active: boolean, version: number): Promise<Schemas["VersionResponse"]> {
  return api.post(`${agentPath(agentId)}/${active ? "reactivation" : "deactivation"}`, { version });
}

export function fetchWhatsAppAttention(signal?: AbortSignal): Promise<WhatsAppAttention> {
  return api.get(attentionPath, { signal });
}

export function saveWhatsAppAttention(request: WhatsAppAttention, signal?: AbortSignal): Promise<WhatsAppAttention> {
  return api.put(attentionPath, request, { signal });
}
