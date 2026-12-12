import { lazy } from "react";
import { Sparkles } from "lucide-react";
import type { ModuleGuard, ModuleRoute } from "@/shared/modules/types";
import { businessGuard } from "../access";
import { whatsappPanel } from "../navigation";

const Assistant = lazy(() => import("./pages/AssistantPage").then((module) => ({ default: module.AssistantPage })));
const manageWhatsApp = businessGuard("whatsapp.manage");
const guard: ModuleGuard = (me) => {
  const access = manageWhatsApp(me);
  return access === "allowed" && !me.features.includes("assistant") ? "unavailable" : access;
};

export const whatsappAssistantRoutes: readonly ModuleRoute[] = [{
  access: "business", path: "/org/whatsapp/asistente", guard, Page: Assistant,
  navigation: { placement: "panel", panel: whatsappPanel, phone: true, labelKey: "whatsapp:assistant.title", icon: Sparkles },
}];
