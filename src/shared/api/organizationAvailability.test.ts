import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { organizationProblemResponse, type OrganizationAvailabilityCode } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { ApiError } from "./ApiError";
import { api } from "./httpClient";
import { listenForOrganizationReload, organizationReload } from "./organizationAvailability";

const path = "/api/organization/anything";
const received = vi.fn();
let stop: () => void;
beforeEach(() => { received.mockReset(); stop = listenForOrganizationReload(received); });
afterEach(() => stop());

const respond = (code: OrganizationAvailabilityCode) => server.use(http.all(path, () => organizationProblemResponse(code)));
const requests: Record<string, () => Promise<unknown>> = {
  "una consulta": () => api.get(path),
  "una consulta con ETag": () => api.getWithMetadata(path),
  "un alta": () => api.post(path, { name: "Rol" }),
  "una edición": () => api.put(path, { name: "Rol", version: 1 }),
  "una baja": () => api.delete(path),
  "una subida": () => api.postForm(path, new FormData()),
  "un pedido en crudo": () => api.response(path, { method: "POST" }),
  "un pedido en crudo con cookie": () => api.cookieResponse(path),
};

describe("organización en mantenimiento", () => {
  it.each(Object.keys(requests))("el cliente HTTP la avisa cuando responde %s, y el pedido falla igual", async (kind) => {
    respond("Tenancy.Tenant.Maintenance");
    const error = await requests[kind]!().catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status: 503, code: "Tenancy.Tenant.Maintenance" });
    expect(received).toHaveBeenCalledExactlyOnceWith(
      { code: "Tenancy.Tenant.Maintenance", organizationId: "empresa-a", organizationName: "Empresa A" }, error);
  });

  it("avisa también que terminó y hay que recargar", async () => {
    respond("Tenancy.Tenant.ReloadRequired");
    await expect(api.get(path)).rejects.toMatchObject({ code: "Tenancy.Tenant.ReloadRequired" });
    expect(received).toHaveBeenCalledOnce();
  });

  // La base que no responde es de ese pedido: lo dice la pantalla, como cualquier 5xx.
  it("no avisa la base que no responde ni otro 503", async () => {
    respond("Tenancy.Tenant.DataUnavailable");
    await expect(api.get(path)).rejects.toMatchObject({ code: "Tenancy.Tenant.DataUnavailable" });
    server.use(http.all(path, () => HttpResponse.json({ code: "Reports.Query.Timeout" }, { status: 503 })));
    await expect(api.get(path)).rejects.toMatchObject({ code: "Reports.Query.Timeout" });
    expect(received).not.toHaveBeenCalled();
  });

  it("un pedido que la pantalla ya cortó no avisa", async () => {
    const controller = new AbortController();
    server.use(http.get(path, () => { controller.abort(); return organizationProblemResponse("Tenancy.Tenant.Maintenance"); }));
    await expect(api.get(path, { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(received).not.toHaveBeenCalled();
  });

  it("sin decir de qué organización es, es un 5xx cualquiera", () => {
    expect(organizationReload(ApiError.client(503, "Tenancy.Tenant.Maintenance"))).toBeNull();
    expect(organizationReload(new Error("Tenancy.Tenant.Maintenance"))).toBeNull();
  });
});
