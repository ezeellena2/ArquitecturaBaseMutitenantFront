
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import { setWhatsAppTeamAgent } from "../../teams/api/teams";
import { createWhatsAppAgent, fetchWhatsAppAgents, setWhatsAppAgentActive, testWhatsAppAgent } from "./agent";

const pathRoot = "/api/organization/whatsapp";
const pathAgents = pathRoot + "/assistant/agents";
const agentId = "00000000-0000-4000-8000-000000000301";
const teamId = "00000000-0000-4000-8000-000000000302";

describe("API de asistentes de WhatsApp", () => {
  it("pasa los filtros y el orden al listado y conserva el total de equipos", async () => {
    const listed = { id: agentId, name: "Ventas", isPrimary: false, isActive: true, teamCount: 4, teams: [{ id: teamId, name: "Norte" }] };
    server.use(http.get(pathAgents, ({ request }) => {
      const query = new URL(request.url).searchParams;
      expect(Object.fromEntries(query)).toEqual({ page: "2", pageSize: "20", search: "venta", sort: "-status", status: "active" });
      return HttpResponse.json({ items: [listed], page: 2, pageSize: 20, totalCount: 21 });
    }));
    expect((await fetchWhatsAppAgents({ page: 2, pageSize: 20, search: "venta", sort: "-status", status: "active" })).items[0]).toEqual(listed);
  });

  it("crea con clave, prueba el asistente elegido y envía la versión en cada cambio", async () => {
    server.use(
      http.post(pathAgents, async ({ request }) => {
        expect(request.headers.get("Idempotency-Key")).toBe("primer-intento");
        expect(await request.json()).toEqual({ name: "Ventas" });
        return HttpResponse.json({ id: agentId }, { status: 201 });
      }),
      http.post(pathAgents + "/" + agentId + "/test", async ({ request }) => {
        expect(await request.json()).toEqual({ inbox: "Customers", messages: ["Hola"] });
        return HttpResponse.json({ actions: [] });
      }),
      http.post(pathAgents + "/" + agentId + "/deactivation", async ({ request }) => {
        expect(await request.json()).toEqual({ version: 4 });
        return HttpResponse.json({ version: 5 });
      }),
      http.put(pathRoot + "/teams/" + teamId + "/assistant", async ({ request }) => {
        expect(await request.json()).toEqual({ assistantId: null, version: 8 });
        return HttpResponse.json({ version: 9 });
      }),
    );
    expect((await createWhatsAppAgent({ name: "Ventas" }, "primer-intento")).id).toBe(agentId);
    expect(await testWhatsAppAgent(agentId, { inbox: "Customers", messages: ["Hola"] })).toEqual({ actions: [] });
    expect(await setWhatsAppAgentActive(agentId, false, 4)).toEqual({ version: 5 });
    expect(await setWhatsAppTeamAgent(teamId, { assistantId: null, version: 8 })).toEqual({ version: 9 });
  });
});
