import assert from "node:assert/strict";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { requireSimulatedChannel, readWhen } from "./recorrido-usuario-casos-asistente.mjs";
import { botOption } from "./recorrido-usuario-e11.mjs";
import { chatLog, chatsApiOf, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { act, apiResponse, enableModule, pick, sessionOf } from "./recorrido-usuario-forms.mjs";

const api = "/api/organization/whatsapp";
const agentsApi = `${api}/assistant/agents`;
const teamsApi = `${api}/teams`;
const agentsRoute = "/org/whatsapp/asistentes";
const teamsRoute = "/org/whatsapp/equipos";
const chatsApi = chatsApiOf();
const option = "Consultar un pedido";
const previousText = "Hola, mi referencia de prueba es FICHA24.";
const supportReply = "Soporte registró la referencia FICHA24.";
const salesReply = "Ventas retomó la referencia FICHA24.";
const primaryReply = "El asistente principal recibió la consulta.";
const fallbackReply = "El asistente principal sigue atendiendo al equipo.";
const phones = Object.freeze({ 1440: [53, 54], 390: [55, 56] });
const def = (id, title, expected) => Object.freeze({ id: `E24-${id}`, recorrido: "dos-equipos-con-su-asistente", title, expected });
const role = (page, kind, name) => page.getByRole(kind, { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const button = (page, name) => role(page, "button", name);

export const variosAsistentesDefinitions = Object.freeze([
  def("01", "Lucía crea y asigna los asistentes", "Soporte y Ventas tienen un asistente activo y distinto al principal."),
  def("02", "Martina elige en el menú", "Elige «Consultar un pedido». El equipo Soporte recibe el chat y su asistente responde."),
  def("03", "El mismo chat pasa a Ventas", "Ventas contesta con la referencia previa. El chat conserva el mensaje y la respuesta de Soporte."),
  def("04", "Un chat sin equipo", "Una conversación nueva sin equipo recibe la respuesta del asistente principal."),
  def("05", "Ventas queda de baja", "El equipo conserva la asignación, contesta el principal y el hilo conserva de quién fue cada respuesta anterior."),
]);

export const variosAsistentesManualChecks = Object.freeze([
  "La entrega por Meta y la respuesta con un proveedor de IA real se verifican por separado con autorización.",
]);

/** Compara la respuesta del turno con la identidad que guardó el servidor, además de la pertenencia del chat. */
export function assertTeamReply(detail, { chatId, teamId = null, assistant, reply, previous }) {
  const { conversation, messages } = detail;
  assert.equal(conversation.id, chatId, "Se conserva la identidad de la conversación.");
  assert.equal(conversation.team?.id ?? null, teamId, "El equipo de la conversación coincide.");
  const own = messages.items.filter(({ text, direction }) => text === reply && direction === "Outbound");
  assert.equal(own.length, 1, "La respuesta saliente aparece una sola vez.");
  assert.equal(own[0].assistantName, assistant, "La respuesta tiene el asistente que la escribió.");
  if (previous) {
    const saved = messages.items.find(({ id }) => id === previous.id);
    assert.equal(saved?.text, previous.text, "El historial conserva el mensaje anterior.");
    assert.equal(saved?.assistantName, previous.assistantName, "El historial conserva quién contestó antes del pase.");
  }
  return own[0];
}

async function createAgent(page, url, name) {
  await page.goto(url(agentsRoute));
  await button(page, "Nuevo asistente").click();
  const dialog = role(page, "dialog", "Nuevo asistente");
  await role(dialog, "textbox", "Nombre").fill(name);
  const response = await act(page, apiResponse("POST", agentsApi), () => button(dialog, "Crear asistente").click(), { status: 201 });
  const agent = await response.json();
  assert.equal(agent.name, name);
  assert.equal(agent.isActive, true);
  assert.equal(agent.isPrimary, false);
  await page.waitForURL(url(`${agentsRoute}/${agent.id}`));
  return agent;
}

async function configureProfile(page, agent) {
  const path = `${agentsApi}/${agent.id}`;
  const current = await cargarWebApi(page, path);
  const profile = { name: agent.name, presentation: "Asistente de Grupo Delta", tone: "Claro y cordial",
    scope: "Atender las consultas del equipo", boundaries: "No inventes información.",
    unknownResponse: "No tengo ese dato.", handoffMessage: "Te paso con una persona del equipo." };
  const cases = current.cases.map((item) => item.isFallback ? { ...item, action: { kind: "AnswerFromKnowledge" } } : item);
  assert.ok(cases.some((item) => item.isFallback && item.active), "El asistente tiene un caso general activo.");
  await cargarWebApi(page, path, { method: "PUT", body: {
    profile, cases, limits: current.limits, version: current.version,
  } });
  const saved = await cargarWebApi(page, path);
  assert.equal(saved.profile?.name, agent.name, "El asistente tiene un perfil para responder en el canal.");
  assert.ok(saved.cases.some((item) => item.isFallback && item.active && item.action.kind === "AnswerFromKnowledge"),
    "El asistente puede responder con el conocimiento configurado.");
}

async function createTeam(page, width, name) {
  await button(page, "Crear equipo").click();
  const dialog = role(page, "dialog", "Crear equipo");
  await role(dialog, "textbox", "Nombre").fill(name);
  await pick(page, dialog, "Bandeja", "Clientes");
  await button(dialog, /Personas/u).click();
  await page.getByRole("option").first().click();
  if (width === 390) await button(page, /^Listo \(\d+\)$/u).click();
  else await page.keyboard.press("Escape");
  await pick(page, dialog, "Aviso por correo si nadie lo toma", "No avisar");
  const response = await act(page, apiResponse("POST", teamsApi), () => button(dialog, "Crear equipo").click(), { status: 201 });
  const team = await response.json();
  assert.equal(team.name, name);
  assert.equal(team.inbox, "Customers");
  await dialog.waitFor({ state: "hidden" });
  return team;
}

async function assignAgent(page, team, assistant) {
  await button(page, `Acciones de ${team.name}`).click();
  await role(page, "menuitem", "Editar").click();
  const dialog = role(page, "dialog", "Editar equipo");
  await pick(page, dialog, "Asistente de este equipo", assistant.name);
  const response = await act(page, apiResponse("PUT", `${teamsApi}/${team.id}/assistant`),
    () => button(dialog, "Guardar cambios").click(), { status: 200 });
  assert.equal(response.request().postDataJSON().assistantId, assistant.id);
  assert.ok(Number.isSafeInteger(response.request().postDataJSON().version));
  await dialog.waitFor({ state: "hidden" });
}

async function addMenuOption(page, url, numberId, team) {
  const path = `${api}/numbers/${numberId}/bot`;
  await page.goto(url(`/org/whatsapp/bot?numero=${numberId}`));
  await button(page, "Agregar opción").click();
  const dialog = role(page, "dialog", "Agregar opción");
  await role(dialog, "textbox", "Texto de la opción").fill(option);
  await pick(page, dialog, "Qué hace", "Pasa a un equipo");
  await pick(page, dialog, "Equipo", team.name);
  const response = await act(page, apiResponse("PUT", path), () => button(dialog, "Guardar").click(), { status: 200 });
  assert.ok((await response.json()).menu.some((item) => item.label === option && item.action === "Team" && item.teamId === team.id));
  await dialog.waitFor({ state: "hidden" });
}

async function findConversation(page, contact, signal) {
  const params = new URLSearchParams({ page: "1", pageSize: "10", search: contact.phone.slice(1) });
  const match = ({ displayNumber, channel }) => displayNumber === contact.phone && channel.id === contact.numberId;
  const list = await readWhen(page, `${chatsApi}?${params}`, ({ conversations }) => conversations.items.some(match), {
    signal, label: "El chat no apareció en el número del escenario.",
  });
  return list.conversations.items.find(match).id;
}

async function moveChat(page, width, chatId, team) {
  const mobile = width === 390;
  const path = `${chatsApi}/${chatId}`;
  const teamOption = new RegExp(`^${team.name}(?:$|\\s)`, "u");
  const transfer = await act(page, apiResponse("POST", `${path}/transfer`), async () => {
    if (mobile) {
      await button(page, /^Acciones (?:de |del chat$)/u).click();
      await role(page, "menuitem", "Pasar").click();
      await button(role(page, "dialog", "Pasar a"), teamOption).click();
    } else {
      await button(page, "Pasar").click();
      await role(role(page, "menu"), "menuitem", teamOption).click();
    }
  }, { status: 200 });
  assert.ok(Number.isSafeInteger(transfer.request().postDataJSON().version));
  assert.equal((await transfer.json()).team?.id, team.id);
  const after = await cargarWebApi(page, path);
  assert.equal(after.conversation.attentionMode, "Assistant", "El mensaje siguiente lo atiende el asistente del equipo.");
}

async function deactivateAgent(page, url, agent) {
  await page.goto(url(agentsRoute));
  await button(page, `Acciones de ${agent.name}`).click();
  await role(page, "menuitem", "Dar de baja").click();
  const dialog = role(page, "dialog", `¿Dar de baja «${agent.name}»?`);
  const response = await act(page, apiResponse("POST", `${agentsApi}/${agent.id}/deactivation`),
    () => button(dialog, "Dar de baja").click(), { status: 200 });
  assert.ok(Number.isSafeInteger(response.request().postDataJSON().version));
  await dialog.waitFor({ state: "hidden" });
}

export async function runVariosAsistentesJourney(ctx) {
  const { page, platformPage, width, env, base, login, owner, operator, record, signal } = ctx;
  const control = await requireSimulatedChannel(env.command, "E24");
  assert.ok(Object.hasOwn(phones, width), "El recorrido de E24 corre a 1440 o a 390.");
  const viewport = platformPage.viewportSize();
  const url = (path) => new URL(path, base).href;
  let ownerReady = false;
  let completed = false;
  let tenantId;
  let primary;
  let support;
  let sales;
  let salesAgent;
  let supportAgent;
  let customer;
  let chat;
  let supportMessage;
  let salesMessage;

  async function newContact(index) {
    const phone = `+54911345678${phones[width][index]}`;
    const send = await env.whatsapp.begin(`walkthrough-e24-${width}-${index}`, phone);
    const { numberId } = await send("orgNumber", { tenantId });
    return { phone, send, numberId };
  }
  async function inbound(contact, data) {
    assert.equal((await contact.send("orgInbound", data)).status, 200, "El webhook aislado aceptó la entrada.");
    return contact.send("orgProcess");
  }
  async function showReply(contact, expected) {
    const path = `${chatsApi}/${expected.chatId}`;
    let observed;
    const matches = (detail) => {
      observed = detail;
      return detail.messages.items.some(({ text }) => text === expected.reply);
    };
    const detail = await readWhen(page, path, matches, {
      signal, label: "La respuesta esperada no apareció en el chat.",
    }).catch((error) => {
      if (!observed) throw error;
      const { conversation, messages } = observed;
      const entries = messages.items.map(({ direction, kind, status, text, assistantName, suggestedReply }) => ({
        direction, kind, status,
        authored: Boolean(assistantName), draft: Boolean(suggestedReply),
        previous: text === previousText, expected: text === expected.reply,
        genericFixtureReply: text === "Sí, hacemos envíos a Córdoba.",
        handoff: text === "Te paso con una persona del equipo.",
      }));
      throw new Error(`Modo ${conversation.attentionMode}, razón ${conversation.needsPersonReason ?? "-"} y mensajes ${JSON.stringify(entries)}`, { cause: error });
    });
    const message = assertTeamReply(detail, expected);
    await contact.send("orgDeliver");
    await page.goto(url(`/org/whatsapp/chats/${expected.chatId}`));
    await chatLog(page).waitFor();
    await chatLog(page).getByText(expected.reply, { exact: true }).first().waitFor();
    if (expected.previous) await chatLog(page).getByText(expected.previous.text, { exact: true }).first().waitFor();
    return message;
  }

  const steps = [
    async () => {
      await login(owner, "business", page);
      ownerReady = true;
      ({ tenantId } = await sessionOf(page));
      if (width === 390) await platformPage.setViewportSize({ width: 1440, height: viewport.height });
      await enableModule(platformPage, base, tenantId, "WhatsApp", "Recorrido aislado de varios asistentes", operator);
      await control("prepare", { email: owner, access: "business", tenantId });
      customer = await newContact(0);
      supportAgent = await createAgent(page, url, "Asistente Soporte E24");
      salesAgent = await createAgent(page, url, "Asistente Ventas E24");
      const { items } = await cargarWebApi(page, agentsApi);
      primary = items.find((item) => item.isPrimary && item.isActive);
      assert.ok(primary && primary.id !== supportAgent.id && primary.id !== salesAgent.id);
      for (const agent of [primary, supportAgent, salesAgent]) await configureProfile(page, agent);
      await page.goto(url(teamsRoute));
      support = await createTeam(page, width, "Soporte E24");
      sales = await createTeam(page, width, "Ventas E24");
      await assignAgent(page, support, supportAgent);
      await assignAgent(page, sales, salesAgent);
      const { items: listed } = await cargarWebApi(page, agentsApi);
      for (const [team, agent] of [[support, supportAgent], [sales, salesAgent]]) {
        assert.ok(listed.find(({ id }) => id === agent.id)?.teams.some(({ id }) => id === team.id));
      }
      return "Lucía creó Soporte y Ventas y asignó un asistente distinto a cada equipo.";
    },
    async () => {
      await addMenuOption(page, url, customer.numberId, support);
      const path = `${api}/attention`;
      const attention = await cargarWebApi(page, path);
      await cargarWebApi(page, path, { method: "PUT", body: { ...attention,
        customers: { ...attention.customers, mode: "Assistant", returnRule: "Never", idleMinutes: null },
      } });
      const turn = await inbound(customer, { text: previousText });
      const reply = botOption(turn, option);
      await inbound(customer, { reply });
      chat = await findConversation(page, customer, signal);
      const routed = await cargarWebApi(page, `${chatsApi}/${chat}`);
      assert.equal(routed.conversation.team?.id, support.id, "La opción del menú asigna el chat a Soporte.");
      assert.equal(routed.conversation.attentionMode, "Assistant", "La opción deja el chat en modo Asistente.");
      await inbound(customer, { text: "¿Dónde está mi pedido?" });
      supportMessage = await showReply(customer, { chatId: chat, teamId: support.id, assistant: supportAgent.name, reply: supportReply });
      return "Martina eligió «Consultar un pedido» y respondió el asistente de Soporte.";
    },
    async () => {
      await moveChat(page, width, chat, sales);
      await inbound(customer, { text: "E24:ventas. ¿Podés retomar la referencia anterior?" });
      salesMessage = await showReply(customer, { chatId: chat, teamId: sales.id, assistant: salesAgent.name,
        reply: salesReply, previous: supportMessage });
      return "Ventas retomó la referencia del historial. El hilo conservó el mensaje de Soporte y su autor.";
    },
    async () => {
      const unassigned = await newContact(1);
      await inbound(unassigned, { text: "E24:principal. Consulta del número sin menú." });
      const unassignedId = await findConversation(page, unassigned, signal);
      assert.notEqual(unassignedId, chat);
      await showReply(unassigned, { chatId: unassignedId, assistant: primary.name, reply: primaryReply });
      return "El chat nuevo quedó sin equipo y respondió el principal.";
    },
    async () => {
      await deactivateAgent(page, url, salesAgent);
      const disabled = await cargarWebApi(page, `${agentsApi}/${salesAgent.id}`);
      assert.equal(disabled.isActive, false);
      const { items } = await cargarWebApi(page, agentsApi);
      assert.ok(items.find(({ id }) => id === salesAgent.id)?.teams.some(({ id }) => id === sales.id));
      await inbound(customer, { text: "E24:baja. ¿Puedo seguir consultando?" });
      await showReply(customer, { chatId: chat, teamId: sales.id, assistant: primary.name, reply: fallbackReply, previous: salesMessage });
      return "Ventas quedó de baja y su equipo conservó la asignación. Contestó el principal en el mismo chat.";
    },
  ];

  try {
    for (const [index, step] of steps.entries()) await record(variosAsistentesDefinitions[index].id, width, () => page, step);
    completed = true;
  } finally {
    await platformPage.setViewportSize(viewport);
    if (ownerReady && completed && !ctx.isolatedSession) await signOutOwnerFromHome(ctx);
  }
}
