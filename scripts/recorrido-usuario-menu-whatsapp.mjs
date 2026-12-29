// T23-Aclaración en la app aislada. Solo el transporte y el proveedor son simulados.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { assistantApi } from "./assistant-real-ui.mjs";
import { safeDiagnostic } from "./recorrido-diagnostico.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { casosAgentTarget, channelFailure, missingAnswer, readWhen, requireSimulatedChannel } from "./recorrido-usuario-casos-asistente.mjs";
import { botOption } from "./recorrido-usuario-e11.mjs";
import { chatLog, chatsApiOf, conversationOf, openChat } from "./recorrido-usuario-formularios.mjs";
import { enableModule, formsModuleName, sessionOf } from "./recorrido-usuario-forms.mjs";

const api = "/api/organization/whatsapp";
const greeting = "¡Hola! ¿En qué puedo ayudarte?";
const hours = "09:00 – 13:00";
export const hoursReply = "El sábado abrimos de 09:00 a 13:00.";
const question = "¿Cuánto cuesta el envío a Salta?";
const limit = "Ahora no puedo responder esa consulta. Podés elegir otra opción o pedir ayuda.";
const handoff = "Te paso con una persona para que pueda ayudarte.";
const changed = "Esa opción ya no está disponible. Podés elegir otra o pedir ayuda.";
const menuTitle = "¿Qué querés hacer?";
const choices = ["Ver menú", "Pedir una persona"];
const rows = ["▸ Horarios", "☏ Hablar con una persona"];
const definition = (id, title, expected) => Object.freeze({ id: `T23-${id}`, recorrido: "menu-whatsapp", title, expected });

export const menuWhatsAppJourney = Object.freeze({
  claves: ["menu-whatsapp"],
  title: "Menú de WhatsApp · Simulación local",
  manual: ["WhatsApp y modelos reales quedan fuera de la simulación."],
  definitions: [
    definition("01", "Un saludo", "«Hola» recibe una orientación con «Ver menú» y «Pedir una persona»."),
    definition("02", "Elegir una opción", "La lista ofrece los horarios del número y atención humana. Al elegir Horarios llega la respuesta configurada."),
    definition("03", "Una pregunta doble", "Llega el horario confirmado y después la aclaración sobre ventas. Solo la segunda respuesta ofrece botones."),
    definition("04", "Pedir una persona", "Una opción retirada no entrega su contenido. Solo el pedido de atención cambia el modo del chat."),
    definition("05", "Tope mensual", "El chat ofrece opciones sin exponer costos ni derivar a una persona."),
    definition("06", "Falla del Asistente", "La falla deja el menú disponible. El chat conserva la atención automática."),
  ],
  run,
});

export async function menuCustomer(env, width, tenantId, index, photos = false) {
  const phone = `+54911345678${(width === 390 ? 40 : 30) + index}`;
  const root = `walkthrough-${photos ? "fotos" : "menu"}-${width}`;
  const send = await env.whatsapp.begin(`${root}-${index}`, phone);
  const { numberId, menuEnabled, photosEnabled } = await send("orgNumber", { tenantId, ...(index ? { reuseScenario: `${root}-0` } : {}) });
  assert.ok(numberId && menuEnabled === true && photosEnabled === photos,
    photos ? "Se requiere el Menú simulado con Fotos habilitado." : "Se requiere el Menú simulado activo y Fotos apagado.");
  return { phone, numberId, send };
}

async function configureAgent(page) {
  const { path } = await casosAgentTarget((request) => assistantApi(page, request));
  const current = await cargarWebApi(page, path);
  const days = Array.from({ length: 7 }, () => ({ state: "Unknown", slots: [] }));
  days[5] = { state: "Open", slots: [{ from: "09:00", to: "13:00", nextDay: false }] };
  const knowledge = { business: { name: "Taller Azul", description: "Mantenimiento" }, location: { kind: "Unknown" },
    hours: { days, specialDates: [] }, faq: [] };
  const profile = { name: "Asistente del taller", presentation: "Atención del Taller Azul.", tone: "Claro y cordial",
    scope: "Responder consultas del taller.", boundaries: "Usá solo datos confirmados.", unknownResponse: "No tengo ese dato.", handoffMessage: handoff };
  const fallback = current.cases.find((item) => item.isFallback);
  const saved = await cargarWebApi(page, path, { method: "PUT", body: {
    profile, knowledge, knowledgeVersion: current.knowledgeVersion, limits: current.limits, version: current.version,
    cases: [{ id: fallback?.id ?? randomUUID(), position: 0, name: "Otras consultas", when: "Otras consultas", audience: "Both",
      input: "Any", action: { kind: "AnswerFromKnowledge" }, isFallback: true, active: true }],
  } });
  assert.ok(saved.knowledgeVersion > 0, "El horario tiene una versión guardada.");
  const attention = await cargarWebApi(page, `${api}/attention`);
  await cargarWebApi(page, `${api}/attention`, { method: "PUT", body: { ...attention,
    customers: { ...attention.customers, mode: "Assistant", returnRule: "Never", idleMinutes: null },
  } });
}

export async function setHoursOption(page, numberId, enabled) {
  const path = `${api}/numbers/${numberId}/bot`;
  const { welcome, outOfHours, schedule, version } = await cargarWebApi(page, path);
  const menu = enabled ? [{ label: "Horarios", action: "Reply", reply: hoursReply }] : [];
  const saved = await cargarWebApi(page, path, { method: "PUT", body: {
    welcome, outOfHours, schedule, version, menu, askPromotions: false, offerAccountLink: false, employeesTeamId: null,
  } });
  assert.equal(saved.menu.some((item) => item.label === "Horarios"), enabled);
}

// La bandeja prueba el estado del chat. El recibo del transporte comprueba qué llegó y en qué orden.
export async function exchange({ page, base, signal }, contact, input, expected, { buttons = false, list = false, person = false, checkThread } = {}) {
  const { send, numberId, phone } = contact;
  const data = typeof input === "string" ? { text: input } : { reply: input };
  const received = input.media ? await send(input.media) : await send("orgInbound", data);
  assert.equal(received.status, 200, "El webhook aislado aceptó la entrada.");
  await send("orgProcess");
  const chat = await conversationOf(page, phone);
  assert.equal(chat.channel.id, numberId, "La conversación pertenece al número de la prueba.");
  const detail = await readWhen(page, `${chatsApiOf()}/${chat.id}`, ({ messages }) =>
    expected.every((line) => messages.items.some((item) => item.direction === "Outbound" && item.text === line)),
  { signal, label: "La respuesta esperada no se registró en el chat." });
  assert.equal(detail.conversation.attentionMode, person ? "Person" : "Assistant");
  assert.equal(detail.conversation.needsPerson?.reason, person ? "RequestedPerson" : undefined);
  if (input.media) {
    const files = detail.messages.items.filter((item) => item.direction === "Inbound" && item.file);
    assert.equal(files.length, 1, "El adjunto se conserva una sola vez en su chat.");
    assert.equal(files[0].file.state, "Stored");
    assert.equal(files[0].file.mediaType, input.mime);
    assert.ok(!detail.messages.items.some((item) => item.documentAction || item.kind === "Form"));
  }
  const delivery = await send("orgDeliver");
  if (input.media) assert.equal(delivery.flowsCount, 0);
  assert.equal(delivery.delivered, expected.length, "Debe llegar exactamente la cantidad de mensajes prevista.");
  assert.deepEqual(delivery.messages.map((item) => item.text), expected);
  const last = delivery.messages.at(-1);
  for (const item of delivery.messages) {
    assert.deepEqual(item.buttons.map((button) => button.title), buttons && item === last ? choices : []);
    assert.deepEqual(item.list.map((row) => row.title), item === last && list ? (list === true ? rows : list) : []);
  }
  await openChat(page, base, chat.id);
  for (const text of expected) await chatLog(page).getByText(text, { exact: true }).first().waitFor();
  if (checkThread) await checkThread(chatLog(page), detail.messages.items, expected);
  return last;
}

export async function prepareMenu({ env, page, platformPage, width, base, owner, operator, login }, control, photos = false) {
  const viewport = platformPage.viewportSize();
  await login(owner, "business", page);
  const { tenantId } = await sessionOf(page);
  try {
    if (width === 390) await platformPage.setViewportSize({ width: 1440, height: viewport.height });
    for (const name of ["WhatsApp", formsModuleName]) {
      await enableModule(platformPage, base, tenantId, name, "Probar el menú en la organización aislada", operator);
    }
  } finally {
    if (width === 390) await platformPage.setViewportSize(viewport);
  }
  await control("prepare", { email: owner, access: "business", tenantId });
  const first = await menuCustomer(env, width, tenantId, 0, photos);
  await configureAgent(page);
  await setHoursOption(page, first.numberId, true);
  return { tenantId, first };
}

async function run(ctx) {
  const { env, page, width, owner, record } = ctx;
  const control = await requireSimulatedChannel(env.command, "Menú");
  const step = (id, action) => record(`T23-${id}`, width, () => page, action, (error) => safeDiagnostic(error.message));
  let tenantId;
  let first;
  let second;
  let welcome;
  let clarification;
  const quota = (monthlyFraction) => control("quotas", { email: owner, access: "business", tenantId, remainingMessages: 50, monthlyFraction });
  const openList = (contact, answer) => exchange(ctx, contact, { type: "button", id: answer.buttons[0].id }, [menuTitle], { list: true });

  await step("01", async () => {
    ({ tenantId, first } = await prepareMenu(ctx, control));
    welcome = await exchange(ctx, first, "Hola", [greeting], { buttons: true });
    return `El saludo ofreció «${welcome.buttons[0].title}» y «${welcome.buttons[1].title}». Fotos quedó apagado.`;
  });
  await step("02", async () => {
    const menu = await openList(first, welcome);
    await exchange(ctx, first, botOption(menu, rows[0]), [hoursReply]);
    return `La lista mostró ${menu.list.map(({ title }) => title).join(" y ")}. Al elegir Horarios llegó una sola respuesta.`;
  });
  await step("03", async () => {
    second = await menuCustomer(env, width, tenantId, 1);
    clarification = await exchange(ctx, second, "¿Abren el sábado? ¿Cuánto vendimos?", [hours, missingAnswer], { buttons: true });
    return "Se entregó el horario seguido de la aclaración sobre el dato faltante. Solo la segunda salida llevaba los dos botones.";
  });
  await step("04", async () => {
    const menu = await openList(second, clarification);
    await setHoursOption(page, second.numberId, false);
    const updated = await exchange(ctx, second, botOption(menu, rows[0]), [changed], { buttons: true });
    await exchange(ctx, second, { type: "button", id: updated.buttons[1].id }, [handoff], { person: true });
    return "El horario retirado quedó fuera de la respuesta. «Pedir una persona» generó un solo pase.";
  });
  await step("05", async () => {
    const contact = await menuCustomer(env, width, tenantId, 2);
    try {
      await quota(1);
      await exchange(ctx, contact, question, [limit], { buttons: true });
    } finally {
      await quota(0);
    }
    return "Con el tope mensual alcanzado llegaron las dos opciones sin exponer el motivo interno.";
  });
  await step("06", async () => {
    const contact = await menuCustomer(env, width, tenantId, 3);
    await exchange(ctx, contact, `T23:falla. ${question}`, [channelFailure], { buttons: true });
    return "Tras la falla simulada llegaron las dos opciones y la atención siguió en el Asistente.";
  });
}
