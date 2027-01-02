/** La cuenta técnica pertenece a Plataforma. Solo la prueba transporta la clave y el guardado usa su comprobante. */
import { z } from "zod";
import { api } from "@/shared/api/httpClient";
import type { components } from "@/shared/api/generated/schema";
import { validationConstraints } from "@/shared/api/generated/validation";

type Schemas = components["schemas"];
type Contract<Name extends string, Preview> = Name extends keyof Schemas ? Schemas[Name] : Preview;
const path = "/api/platform/settings/integrations/jira";
const origin = z.string().refine(value => {
  if (!URL.canParse(value)) return false;
  const parsed = new URL(value);
  return parsed.protocol === "https:" && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.atlassian\.net$/i.test(parsed.hostname)
    && !parsed.port && !parsed.username && !parsed.password
    && (value.toLowerCase() === parsed.origin || value.toLowerCase() === parsed.origin + "/");
});
const status = z.object({
  configured: z.boolean(), version: z.uint32(), site: origin.nullish(), email: z.string().nullish(),
  lastTestedAtUtc: z.iso.datetime().nullish(), lastTestSucceeded: z.boolean().nullish(),
  changedAtUtc: z.iso.datetime().nullish(), changedBy: z.string().nullish(),
});
// Vacío con un servidor anterior o sin un módulo que use Jira. Si no es concluyente, los cuatro permisos llegan vacíos.
const permissions = z.object({
  conclusive: z.boolean(), browse: z.boolean().nullish(), create: z.boolean().nullish(),
  comment: z.boolean().nullish(), transition: z.boolean().nullish(),
});
const tested = z.object({
  version: z.uint32(), success: z.boolean(), site: origin, email: z.string(), testedAtUtc: z.iso.datetime(), testId: z.guid().nullish(),
  permissions: permissions.nullish(),
});
export type JiraStatus = z.infer<typeof status>;
export type JiraTestResult = z.infer<typeof tested>;
export type JiraPermissionsResult = z.infer<typeof permissions>;
export type JiraTest = Contract<"TestJiraConnectionHttpRequest", {
  version: number; site?: string; email?: string; apiKey?: string;
}>;
export type JiraSave = Contract<"SaveJiraConnectionHttpRequest", {
  version: number; testId: string; reason: string;
}>;

// Los límites acordados con el servidor sirven al cliente anterior hasta publicar el contrato común.
const constraints = Object.assign({
  TestJiraConnectionHttpRequest: { site: { maxLength: 2048 }, email: { maxLength: 254 }, apiKey: { maxLength: 4096 } },
  SaveJiraConnectionHttpRequest: { reason: { maxLength: 500 } },
}, validationConstraints);
export const jiraFields = { ...constraints.TestJiraConnectionHttpRequest, ...constraints.SaveJiraConnectionHttpRequest };
export const jiraSite = origin;
/** La clave es de una cuenta de servicio y el correo no. El servidor lo rechaza antes de consultar a Jira. */
export const serviceAccountEmailCode = "Settings.Jira.ServiceAccountEmailRequired";
export const jiraQueryKey = (operator: string) => ["platform", "integrations", "jira", operator] as const;

export async function fetchJiraConnection(signal: AbortSignal) {
  const result = await api.get<Contract<"JiraConnectionResponse", JiraStatus>>(path, { signal, cache: "no-store" });
  return status.parse(result);
}

export async function testJiraConnection(body: JiraTest, key: string, signal: AbortSignal) {
  const result = await api.post<Contract<"JiraConnectionTestResponse", JiraTestResult>>(path + "/test", body,
    { signal, cache: "no-store", headers: { "Idempotency-Key": key } });
  return tested.parse(result);
}

export async function saveJiraConnection(body: JiraSave, signal: AbortSignal) {
  const result = await api.put<Contract<"JiraConnectionResponse", JiraStatus>>(path, body, { signal, cache: "no-store" });
  return status.parse(result);
}
