import { http } from "msw";
import type { ProblemDetails } from "@/shared/api/problemDetails";
import { server } from "./server";

// Los tres 503 de una organización en mantenimiento o sin sus datos (K1 de E10-H), como los manda el back.
// `organization-availability-contract.test.ts` los compara con los ejemplos que graba de una corrida real.
const details = {
  "Tenancy.Tenant.Maintenance": "La organización está en mantenimiento. No se hizo ningún cambio. Probá de nuevo en unos minutos.",
  "Tenancy.Tenant.ReloadRequired": "Hubo un mantenimiento en la organización. No se hizo ningún cambio. Volvé a entrar para seguir.",
  "Tenancy.Tenant.DataUnavailable": "No pudimos acceder a los datos de la organización. Probá de nuevo en unos minutos. Si era un cambio, fijate antes si quedó guardado.",
} as const;

export type OrganizationAvailabilityCode = keyof typeof details;

/** De quién es el error; sin ella, la organización de los usuarios de empresa de prueba. */
interface Organization {
  readonly id: string;
  readonly name: string;
}

export function organizationProblem(code: OrganizationAvailabilityCode, { id, name }: Organization = { id: "empresa-a", name: "Empresa A" }): ProblemDetails {
  return {
    type: "https://tools.ietf.org/html/rfc9110#section-15.6.4",
    title: "Servicio no disponible",
    status: 503,
    detail: details[code],
    code,
    organizationName: name,
    tenantId: id,
    traceId: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
  };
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
