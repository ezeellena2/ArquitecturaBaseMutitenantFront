import { lazy } from "react";
import { MessageCircleQuestion, Sparkles } from "lucide-react";
import { z } from "zod";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import type { ModuleGuard, ModuleRoute } from "@/shared/modules/types";
import { businessGuard } from "../access";
import { whatsappPanel } from "../navigation";
import { UnansweredTopicsBadge } from "./components/UnansweredTopicsBadge";
import { NewAssistantProposalDialog } from "./components/NewAssistantDialog";
import { assistantDetailPath, assistantsPath } from "./paths";

const Assistants = lazy(() => import("./pages/AssistantsPage").then((module) => ({ default: module.AssistantsPage })));
const LegacyAssistant = lazy(() => import("./pages/LegacyAssistantPage").then((module) => ({ default: module.LegacyAssistantPage })));
const Assistant = lazy(() => import("./pages/AssistantPage").then((module) => ({ default: module.AssistantPage })));
const Topics = lazy(() => import("./pages/UnansweredTopicsPage").then((module) => ({ default: module.UnansweredTopicsPage })));
const manageWhatsApp = businessGuard("whatsapp.manage");
export const agentEditAction = "assistant.agent.edit@2";
export const agentCreateAction = "assistants.create@1";
export const agentRemoveAction = "assistants.remove@1";
export const teamAgentEditAction = "whatsappteams.assistant.edit@1";
export const attentionEditAction = "whatsappattention.edit@1";
export const unansweredTopicsPath = "/org/whatsapp/preguntas";
export const dismissUnansweredTopicAction = "unansweredtopics.dismiss@1";
const agentLocation = /^\/(?:api\/organization\/whatsapp\/assistant\/agents|org\/whatsapp\/asistentes)\/([^/]+)$/u;
export const whatsappAssistantGuard: ModuleGuard = (me) => {
  const access = manageWhatsApp(me);
  return access === "allowed" && !me.features.includes("assistant") ? "unavailable" : access;
};

export const whatsappAssistantRoutes: readonly ModuleRoute[] = [{
  access: "business", path: assistantsPath, guard: whatsappAssistantGuard, Page: Assistants,
  navigation: { placement: "panel", panel: whatsappPanel, labelKey: "whatsapp:agents.title", icon: Sparkles },
}, {
  access: "business", path: `${assistantsPath}/:assistantId`, guard: whatsappAssistantGuard, Page: Assistant,
}, {
  access: "business", path: "/org/whatsapp/asistente", guard: whatsappAssistantGuard, Page: LegacyAssistant,
}, {
  access: "business", path: unansweredTopicsPath, guard: whatsappAssistantGuard, Page: Topics,
  navigation: { placement: "panel", panel: whatsappPanel, labelKey: "whatsapp:topics.title", icon: MessageCircleQuestion, Badge: UnansweredTopicsBadge },
}];

export const whatsappAgentProposalActions: readonly AssistantActionAdapter[] = [
  { action: agentCreateAction, href: () => assistantsPath, reviewHref: assistantsPath, Dialog: NewAssistantProposalDialog,
    appliedHref: ({ appliedLocation }) => {
      const id = z.guid().safeParse(appliedLocation?.match(agentLocation)?.[1]);
      return id.success ? assistantDetailPath(id.data) : assistantsPath;
    } },
  { action: agentEditAction, href: ({ target }) => target?.id ? assistantDetailPath(target.id) : assistantsPath },
  { action: agentRemoveAction, href: () => assistantsPath },
  { action: teamAgentEditAction, href: () => "/org/whatsapp/equipos", appliedHref: () => "/org/whatsapp/equipos" },
  { action: attentionEditAction, href: () => `${assistantsPath}?tab=atencion`, appliedHref: () => `${assistantsPath}?tab=atencion` },
  { action: dismissUnansweredTopicAction, href: () => unansweredTopicsPath },
];
