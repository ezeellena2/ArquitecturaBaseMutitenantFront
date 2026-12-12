import { createRequestUuid } from "@/shared/api/requestUuid";
import type { SaveWhatsAppAgentRequest, WhatsAppAgent, WhatsAppAttention } from "../api/agent";

export type AgentProfile = NonNullable<WhatsAppAgent["profile"]>;
export type AgentKnowledge = NonNullable<WhatsAppAgent["knowledge"]>;
export type AgentCase = WhatsAppAgent["cases"][number];
export type AgentAction = AgentCase["action"];
export type AgentActionKind = AgentAction["kind"];
export type AgentLimits = WhatsAppAgent["limits"];
export type AgentInbox = keyof AgentLimits & keyof WhatsAppAttention;
export type EditableInboxLimits = Omit<AgentLimits[AgentInbox], "maxReplyLength" | "repliesPerDay" | "formOffersPerDay"> & {
  maxReplyLength: number | null;
  repliesPerDay: number | null;
  formOffersPerDay: number | null;
};
export type AgentHoursDay = AgentKnowledge["hours"]["days"][number];
export type AgentSlot = AgentHoursDay["slots"][number];

export interface AgentDraft {
  profile: AgentProfile | null;
  knowledge: AgentKnowledge | null;
  cases: AgentCase[];
  limits: Record<AgentInbox, EditableInboxLimits>;
}

export const agentInboxes = ["customers", "internal"] as const satisfies readonly AgentInbox[];
export const initialIdleMinutes = 30;
export const actionKinds = ["OfferForm", "ExactReply", "AnswerFromKnowledge", "AskButtons", "Handoff", "Ignore"] as const satisfies readonly AgentActionKind[];
export const blankProfile: AgentProfile = {
  name: "", presentation: "", tone: "", scope: "", boundaries: "", unknownResponse: "", handoffMessage: "",
};
export const unknownHours: AgentHoursDay = { state: "Unknown", slots: [] };
export const blankKnowledge: AgentKnowledge = {
  business: { name: "", description: "" },
  location: { kind: "Unknown" },
  hours: { days: Array.from({ length: 7 }, () => unknownHours), specialDates: [] },
  faq: [],
};

export function toAgentDraft(read: WhatsAppAgent): AgentDraft {
  return { profile: read.profile ?? null, knowledge: read.knowledge ?? null, cases: read.cases, limits: read.limits };
}

export function toAgentWrite(draft: AgentDraft, read: WhatsAppAgent, knowledgeChanged: boolean, fallbackName: string): SaveWhatsAppAgentRequest | undefined {
  const customers = filledLimits(draft.limits.customers);
  const internal = filledLimits(draft.limits.internal);
  if (!customers || !internal) return;
  const regular = draft.cases.filter((item) => !item.isFallback);
  const fallback = draft.cases.find((item) => item.isFallback);
  const cases = draft.profile === null ? draft.cases : [...regular, fallback ?? {
    ...createAgentCase(), name: fallbackName, when: fallbackName, isFallback: true, action: { kind: "AnswerFromKnowledge" },
  }];
  return {
    version: read.version,
    profile: draft.profile,
    cases: cases.map((item, position) => ({ ...item, position })),
    limits: { customers, internal },
    ...(knowledgeChanged && draft.knowledge ? { knowledge: draft.knowledge, knowledgeVersion: read.knowledgeVersion } : {}),
  };
}

function filledLimits(limits: EditableInboxLimits): AgentLimits[AgentInbox] | undefined {
  const { maxReplyLength, repliesPerDay, formOffersPerDay } = limits;
  if (maxReplyLength === null || repliesPerDay === null || formOffersPerDay === null) return;
  return { ...limits, maxReplyLength, repliesPerDay, formOffersPerDay };
}

export const createAgentCase = (): AgentCase => ({
  id: createRequestUuid(), name: "", when: "", audience: "Both", input: "Any", action: { kind: "Ignore" }, position: 0, active: true,
});
