/** Puerto de la pantalla. El ámbito pertenece al adaptador, nunca al cuerpo que recibe el servidor. */
import { z } from "zod";
import type { MeResponse } from "@/shared/api/types";
import { activeOrganization, isSelectable } from "@/tenancy/access";

// Sin conexión, el servidor puede omitir lo que no tiene valor.
export const connectionStatus = z.object({
  version: z.uint32(), configured: z.boolean(), lastTestedAtUtc: z.iso.datetime().nullable().default(null),
  lastTestSucceeded: z.boolean().nullable().default(null), changedAtUtc: z.iso.datetime().nullable().default(null),
});
export const testResult = z.object({ success: z.boolean(), testedAtUtc: z.iso.datetime(), testId: z.guid().nullable().default(null) });
export type OpenRouterStatus = z.infer<typeof connectionStatus>;
export type OpenRouterTestResult = z.infer<typeof testResult>;
export interface OpenRouterConnectionApi {
  scope: "platform" | "organization";
  get(signal: AbortSignal): Promise<OpenRouterStatus>;
  test(body: { version: number; apiKey?: string }, key: string, signal: AbortSignal): Promise<OpenRouterTestResult>;
  save(body: { version: number; testId: string; reason: string }, signal: AbortSignal): Promise<OpenRouterStatus>;
}

// Restricciones del servicio, comunes a los dos ámbitos.
export const connectionLimits = { apiKey: 4096, reason: 500 };

export function canConnect(scope: OpenRouterConnectionApi["scope"], me: MeResponse | undefined): me is MeResponse {
  if (!me?.id) return false;
  if (scope === "platform") return me.access === "platform" && me.effectivePermissions.platform.includes("platform.settings.manage");
  const org = activeOrganization(me);
  const permissions = me.effectivePermissions.organization;
  return me.access === "business" && !!org && isSelectable(org) && permissions.includes("settings.read") && permissions.includes("settings.manage");
}
