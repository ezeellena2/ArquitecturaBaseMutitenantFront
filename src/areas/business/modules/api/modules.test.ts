// Verifica el ámbito del pedido, su clave de reintento y la versión que protege la cancelación.
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { cancelModuleRequest, fetchOrganizationModules, organizationModulesQueryKey, requestModule } from "./modules";

const path = "/api/organization/modules";
describe("Módulos de la organización", () => {
  it("separa el listado y el detalle sin mandar una organización elegida por el cliente", async () => {
    const queries: URLSearchParams[] = [];
    server.use(http.get(path, ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json([]);
    }));

    await fetchOrganizationModules();
    await fetchOrganizationModules("único & especial");
    expect(queries.map(query => Object.fromEntries(query))).toEqual([{}, { key: "único & especial" }]);
    expect(organizationModulesQueryKey()).not.toEqual(organizationModulesQueryKey("único & especial"));
  });

  it("manda el cuerpo vacío y conserva la misma clave al repetir el pedido", async () => {
    const attempts: Array<[unknown, string | null]> = [];
    server.use(http.post(`${path}/mod%2F1/requests`, async ({ request }) => {
      attempts.push([await request.json(), request.headers.get("Idempotency-Key")]);
      return HttpResponse.json({ id: "pedido" }, { status: 201 });
    }));

    await requestModule("mod/1", "intento");
    expect(await requestModule("mod/1", "intento")).toEqual({ id: "pedido" });
    expect(attempts).toEqual([[{}, "intento"], [{}, "intento"]]);
  });

  it("cancela por identificador y versión, aunque la versión sea cero", async () => {
    let version: string | null = null;
    server.use(http.delete(`${path}/requests/pedido%2F1`, ({ request }) => {
      version = new URL(request.url).searchParams.get("version");
      return new HttpResponse(null, { status: 204 });
    }));

    await cancelModuleRequest("pedido/1", 0);
    expect(version).toBe("0");
  });
});
