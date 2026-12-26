import { readFileSync } from "node:fs";
import path from "node:path";
import { http } from "msw";
import type { OrganizationReloadCode } from "@/shared/api/organizationAvailability";
import type { ProblemDetails } from "@/shared/api/problemDetails";
import { effectiveCulture } from "@/shared/i18n";
import { server } from "./server";

// Los tres 503 de una organización en mantenimiento o sin sus datos (K1 de E10-H), con lo que el back grabó de una corrida real.
// `organization-availability-contract.test.ts` controla su forma.
export type OrganizationAvailabilityCode = OrganizationReloadCode | "Tenancy.Tenant.DataUnavailable";
const recording: { examples: readonly { name: string; body: ProblemDetails }[] } = JSON.parse(readFileSync(
  path.resolve(import.meta.dirname, "../../../../ArquitecturaBaseMutitenant/docs/contracts/examples/organization-availability.json"), "utf8"));

/** De quién es el error; sin ella, la organización de los usuarios de empresa de prueba. */
interface Organization {
  readonly id: string;
  readonly name: string;
}

/** El error en el idioma de la app, como lo traduce el back. */
export function organizationProblem(code: OrganizationAvailabilityCode, { id, name }: Organization = { id: "empresa-a", name: "Empresa A" }): ProblemDetails {
  const language = effectiveCulture()?.startsWith("en") ? "en inglés" : "en español";
  const example = recording.examples.find((item) => item.body.code === code && item.name.endsWith(language));
  if (!example) throw new Error(`El back no grabó ${code} ${language}`);
  return { ...example.body, organizationName: name, tenantId: id };
}

/** Los avisos en vivo se cortan al llamar a lo que devuelve: el servidor cierra el canal y contesta el error al que se abre después. */
export function cutLiveNotices(code: OrganizationAvailabilityCode): () => void {
  let cut = (): void => {};
  const closed = new Promise<void>((resolve) => { cut = resolve; });
  server.use(http.get("/api/live-notices", async () => { await closed; return organizationProblemResponse(code); }));
  return cut;
}

/** La respuesta entera, para un handler de MSW o un `fetch` simulado. */
export function organizationProblemResponse(code: OrganizationAvailabilityCode, organization?: Organization): Response {
  return new Response(JSON.stringify(organizationProblem(code, organization)), {
    status: 503, headers: { "content-type": "application/problem+json" },
  });
}
