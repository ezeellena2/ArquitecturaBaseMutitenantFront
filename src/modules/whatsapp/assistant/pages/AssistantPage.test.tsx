import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
import { pickerName } from "@/test/picker";
import { whatsappRegistration } from "../../registration";
import { mountWhatsApp, whatsappMember } from "../../test/support";
import type { SaveWhatsAppAgentRequest, TestWhatsAppAgentRequest, WhatsAppAgent, WhatsAppAttention } from "../api/agent";
import { laterVersion } from "../lib/agentProposal";

const id = "00000000-0000-4000-8000-000000000301";
const location = "/org/whatsapp/asistentes/" + id;
const basePath = "/api/organization/whatsapp";
const agentPath = `${basePath}/assistant/agents/${id}`;
const attentionPath = `${basePath}/attention`;
const me = () => ({ ...whatsappMember("whatsapp.manage", "whatsapp.customers"), features: ["whatsapp", "assistant"] });
const defaultLimit = { maxReplyLength: 400, repliesPerDay: 20, formOffersPerDay: 2 };
const defaultAgent = (): WhatsAppAgent => ({
  id, name: "Delta", isPrimary: true, isActive: true,
  profile: { name: "Delta", presentation: "Asistente de Delta", tone: "Breve", scope: "Ventas", boundaries: "", unknownResponse: "", handoffMessage: "" },
  cases: [], limits: { customers: defaultLimit, internal: defaultLimit }, version: 11, knowledgeVersion: 4,
  maximums: { maxReplyLength: 600, maxRepliesPerDay: 30, maxFormOffersPerDay: 50 },
});
const defaultAttention = (): WhatsAppAttention => ({
  customers: { mode: "Assistant", returnRule: "Idle", version: 21, idleMinutes: 30 },
  internal: { mode: "Person", returnRule: "Never", version: 22, idleMinutes: null },
});

function serveProposal(action: string, version: number, values: unknown[]) {
  const id = "agenda-proposal";
  const actionVersion = action === "assistant.agent.edit" ? 2 : 1;
  const target = { id: action === "assistant.agent.edit" ? defaultAgent().id : me().activeTenantId ?? "", label: "Grupo Delta", version };
  const proposal = { id, kind: "action", conversationId: "c-1", action, version: actionVersion, state: "new", target, baseVersion: version, values };
  const reads: unknown[] = [];
  const applied: unknown[] = [];
  const path = "/api/organization/assistant/proposals/" + id;
  server.use(http.get(path, () => { reads.push(id); return HttpResponse.json(proposal); }),
    http.post(path + "/applied", async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({ ...proposal, state: "applied" });
    }));
  const adapter = whatsappRegistration.assistantActions?.find(({ action: key }) => key === `${action}@${actionVersion}`);
  expect(adapter).toBeDefined();
  const href = action === "whatsappattention.edit" ? location + "?tab=atencion" : adapter!.href({ id, target });
  return { path: href + (href.includes("?") ? "&" : "?") + "proposal=" + id, applied, reads };
}

describe("Asistente de WhatsApp", () => {
  beforeAll(async () => { await import("./AssistantPage"); });
  beforeEach(() => {
    server.use(http.get(`${basePath}/untaken`, () => HttpResponse.json({ customers: 0, internal: null })),
      http.get(`${basePath}/unanswered-topics/filter-counts`, () => HttpResponse.json({ pending: { topics: 0, questions: 0 } })),
      http.get(`${basePath}/assistant/agent/form-options`, () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0 })));
  });

  it("muestra el bloque fijo de armar antes de los casos y sin controles de edición", async () => {
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())));
    const viewer = { ...me(), features: ["whatsapp", "assistant", "forms"] };
    mountWhatsApp(viewer, location + "?tab=casos");
    const fixed = await screen.findByRole("region", { name: "Armar formularios y catálogos" });
    expect(within(fixed).getByText("Pide que arme un formulario o un catálogo")).toBeVisible();
    expect(within(fixed).queryByRole("button", { name: /editar|borrar|agregar/i })).not.toBeInTheDocument();
    const cases = screen.getByRole("region", { name: "Casos" });
    expect(fixed.compareDocumentPosition(cases)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("en el teléfono, cada formulario dice para quién es y qué hace", async () => {
    const restore = asPhone();
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
      http.get(`${basePath}/assistant/agent/form-options`, () => HttpResponse.json({
        items: [{ id: "00000000-0000-4000-8000-000000000401", name: "Pedido de service", audience: "Employees" }], page: 1, pageSize: 10, totalCount: 1 })));
    try {
      mountWhatsApp(me(), location + "?tab=casos");
      const card = (await screen.findByText("Pedido de service")).closest("li")!;
      expect(cardData(card)).toEqual([["Para quién", "Internos"], ["Qué hacer", "Mandar un formulario"]]);
    } finally { restore(); }
  });

  it("sin fechas especiales ni preguntas frecuentes, Conocimiento lo dice hasta que se agrega una", async () => {
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())));
    const { user } = mountWhatsApp(me(), location + "?tab=conocimiento");
    expect(await screen.findByText("Todavía no hay fechas especiales.")).toBeVisible();
    expect(screen.getByText("Todavía no hay preguntas frecuentes.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Agregar pregunta frecuente" }));
    expect(screen.queryByText("Todavía no hay preguntas frecuentes.")).not.toBeInTheDocument();
  });

  it("consulta un caso sin guardar con lo que está en pantalla y lo mueve de lugar, sin volver al servidor", async () => {
    const [first, second] = ["Envíos", "Presupuesto"].map((name, position) => ({
      id: `00000000-0000-4000-8000-00000000030${position}`, name, when: `Pregunta por ${name}`, audience: "Customers" as const, input: "Any" as const,
      action: { kind: "ExactReply" as const, text: `Texto de ${name}` }, position, active: position === 0, isFallback: false }));
    let reads = 0;
    server.use(http.get(agentPath, () => { reads++; return HttpResponse.json({ ...defaultAgent(), cases: [first, second] }); }),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())));
    const { user, container } = mountWhatsApp(me(), location + "?tab=casos");
    const cases = within(await screen.findByRole("region", { name: "Casos" }));
    // Cada fila empieza con su número de orden y el nombre.
    const names = () => cases.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[0].textContent);
    expect(names()).toEqual(["1Envíos", "2PresupuestoNo activo"]);
    expect(within(cases.getByRole("row", { name: /Presupuesto/ })).getByText("No activo")).toBeVisible();
    cases.getByRole("button", { name: "Acciones de Presupuesto" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Subir" }));
    await waitFor(() => expect(names()).toEqual(["1PresupuestoNo activo", "2Envíos"]));
    const before = reads;
    await user.click(cases.getByRole("button", { name: "Presupuesto" }));
    const detail = await screen.findByRole("dialog", { name: "Detalle del caso" });
    expect(Object.fromEntries(cardData(detail))).toMatchObject({ Orden: "1 de 2", Cuándo: "Pregunta por Presupuesto",
      "Para quién": "Clientes", "Qué hacer": "Responder con un texto exacto", Activo: "No" });
    expect(within(detail).getByText("Texto de Presupuesto")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(detail).getByText("Cerrar", { selector: "button" }));
    await waitFor(() => expect(cases.getByRole("button", { name: "Presupuesto" })).toHaveFocus());
    expect(reads).toBe(before);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });

  it("consulta un caso con botones: cada uno con su número y su formulario, y dice si no pudo leer un nombre", async () => {
    const item = { id: "00000000-0000-4000-8000-000000000310", name: "Turnos", when: "Pide un turno", audience: "Customers" as const, input: "Any" as const,
      action: { kind: "AskButtons" as const, text: "¿Qué necesitás?", buttons: [
        { id: "b-1", text: "Quiero un turno", formId: "form-1" }, { id: "b-2", text: "Hablar con alguien" }, { id: "b-3", text: "Cancelar", formId: "form-99" },
      ] }, position: 0, active: true, isFallback: false };
    server.use(http.get(agentPath, () => HttpResponse.json({ ...defaultAgent(), cases: [item] })),
      http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
      http.get(`${basePath}/assistant/agent/form-options`, () => HttpResponse.json({
        items: [{ id: "form-1", name: "Pedido de turno", audience: "Customers" }], page: 1, pageSize: 10, totalCount: 11, totalPages: 2, hasPrevious: false, hasNext: true })));
    const { user } = mountWhatsApp(me(), location + "?tab=casos");
    await screen.findByText("Pedido de turno");
    await user.click(await screen.findByRole("button", { name: "Turnos" }));
    const data = cardData(await screen.findByRole("dialog", { name: "Detalle del caso" }));
    expect(data.filter(([label]) => /botón/i.test(label))).toEqual([
      ["Botón 1", "Quiero un turno"], ["Formulario del botón 1", "Pedido de turno"], ["Botón 2", "Hablar con alguien"],
      ["Botón 3", "Cancelar"], ["Formulario del botón 3", "No se pudo leer el nombre"],
    ]);
  });

  it("abre la propuesta del agente con un formulario resuelto y guarda ambos cambios con las versiones leídas", async () => {
    const caseId = "00000000-0000-4000-8000-000000000201";
    const formId = "00000000-0000-4000-8000-000000000202";
    const review = serveProposal("assistant.agent.edit", 11, [
      { field: "name", value: "Asistente de servicio" },
      { field: "businessName", value: "Servicio Delta" },
      { field: "locationKind", value: "Area", label: "Zona de atención" },
      { field: "locationArea", value: "Córdoba" },
      { field: "cases", label: "Solicitud técnica", value: { op: "add", key: caseId,
        row: { name: "Pedido de service", when: "Piden reparar un equipo", audience: "Customers", input: "Any", action: "OfferForm", form: formId } } },
      { field: "limits", label: "Clientes", value: { op: "change", key: "Customers", row: { formOffersPerDay: 1 } } },
      { field: "customersAllowedActions", value: { op: "remove", id: "Handoff" } },
    ]);
    const writes: SaveWhatsAppAgentRequest[] = [];
    let agent = defaultAgent();
    server.use(http.get(agentPath, () => HttpResponse.json(agent)), http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
      http.put(agentPath, async ({ request }) => {
        const body = await request.json() as SaveWhatsAppAgentRequest;
        writes.push(body);
        agent = { ...agent, profile: body.profile, knowledge: body.knowledge, limits: body.limits, cases: body.cases ?? [], version: 12, knowledgeVersion: 13 };
        return HttpResponse.json({ version: agent.version, knowledgeVersion: agent.knowledgeVersion });
      }));
    const { user, container } = mountWhatsApp(me(), review.path);
    expect(await screen.findByText("Propuesta del asistente")).toBeVisible();
    expect(await screen.findByRole("textbox", { name: "Nombre" })).toHaveValue("Asistente de servicio");
    expect(await screen.findByRole("heading", { name: "Lo que cambia" })).toBeVisible();
    expect(review.reads).toEqual(["agenda-proposal"]);
    expect(writes).toEqual([]);
    await user.click(screen.getByRole("tab", { name: "Casos" }));
    await user.click(await screen.findByRole("button", { name: "Acciones de Pedido de service" }));
    await user.click(await screen.findByRole("menuitem", { name: "Editar caso" }));
    const caseDialog = await screen.findByRole("dialog", { name: "Editar caso" });
    expect(within(caseDialog).getByRole("button", { name: /Formulario.*Solicitud técnica/u })).toBeVisible();
    await user.click(within(caseDialog).getByRole("button", { name: "Cancelar" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(review.applied).toEqual([{ version: 13 }]));
    expect(writes[0]).toMatchObject({ version: 11, knowledgeVersion: 4, profile: { name: "Asistente de servicio" },
      knowledge: { business: { name: "Servicio Delta" }, location: { kind: "Area", area: "Córdoba" } },
      limits: { customers: { formOffersPerDay: 1 }, internal: { formOffersPerDay: 2 } },
    });
    expect(writes[0].limits.customers.allowedActions).not.toContain("Handoff");
    expect(writes[0].cases).toContainEqual(expect.objectContaining({ id: caseId, audience: "Customers", action: { kind: "OfferForm", formId } }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("abre Atención sin enviar y confirma la versión circular nueva de las dos bandejas", async () => {
    const initial = defaultAttention();
    initial.customers.version = 0xfffffffe;
    initial.internal.version = 1;
    expect(laterVersion(initial.customers.version, initial.internal.version)).toBe(1);
    const review = serveProposal("whatsappattention.edit", 1, [
      { field: "customersMode", value: "Person", label: "Una persona" },
      { field: "customersReturnRule", value: "Never", label: "Nunca" },
    ]);
    expect(review.path).toMatch(/tab=atencion/u);
    const writes: WhatsAppAttention[] = [];
    let attention = initial;
    server.use(http.get(agentPath, () => HttpResponse.json(defaultAgent())), http.get(attentionPath, () => HttpResponse.json(attention)),
      http.put(attentionPath, async ({ request }) => {
        const body = await request.json() as WhatsAppAttention;
        writes.push(body);
        attention = { ...body, customers: { ...body.customers, version: 2 } };
        return HttpResponse.json(attention);
      }));
    const { user, container } = mountWhatsApp(me(), review.path);
    expect(await screen.findByText("Propuesta del asistente")).toBeVisible();
    expect(screen.getByRole("tab", { name: "Atención" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /Quién atiende los chats nuevos.*Una persona/u })).toBeVisible();
    expect(writes).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(review.applied).toEqual([{ version: 2 }]));
    expect(writes[0]).toEqual({ customers: { mode: "Person", returnRule: "Never", idleMinutes: null, version: 0xfffffffe }, internal: initial.internal });
    expect(await axe(container)).toHaveNoViolations();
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

  it.each([false, true])("si falla la conexión al guardar el asistente, muestra el aviso y conserva lo editado (teléfono: %s)", async (phone) => {
    const restore = phone ? asPhone() : () => {};
    try {
      server.use(
        http.get(agentPath, () => HttpResponse.json(defaultAgent())),
        http.get(attentionPath, () => HttpResponse.json(defaultAttention())),
        http.put(agentPath, () => HttpResponse.error()),
      );
      const app = mountWhatsApp(me(), location);
      const name = await screen.findByRole("textbox", { name: "Nombre" });
      fireEvent.change(name, { target: { value: "Delta Sin Red" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
      expect(name).toHaveValue("Delta Sin Red");
      expect(await axe(app.container)).toHaveNoViolations();
    } finally { restore(); }
  });
});
