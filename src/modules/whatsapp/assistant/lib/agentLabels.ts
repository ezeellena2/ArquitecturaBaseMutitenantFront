import type { AgentActionKind, AgentCase, AgentHoursDay } from "./agentDraft";

export const actionLabels: Record<AgentActionKind, string> = {
  OfferForm: "assistant.actions.OfferForm", ExactReply: "assistant.actions.ExactReply",
  AnswerFromKnowledge: "assistant.actions.AnswerFromKnowledge", AskButtons: "assistant.actions.AskButtons",
  Handoff: "assistant.actions.Handoff", Ignore: "assistant.actions.Ignore",
  ProposeAuthoring: "assistant.cases.authoring.title",
};

/** Lo mismo, en corto: el segundo dato de la fila de un caso. */
export const actionShortLabels: Record<AgentActionKind, string> = {
  OfferForm: "assistant.cases.short.OfferForm", ExactReply: "assistant.cases.short.ExactReply",
  AnswerFromKnowledge: "assistant.cases.short.AnswerFromKnowledge", AskButtons: "assistant.cases.short.AskButtons",
  Handoff: "assistant.cases.short.Handoff", Ignore: "assistant.actions.Ignore",
  ProposeAuthoring: "assistant.cases.authoring.title",
};

export const audienceLabels: Record<AgentCase["audience"], string> = {
  Customers: "assistant.customers", Internal: "assistant.internal", Both: "assistant.both",
};

export const inputLabels: Record<AgentCase["input"], string> = {
  Any: "assistant.cases.anyInput", Text: "assistant.cases.textInput", Audio: "assistant.cases.audioInput",
  Document: "assistant.cases.documentInput",
};

export const hourStateLabels: Record<AgentHoursDay["state"], string> = {
  Unknown: "assistant.knowledge.hoursUnknown", Open: "assistant.knowledge.hoursOpen",
  Closed: "assistant.knowledge.hoursClosed", AllDay: "assistant.knowledge.hoursAllDay",
};
