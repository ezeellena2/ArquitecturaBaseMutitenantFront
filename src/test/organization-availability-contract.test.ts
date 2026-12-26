import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { organizationReload } from "@/shared/api/organizationAvailability";
import i18n, { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "./mocks/handlers";
import { organizationProblem, type OrganizationAvailabilityCode } from "./mocks/organizationAvailability";

const codes = ["Tenancy.Tenant.Maintenance", "Tenancy.Tenant.ReloadRequired", "Tenancy.Tenant.DataUnavailable"] as const satisfies readonly OrganizationAvailabilityCode[];
const source = path.resolve(import.meta.dirname, "../../../ArquitecturaBaseMutitenant/docs/contracts/examples/organization-availability.json");

const problem = z.strictObject({
  type: z.url(), title: z.string().min(1), status: z.literal(503), detail: z.string().min(1), code: z.enum(codes),
  organizationName: z.string().min(1), tenantId: z.guid(), traceId: z.string().min(1),
});
const recording = z.strictObject({ examples: z.array(z.strictObject({
  name: z.string(), method: z.enum(["GET", "POST", "PUT", "DELETE"]), path: z.string().startsWith("/api/"), status: z.literal(503), body: problem,
})).min(1) });

// K1 (E10-H): lo que responde de verdad el back cuando la organización está en mantenimiento, ya terminó o su base no responde.
// Lo graba de una corrida real (`TenantAvailabilityContractTests`).
describe("contrato de una organización que no está disponible", () => {
  beforeAll(() => configureI18n(referenceDataFixture().cultures));
  const bodies = () => recording.parse(JSON.parse(readFileSync(source, "utf8"))).examples.map((example) => example.body);

  it.each(codes)("%s llega con la forma que lee el front y con su texto en español y en inglés", (code) => {
    const recorded = bodies().filter((body) => body.code === code);
    expect(new Set(recorded.map((body) => body.detail)).size).toBe(2);
    for (const body of recorded) {
      const error = new ApiError(503, body);
      // El mantenimiento lo dice la app entera, con su propio texto; la base que no responde, la pantalla, con el del back.
      const ofThePage = code === "Tenancy.Tenant.DataUnavailable";
      expect(apiErrorMessage(error, i18n.t)).toBe(ofThePage ? body.detail : "");
      expect(organizationReload(error)).toEqual(ofThePage ? null : { code, organizationId: body.tenantId, organizationName: body.organizationName });
    }
  });

  it.each([["es-AR", "Servicio no disponible"], ["en-US", "Service unavailable"]])("el doble de las pruebas contesta lo grabado en el idioma de la app (%s)", async (culture, title) => {
    await changeCulture(culture);
    const recorded = bodies().filter((body) => body.title === title);
    const { tenantId: id, organizationName: name } = recorded[0]!;
    for (const code of codes) expect(recorded).toContainEqual(organizationProblem(code, { id, name }));
  });
});
