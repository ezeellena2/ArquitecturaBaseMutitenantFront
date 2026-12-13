import type { ApiSchemas, MeResponse } from "@/shared/api/types";
import { homeOf } from "@/tenancy/access";

type AssistantAuthoringKind = NonNullable<ApiSchemas["SendAssistantMessageHttpRequest"]["authoringKind"]>;
type AuthoringPermission = "forms.manage" | "formcatalogs.manage";

export function canStartAuthoring(me: MeResponse, permission?: AuthoringPermission): boolean {
  const granted = me.effectivePermissions.organization;
  return me.access === "business" && me.features.includes("forms") && me.features.includes("assistant")
    && granted.includes("assistant.use")
    && (permission ? granted.includes(permission) : granted.includes("forms.manage") || granted.includes("formcatalogs.manage"));
}

export function startAuthoring(phone: boolean, prompt: string, kind: AssistantAuthoringKind) {
  const home = homeOf("business");
  return { to: phone ? `${home}/asistente` : home, state: { authoringPrompt: prompt, authoringKind: kind } };
}
