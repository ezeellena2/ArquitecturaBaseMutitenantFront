import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { pickerName } from "@/test/picker";
import { mountWhatsApp, whatsappMember } from "../../test/support";
import type { SaveWhatsAppAgentRequest, TestWhatsAppAgentRequest, WhatsAppAgent, WhatsAppAttention } from "../api/agent";

const location = "/org/whatsapp/asistente";
const basePath = "/api/organization/whatsapp";
const agentPath = `${basePath}/assistant/agent`;
const attentionPath = `${basePath}/attention`;
const me = () => ({ ...whatsappMember("whatsapp.manage", "whatsapp.customers"), features: ["whatsapp", "assistant"] });
const defaultLimit = { maxReplyLength: 400, repliesPerDay: 20, formOffersPerDay: 2 };
const defaultAgent = (): WhatsAppAgent => ({
  profile: { name: "Delta", presentation: "Asistente de Delta", tone: "Breve", scope: "Ventas", boundaries: "", unknownResponse: "", handoffMessage: "" },
  cases: [], limits: { customers: defaultLimit, internal: defaultLimit }, version: 11, knowledgeVersion: 4,
  maximums: { maxReplyLength: 600, maxRepliesPerDay: 30, maxFormOffersPerDay: 50 },
});
const defaultAttention = (): WhatsAppAttention => ({
  customers: { mode: "Assistant", returnRule: "Idle", version: 21, idleMinutes: 30 },
  internal: { mode: "Person", returnRule: "Never", version: 22, idleMinutes: null },
});

describe("Asistente de WhatsApp", () => {
  beforeEach(() => {
    server.use(http.get(`${basePath}/untaken`, () => HttpResponse.json({ customers: 0, internal: null })),
      http.get(`${agentPath}/form-options`, () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0 })));
  });

  it("guarda los cambios de Perfil y Atención por separado y se recupera de un 409 sin repetir el perfil", async () => {
    let agent = defaultAgent();
    let attention = defaultAttention();
    const writes = { agent: [] as SaveWhatsAppAgentRequest[], attention: [] as WhatsAppAttention[] };
    server.use(
      http.get(agentPath, () => HttpResponse.json(agent)),
      http.get(attentionPath, () => HttpResponse.json(attention)),
      http.put(agentPath, async ({ request }) => {
        const body = await request.json() as SaveWhatsAppAgentRequest;
        writes.agent.push(body);
        agent = { ...agent, profile: body.profile, cases: body.cases ?? [], version: 12 };
        return HttpResponse.json({ version: 12, knowledgeVersion: 4 });
      }),
      http.put(attentionPath, async ({ request }) => {
        const body = await request.json() as WhatsAppAttention;
        writes.attention.push(body);
        if (writes.attention.length === 1) {
          attention = { ...attention, customers: { ...attention.customers, idleMinutes: 45, version: 31 } };
          return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
        }
        attention = { ...body, customers: { ...body.customers, version: 32 } };
        return HttpResponse.json(attention);
      }),
    );
    const app = mountWhatsApp(me(), location);
    fireEvent.change(await screen.findByRole("textbox", { name: "Nombre" }), { target: { value: "Delta Ventas" } });
    expect(screen.getByRole("button", { name: "Probar" })).toHaveAttribute("aria-disabled", "true");
    await app.user.click(screen.getByRole("tab", { name: "Atención" }));
    await app.user.click(screen.getByRole("button", { name: pickerName("Quién atiende los chats nuevos") }));
    await app.user.click(await screen.findByRole("option", { name: "Una persona" }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(writes.agent).toHaveLength(1);
    expect(writes.agent[0]).toMatchObject({ version: 11, profile: { name: "Delta Ventas" },
      cases: [{ isFallback: true }] });
    expect(writes.agent[0]).not.toHaveProperty("knowledge");
    expect(writes.attention[0]).toMatchObject({ customers: { mode: "Person", version: 21 }, internal: { version: 22 } });
    await app.user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
    const leave = await screen.findByRole("dialog");
    await app.user.click(within(leave).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Minutos sin mensajes" })).toHaveValue("45"));
    await app.user.click(screen.getByRole("button", { name: pickerName("Quién atiende los chats nuevos") }));
    await app.user.click(await screen.findByRole("option", { name: "Una persona" }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.attention).toHaveLength(2));
    expect(writes.attention[1].customers.version).toBe(31);
    expect(writes.agent).toHaveLength(1);
    expect(await axe(app.container)).toHaveNoViolations();
  });

  it("prueba una ráfaga de cinco mensajes en Clientes y oculta el detalle sin permiso de respuestas", async () => {
    const requests: TestWhatsAppAgentRequest[] = [];
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
      http.post(`${agentPath}/test`, async ({ request }) => {
        requests.push(await request.json() as TestWhatsAppAgentRequest);
        return HttpResponse.json({ actions: [{ why: "Detalle reservado", used: [],
          preview: { kind: "OfferForm", form: { id: "f1", name: "Pedido de service", prefill: [{ fieldId: "q1", label: "Dato reservado", value: "Ejemplo" }] } } }] });
      }));
    const app = mountWhatsApp(me(), location);
    await app.user.click(await screen.findByRole("button", { name: "Probar" }));
    const input = await screen.findByRole("textbox", { name: "Mensajes" });
    fireEvent.change(input, { target: { value: "Hola\nUno\nDos\nTres\nCuatro\nCinco" } });
    expect(screen.getByRole("button", { name: "Probar" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "Hola\nUno\nDos\nTres\nCuatro" } });
    await app.user.click(screen.getByRole("button", { name: "Probar" }));
    expect(await screen.findByText("No se mandó nada.")).toBeVisible();
    expect(requests).toEqual([{ inbox: "Customers", messages: ["Hola", "Uno", "Dos", "Tres", "Cuatro"] }]);
    expect(screen.getByText("Pedido de service")).toBeVisible();
    expect(screen.queryByText("Detalle reservado")).not.toBeInTheDocument();
    expect(screen.queryByText("Dato reservado")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("tab", { name: "Casos" }));
    expect(await screen.findByText("No se mandó nada.")).toBeVisible();
    await app.user.click(screen.getByRole("button", { name: "Cerrar prueba" }));
    expect(screen.queryByRole("textbox", { name: "Mensajes" })).not.toBeInTheDocument();
  });

  it("explica en la zona de la organización cuándo vuelve el cupo del día", async () => {
    let sent = 0;
    server.use(http.get(agentPath, () => HttpResponse.json({
      ...defaultAgent(), conversationQuota: { used: 20, limit: 20, resetsAtUtc: "2026-12-13T03:00:00Z",
        timeZoneId: "America/Argentina/Buenos_Aires", monthlyExhausted: false },
    })), http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
    http.post(`${agentPath}/test`, () => { sent++; return HttpResponse.json({ actions: [] }); }));
    const app = mountWhatsApp(me(), location);
    await app.user.click(await screen.findByRole("button", { name: "Probar" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Mensajes" }), { target: { value: "Hola" } });
    const test = screen.getByRole("button", { name: "Probar" });
    expect(test).toHaveAttribute("aria-disabled", "true");
    expect(test).toHaveAccessibleDescription(/Usaste tus 20 consultas de hoy/);
    await app.user.click(test);
    expect(sent).toBe(0);
  });

  it("abre Probar a pantalla completa, vuelve a la pestaña previa y conserva el texto al reabrir", async () => {
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())));
    const restore = asPhone();
    try {
      const app = mountWhatsApp(me(), `${location}?tab=casos`);
      expect(screen.queryByRole("textbox", { name: "Mensajes" })).not.toBeInTheDocument();
      await app.user.click(await screen.findByRole("button", { name: "Probar" }));
      expect(await screen.findByRole("heading", { level: 1, name: "Probar" })).toBeVisible();
      expect(screen.queryByRole("tab", { name: "Casos" })).not.toBeInTheDocument();
      await app.user.type(screen.getByRole("textbox", { name: "Mensajes" }), "Consulta de prueba");
      await app.user.click(screen.getByRole("link", { name: "Volver" }));
      expect(await screen.findByRole("tab", { name: "Casos" })).toHaveAttribute("aria-selected", "true");
      await app.user.click(screen.getByRole("button", { name: "Probar" }));
      expect(await screen.findByRole("textbox", { name: "Mensajes" })).toHaveValue("Consulta de prueba");
      expect(await axe(app.container)).toHaveNoViolations();
    } finally { restore(); }
  });
});
