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
// El detalle trae 10 mensajes por defecto: con 100 entran todos los del chat del recorrido, para contar cada respuesta.
const detailOf = (chatId) => `${chatsApi}/${chatId}?pageSize=100`;
const option = "Consultar un pedido";
const salesOption = "Hablar con Ventas";
const previousText = "Hola, mi referencia de prueba es FICHA24.";
const supportReply = "Soporte registró la referencia FICHA24.";
const salesReply = "Ventas retomó la referencia FICHA24.";
const returnedReply = "Ventas vuelve a atender el chat.";
const primaryReply = "El asistente principal recibió la consulta.";
const menuReply = "El asistente principal atiende mientras no elegís un equipo.";
const fallbackReply = "El asistente principal sigue atendiendo al equipo.";
const menuReminder = "Elegí una opción de la lista para que te atienda el equipo indicado.";
// El tercero escribe al número del primero (el del menú de equipos), sin elegir una opción.
const phones = Object.freeze({ 1440: [53, 54, 57], 390: [55, 56, 58] });
const def = (id, title, expected) => Object.freeze({ id: `E24-${id}`, recorrido: "dos-equipos-con-su-asistente", title, expected });
const role = (page, kind, name) => page.getByRole(kind, { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const button = (page, name) => role(page, "button", name);

export const variosAsistentesDefinitions = Object.freeze([
  def("01", "El asistente principal antes de crear equipos", "Una organización nueva usa su nombre. Después de E23 se conserva el mismo principal con el nombre guardado."),
  def("02", "Lucía crea y asigna los asistentes", "Ventas y Soporte tienen un asistente activo, distinto al principal y con su propio perfil."),
  def("03", "Martina elige en el menú", "Elige «Consultar un pedido», que no es la primera opción. El equipo Soporte recibe el chat y su asistente responde."),
  def("04", "El mismo chat pasa a Ventas", "Ventas contesta con la referencia previa. El chat conserva el mensaje y la respuesta de Soporte."),
  def("05", "Derivar a una persona y devolver al asistente", "Lucía pasa el chat a atención manual y lo devuelve al asistente. El chat sigue en Ventas y contesta su asistente."),
  def("06", "Un chat sin equipo", "Una conversación nueva sin equipo recibe la respuesta del asistente principal."),
  def("07", "Texto libre con el menú pendiente", "El primer texto libre recibe el menú de nuevo y el segundo lo contesta el principal."),
  def("08", "Ventas queda de baja", "El equipo conserva la asignación, contesta el principal y cada respuesta anterior sigue una sola vez con su autor."),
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
  assert.equal(conversation.assistantName, assistant, "La cabecera y la lista nombran al asistente que atiende el chat.");
  if (previous) {
    const saved = messages.items.find(({ id }) => id === previous.id);
    assert.equal(saved?.text, previous.text, "El historial conserva el mensaje anterior.");
    assert.equal(saved?.assistantName, previous.assistantName, "El historial conserva quién contestó antes del pase.");
  }
  return own[0];
}

/** El pie de la respuesta en el hilo («Asistente Ventas E24 · 14:35») empieza por el asistente que la escribió. */
export function assertReplyAuthor(footer, assistant) {
  const [author] = String(footer ?? "").split(" · ");
  assert.equal(author.trim(), assistant, "El hilo muestra el asistente que escribió la respuesta.");
}

/** Al final, cada respuesta del chat sigue una sola vez y con su autor: un turno repetido después de la aserción se ve acá. */
export function assertRepliesOnce(detail, replies) {
  for (const [reply, assistant] of replies) {
    const found = detail.messages.items.filter(({ text, direction }) => text === reply && direction === "Outbound");
    assert.equal(found.length, 1, "Cada respuesta del chat aparece una sola vez.");
    assert.equal(found[0].assistantName, assistant, "Cada respuesta conserva el asistente que la escribió.");
  }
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

/** Cada asistente con su presentación: el modelo simulado exige la marca «E24:perfil-…» del que contesta. */
async function configureProfile(page, agent, key) {
  const path = `${agentsApi}/${agent.id}`;
  const current = await cargarWebApi(page, path);
  const presentation = `Asistente de Grupo Delta para ${key} (E24:perfil-${key}).`;
  const profile = { name: agent.name, presentation, tone: "Claro y cordial",
    scope: "Atender las consultas del equipo", boundaries: "No inventes información.",
    unknownResponse: "No tengo ese dato.", handoffMessage: "Te paso con una persona del equipo." };
  const cases = current.cases.map((item) => item.isFallback ? { ...item, action: { kind: "AnswerFromKnowledge" } } : item);
  assert.ok(cases.some((item) => item.isFallback && item.active), "El asistente tiene un caso general activo.");
  await cargarWebApi(page, path, { method: "PUT", body: {
    profile, cases, limits: current.limits, version: current.version,
  } });
  const saved = await cargarWebApi(page, path);
  assert.equal(saved.profile?.name, agent.name, "El asistente tiene un perfil para responder en el canal.");
  assert.equal(saved.profile?.presentation, presentation, "El asistente guarda su propia presentación.");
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

async function addMenuOption(page, url, numberId, label, team) {
  const path = `${api}/numbers/${numberId}/bot`;
  await page.goto(url(`/org/whatsapp/bot?numero=${numberId}`));
  await button(page, "Agregar opción").click();
  const dialog = role(page, "dialog", "Agregar opción");
  await role(dialog, "textbox", "Texto de la opción").fill(label);
  await pick(page, dialog, "Qué hace", "Pasa a un equipo");
  await pick(page, dialog, "Equipo", team.name);
  const response = await act(page, apiResponse("PUT", path), () => button(dialog, "Guardar").click(), { status: 200 });
  const { menu } = await response.json();
  assert.ok(menu.some((item) => item.label === label && item.action === "Team" && item.teamId === team.id));
  await dialog.waitFor({ state: "hidden" });
  return menu;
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

/** El modo de atención se cambia desde el menú de acciones del chat: en el teléfono, el ⋮ de la barra; en la web, el de la cabecera. */
async function changeAttention(page, width, chatId, item, endpoint) {
  const actions = width === 390 ? page : page.locator("section > header");
  await act(page, apiResponse("POST", `${chatsApi}/${chatId}/${endpoint}`), async () => {
    await button(actions, /^Acciones (?:de |del chat$)/u).click();
    await role(page, "menuitem", item).click();
  }, { status: 200 });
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

export function assertPrimaryAgent(items, { isolatedSession, organization, tenantId, e23Primary }) {
  const principals = items.filter((item) => item.isPrimary);
  assert.equal(principals.length, 1, "La organización tiene un único asistente principal.");
  const [primary] = principals;
  assert.ok(primary.isActive, "El asistente principal está activo.");
  assert.ok(!items.some((item) => !item.isPrimary && item.isActive), "Todavía no hay otro asistente activo.");
  if (isolatedSession) {
    assert.equal(primary.name, organization, "El principal lleva el nombre de la organización nueva.");
  } else {
    assert.ok(e23Primary?.id, "Falta el principal configurado en E23.");
    assert.equal(tenantId, e23Primary.tenantId, "E24 continúa en la organización de E23.");
    assert.equal(primary.id, e23Primary.id, "El principal conserva su identidad de E23.");
    assert.equal(primary.name, e23Primary.name, "El principal conserva el nombre guardado en E23.");
  }
  return primary;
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
  let returnedMessage;

  async function newContact(index) {
    const phone = `+54911345678${phones[width][index]}`;
    const root = `walkthrough-e24-${width}-0`;
    const send = await env.whatsapp.begin(`walkthrough-e24-${width}-${index}`, phone);
    const { numberId } = await send("orgNumber", { tenantId, ...(index === 2 ? { reuseScenario: root } : {}) });
    return { phone, send, numberId };
  }
  // Lo que el bot mandó al procesar la entrada (el menú, su recordatorio, la oferta de vincular) sale enseguida: el turno del
  // asistente espera unos segundos (la ráfaga), así que la entrega que sigue a la respuesta tiene que llevar solo esa respuesta.
  async function inbound(contact, data) {
    assert.equal((await contact.send("orgInbound", data)).status, 200, "El webhook aislado aceptó la entrada.");
    const turn = await contact.send("orgProcess");
    await contact.send("orgDeliver");
    return turn;
  }
  async function showReply(contact, expected) {
    const path = detailOf(expected.chatId);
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
        wrongProfile: text === "El perfil del asistente no corresponde a este equipo.",
        missingHistory: text === "Falta la referencia del intercambio anterior.",
        handoff: text === "Te paso con una persona del equipo.",
      }));
      throw new Error(`Modo ${conversation.attentionMode}, razón ${conversation.needsPersonReason ?? "-"} y mensajes ${JSON.stringify(entries)}`, { cause: error });
    });
    const message = assertTeamReply(detail, expected);
    const { delivered } = await contact.send("orgDeliver");
    assert.equal(delivered, 1, "Del turno salió una sola respuesta.");
    await page.goto(url(`/org/whatsapp/chats/${expected.chatId}`));
    await chatLog(page).waitFor();
    const bubble = chatLog(page).getByText(expected.reply, { exact: true });
    await bubble.first().waitFor();
    assert.equal(await bubble.count(), 1, "El hilo muestra la respuesta una sola vez.");
    const footer = bubble.first().locator("xpath=following-sibling::span[1]");
    await footer.filter({ hasText: `${expected.assistant} · ` }).waitFor({ timeout: 10_000 }).catch(() => undefined);
    assertReplyAuthor(await footer.textContent(), expected.assistant);
    await page.getByText(expected.assistant, { exact: true }).filter({ visible: true }).first().waitFor();
    if (expected.previous) await chatLog(page).getByText(expected.previous.text, { exact: true }).first().waitFor();
    // Después de entregar y de mostrarla, sigue una sola vez: un turno repetido que llega tarde se ve en esta segunda lectura.
    assertTeamReply(await cargarWebApi(page, path), expected);
    return message;
  }

  const steps = [
    async () => {
      await login(owner, "business", page);
      ownerReady = true;
      ({ tenantId } = await sessionOf(page));
      const me = await cargarWebApi(page, "/api/me");
      const organization = me.organizations.find(({ id }) => id === tenantId)?.name;
      assert.ok(organization, "La sesión conoce el nombre de su organización.");
      if (width === 390) await platformPage.setViewportSize({ width: 1440, height: viewport.height });
      await enableModule(platformPage, base, tenantId, "WhatsApp", "Recorrido aislado de varios asistentes", operator);
      await control("prepare", { email: owner, access: "business", tenantId });
      customer = await newContact(0);
      await page.goto(url(agentsRoute));
      // La navegación reinicia la sesión de la página. Esperar la fila autenticada antes de consultar la API.
      const link = role(page, "link", ctx.isolatedSession ? organization : ctx.e23Primary.name);
      await link.waitFor();
      const { items } = await cargarWebApi(page, agentsApi);
      primary = assertPrimaryAgent(items, { organization, tenantId, isolatedSession: ctx.isolatedSession, e23Primary: ctx.e23Primary });
      assert.equal(await link.getAttribute("href"), `${agentsRoute}/${primary.id}`, "El enlace abre la ficha del principal.");
      return `La lista mostró el principal «${primary.name}» antes de crear otros asistentes.`;
    },
    async () => {
      // Ventas se crea antes que Soporte: una opción que tomara el primer equipo o el primer asistente no pasaría el paso 3.
      salesAgent = await createAgent(page, url, "Asistente Ventas E24");
      supportAgent = await createAgent(page, url, "Asistente Soporte E24");
      const { items } = await cargarWebApi(page, agentsApi);
      assert.equal(items.find((item) => item.isPrimary)?.id, primary.id, "El principal es el mismo que antes de crear los asistentes.");
      for (const [agent, key] of [[primary, "principal"], [salesAgent, "ventas"], [supportAgent, "soporte"]]) await configureProfile(page, agent, key);
      await page.goto(url(teamsRoute));
      sales = await createTeam(page, width, "Ventas E24");
      support = await createTeam(page, width, "Soporte E24");
      await assignAgent(page, sales, salesAgent);
      await assignAgent(page, support, supportAgent);
      const { items: listed } = await cargarWebApi(page, agentsApi);
      for (const [team, agent] of [[support, supportAgent], [sales, salesAgent]]) {
        assert.ok(listed.find(({ id }) => id === agent.id)?.teams.some(({ id }) => id === team.id));
      }
      return "Lucía creó Ventas y Soporte, cada uno con su perfil, y asignó un asistente distinto a cada equipo.";
    },
    async () => {
      await addMenuOption(page, url, customer.numberId, salesOption, sales);
      const menu = await addMenuOption(page, url, customer.numberId, option, support);
      assert.deepEqual(menu.map(({ label }) => label), [salesOption, option], "El menú tiene dos equipos y Soporte va segundo.");
      const path = `${api}/attention`;
      const attention = await cargarWebApi(page, path);
      await cargarWebApi(page, path, { method: "PUT", body: { ...attention,
        customers: { ...attention.customers, mode: "Assistant", returnRule: "Never", idleMinutes: null },
      } });
      const turn = await inbound(customer, { text: previousText });
      assert.ok(turn.list.findIndex(({ title }) => title === option) > 0, "La opción elegida no es la primera del menú.");
      const reply = botOption(turn, option);
      await inbound(customer, { reply });
      chat = await findConversation(page, customer, signal);
      const routed = await cargarWebApi(page, detailOf(chat));
      assert.equal(routed.conversation.team?.id, support.id, "La opción del menú asigna el chat a Soporte.");
      assert.notEqual(routed.conversation.team?.id, sales.id, "La opción no toma el primer equipo del menú.");
      assert.equal(routed.conversation.attentionMode, "Assistant", "La opción deja el chat en modo Asistente.");
      await inbound(customer, { text: "¿Dónde está mi pedido?" });
      supportMessage = await showReply(customer, { chatId: chat, teamId: support.id, assistant: supportAgent.name, reply: supportReply });
      return "Martina eligió «Consultar un pedido», la segunda opción, y respondió el asistente de Soporte.";
    },
    async () => {
      await moveChat(page, width, chat, sales);
      await inbound(customer, { text: "E24:ventas. ¿Podés retomar la referencia anterior?" });
      salesMessage = await showReply(customer, { chatId: chat, teamId: sales.id, assistant: salesAgent.name,
        reply: salesReply, previous: supportMessage });
      return "Ventas retomó la referencia del historial. El hilo conservó el mensaje de Soporte y su autor.";
    },
    async () => {
      const path = detailOf(chat);
      await page.goto(url(`/org/whatsapp/chats/${chat}`));
      await chatLog(page).waitFor();
      await changeAttention(page, width, chat, "Pasar a atención manual", "take");
      const manual = await cargarWebApi(page, path);
      assert.equal(manual.conversation.attentionMode, "Person", "El chat queda en atención de una persona.");
      assert.equal(manual.conversation.team?.id, sales.id, "Al derivar, el chat sigue en Ventas.");
      await changeAttention(page, width, chat, "Pasar a modo Asistente", "assistant-mode");
      const back = await cargarWebApi(page, path);
      assert.equal(back.conversation.attentionMode, "Assistant", "El chat vuelve al asistente.");
      assert.equal(back.conversation.team?.id, sales.id, "Volver al asistente conserva el equipo del chat.");
      await inbound(customer, { text: "E24:devuelto. Sigo con la consulta del pedido." });
      returnedMessage = await showReply(customer, { chatId: chat, teamId: sales.id, assistant: salesAgent.name,
        reply: returnedReply, previous: salesMessage });
      return "Lucía tomó el chat y lo devolvió al asistente. Siguió en Ventas y contestó su asistente.";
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
      const waiting = await newContact(2);
      assert.equal(waiting.numberId, customer.numberId, "El chat nuevo escribe al número del menú de equipos.");
      const opening = await inbound(waiting, { text: "E24:menu-libre. Hola, quiero hacer una consulta." });
      const titles = opening.list.map(({ title }) => title);
      assert.deepEqual(titles, [salesOption, option], "El chat nuevo recibe el menú de equipos.");
      const reminder = await inbound(waiting, { text: "E24:menu-libre. No sé qué opción elegir." });
      assert.ok(reminder.text?.includes(menuReminder), "Un texto libre recibe el aviso de elegir una opción.");
      assert.deepEqual(reminder.list.map(({ title }) => title), titles, "El aviso repite el menú.");
      const waitingId = await findConversation(page, waiting, signal);
      const pending = await cargarWebApi(page, detailOf(waitingId));
      assert.equal(pending.conversation.team, null, "Mientras espera el menú, el chat no tiene equipo.");
      assert.ok(!pending.messages.items.some(({ direction, assistantName }) => direction === "Outbound" && assistantName),
        "Mientras espera el menú, no contesta ningún asistente.");
      await inbound(waiting, { text: "E24:menu-libre. ¿Me pueden atender igual?" });
      await showReply(waiting, { chatId: waitingId, assistant: primary.name, reply: menuReply });
      return "El primer texto libre recibió el menú de nuevo y el segundo lo contestó el principal.";
    },
    async () => {
      await deactivateAgent(page, url, salesAgent);
      const disabled = await cargarWebApi(page, `${agentsApi}/${salesAgent.id}`);
      assert.equal(disabled.isActive, false);
      const { items } = await cargarWebApi(page, agentsApi);
      assert.ok(items.find(({ id }) => id === salesAgent.id)?.teams.some(({ id }) => id === sales.id));
      await inbound(customer, { text: "E24:baja. ¿Puedo seguir consultando?" });
      await showReply(customer, { chatId: chat, teamId: sales.id, assistant: primary.name, reply: fallbackReply, previous: returnedMessage });
      assertRepliesOnce(await cargarWebApi(page, detailOf(chat)), [
        [supportReply, supportAgent.name], [salesReply, salesAgent.name], [returnedReply, salesAgent.name], [fallbackReply, primary.name],
      ]);
      return "Ventas quedó de baja y su equipo conservó la asignación. Contestó el principal y las respuestas anteriores siguieron una vez.";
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
