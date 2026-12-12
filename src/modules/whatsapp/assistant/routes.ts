import { lazy } from "react";
import { MessageCircleQuestion, Sparkles } from "lucide-react";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import type { ModuleGuard, ModuleRoute } from "@/shared/modules/types";
import { businessGuard } from "../access";
import { whatsappPanel } from "../navigation";
import { UnansweredTopicsBadge } from "./components/UnansweredTopicsBadge";

const Assistant = lazy(() => import("./pages/AssistantPage").then((module) => ({ default: module.AssistantPage })));
const Topics = lazy(() => import("./pages/UnansweredTopicsPage").then((module) => ({ default: module.UnansweredTopicsPage })));
const manageWhatsApp = businessGuard("whatsapp.manage");
const assistantPath = "/org/whatsapp/asistente";
export const agentEditAction = "assistant.agent.edit@1";
export const attentionEditAction = "whatsappattention.edit@1";
export const unansweredTopicsPath = "/org/whatsapp/preguntas";
export const dismissUnansweredTopicAction = "unansweredtopics.dismiss@1";
export const whatsappAssistantGuard: ModuleGuard = (me) => {
  const access = manageWhatsApp(me);
  return access === "allowed" && !me.features.includes("assistant") ? "unavailable" : access;
};

export const whatsappAssistantRoutes: readonly ModuleRoute[] = [{
  access: "business", path: assistantPath, guard: whatsappAssistantGuard, Page: Assistant,
  navigation: { placement: "panel", panel: whatsappPanel, labelKey: "whatsapp:assistant.title", icon: Sparkles },
}, {
  access: "business", path: unansweredTopicsPath, guard: whatsappAssistantGuard, Page: Topics,
  navigation: { placement: "panel", panel: whatsappPanel, labelKey: "whatsapp:topics.title", icon: MessageCircleQuestion, Badge: UnansweredTopicsBadge },
}];

export const whatsappAgentProposalActions: readonly AssistantActionAdapter[] = [
  { action: agentEditAction, href: () => assistantPath, appliedHref: () => assistantPath },
  { action: attentionEditAction, href: () => `${assistantPath}?tab=atencion`, appliedHref: () => `${assistantPath}?tab=atencion` },
  { action: dismissUnansweredTopicAction, href: () => unansweredTopicsPath },
];
