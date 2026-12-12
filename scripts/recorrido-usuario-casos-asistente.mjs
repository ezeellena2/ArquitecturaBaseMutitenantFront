import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { createAssistantControl } from "./assistant-real-control.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { chatLog, chatsApiOf, createForm, draftForm, formsApi, openChat, publishForm, saveForm, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { act, apiResponse, enableModule, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import { safeDiagnostic } from "./recorrido-usuario.mjs";

const assistantRoute = "/org/whatsapp/asistente";
const agentPath = "/api/organization/whatsapp/assistant/agent";
const attentionPath = "/api/organization/whatsapp/attention";
const formName = "Pedido de service E23";
const answer = "Sí, hacemos envíos a Córdoba.";
const burst = [answer, "Podés consultar por tu pedido.", "Gracias por escribir a Grupo Delta."];
const phonesByWidth = Object.freeze({ 1440: [33, 34, 35, 36, 37, 38, 39], 390: [43, 44, 45, 46, 47, 48, 49] });
const definition = (id, title, expected) => Object.freeze({ id: `E23-${id}`, recorrido: "los-casos-del-asistente", title, expected });
const role = (scope, kind, name) => scope.getByRole(kind, { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const button = (scope, name) => role(scope, "button", name);

export const casosAsistenteDefinitions = Object.freeze([
  definition("01", "Lucía configura y prueba", "Guarda el perfil y un caso; Probar muestra qué haría y dice que no hubo un envío."),
  definition("02", "Una ráfaga con tres acciones", "La bandeja muestra las tres respuestas automáticas de un turno de Martina."),
  definition("03", "Una pregunta sin respuesta", "El chat pasa a una persona y deja visible el estado de atención."),
  definition("04", "Sale el formulario", "La oferta habilitada sale por el canal y la bandeja la muestra como formulario."),
  definition("05", "Llega al tope de ofrecimientos", "El segundo intento del mismo chat deriva con el motivo y el tope de un ofrecimiento."),
  definition("06", "Tres personas escriben a la vez", "Cada chat recibe su respuesta y conserva su identificador independiente."),
  definition("07", "Un audio en la bandeja", "El webhook recibe el Opus, la bandeja muestra la transcripción y se entrega la respuesta."),
  definition("08", "Una regla desde un texto", "La propuesta queda en edición y la revisión del servidor permanece intacta."),
]);

export const casosAsistenteManualChecks = Object.freeze([
  "La evaluación B13 con el modelo real requiere autorización para usar el proveedor externo.",
]);

export async function requireSimulatedChannel(command) {
  const control = createAssistantControl(command);
  const { simulated, speechSimulated } = await control("channelReady");
  assert.ok(simulated === true && speechSimulated === true, "El recorrido de E23 requiere el proveedor de canal simulado de Testing y su transcripción simulada.");
  return control;
}

async function readWhen(page, route, match, { signal, label }) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    signal?.throwIfAborted();
    const data = await cargarWebApi(page, route);
    if (match(data)) return data;
    await wait(450, null, { signal });
  }
  assert.fail(label);
}

export async function runCasosAsistenteJourney(ctx) {
  const { page, platformPage, width, env, base, login, owner, operator, record, signal } = ctx;
  const control = await requireSimulatedChannel(env.command);
  const phone = width === 390;
  const platformViewport = platformPage.viewportSize();
  const url = (path) => new URL(path, base).href;
  const saveAgent = () => act(page, apiResponse("PUT", agentPath), () => button(page, "Guardar cambios").click(), { status: 200 });
  assert.ok(width in phonesByWidth, "El recorrido de E23 corre a 1440 o a 390.");
  let ownerReady = false;
  let completed = false;
  let form;
  let tenantId;
  let burstCustomer;
  let offerChat;
  let offerCustomer;

  const customer = async (index) => {
    const number = `+54911345678${phonesByWidth[width][index]}`;
    const rootScenario = `walkthrough-e23-${width}-0`;
    const send = await env.whatsapp.begin(`walkthrough-e23-${width}-${index}`, number);
    const { numberId } = await send("orgNumber", { tenantId, ...(index > 0 ? { reuseScenario: rootScenario } : {}) });
    return { number, numberId, send };
  };
  const inbound = async ({ send }, text) => {
    assert.equal((await send("orgInbound", { text })).status, 200, "El texto llegó al webhook aislado.");
  };
  const waitConversation = (id, match, label) => readWhen(page, `${chatsApiOf()}/${id}`, match, { signal, label });
  const findChat = async ({ number, numberId }) => {
    const params = new URLSearchParams({ page: "1", pageSize: "10", search: number.slice(1) });
    const matches = (row) => row.displayNumber === number && row.channel.id === numberId;
    const { conversations } = await readWhen(page, `${chatsApiOf()}?${params}`, (result) => result.conversations.items.some(matches), {
      signal, label: "El chat no apareció en el número del escenario.",
    });
    return conversations.items.find(matches).id;
  };
  const runTurn = async (contact, text) => {
    await inbound(contact, text);
    await contact.send("orgProcess");
    return findChat(contact);
  };
  const show = async (chat, text) => {
    await openChat(page, base, chat);
    if (text) await chatLog(page).getByText(text, { exact: true }).first().waitFor();
  };

  const steps = [
    async () => {
      await login(owner, "business", page);
      ownerReady = true;
      ({ tenantId } = await sessionOf(page));
      if (phone) await platformPage.setViewportSize({ width: 1440, height: platformViewport.height });
      const why = "Comprobar el asistente en la organización aislada";
      await enableModule(platformPage, base, tenantId, "WhatsApp", why, operator);
      await enableModule(platformPage, base, tenantId, formsModuleName, why, operator);
      await control("prepare", { email: owner, access: "business", tenantId });
      burstCustomer = await customer(0);

      await page.goto(url(`${assistantRoute}?tab=perfil`));
      await role(page, "textbox", /^Nombre/u).fill("Asistente de Grupo Delta");
      await role(page, "textbox", /Mensaje fijo al derivar/u).fill("Te paso con una persona del equipo.");
      await role(page, "tab", "Casos").click();
      await button(page, "Agregar caso").click();
      const editor = role(page, "dialog", "Agregar caso");
      await role(editor, "textbox", /^Nombre/u).fill("Envíos y pedidos");
      await role(editor, "textbox", /^Cuándo/u).fill("Preguntan por envíos o pedidos del negocio.");
      await pick(page, editor, "Qué hacer", "Responder con el conocimiento");
      await button(editor, "Confirmar").click();
      await saveAgent();
      const saved = await cargarWebApi(page, agentPath);
      assert.ok(saved.cases.some((item) => item.name === "Envíos y pedidos" && item.active));
      await button(page, "Probar").click();
      await role(page, "textbox", /^Mensajes/u).fill("¿Hacen envíos a Córdoba?");
      const response = await act(page, apiResponse("POST", `${agentPath}/test`), () => button(page, "Probar").click(), { status: 200 });
      assert.equal((await response.json()).actions[0].preview.text, answer);
      await page.getByText("No se mandó nada.", { exact: true }).waitFor();
      return "El caso quedó guardado. La prueba mostró la respuesta que usaría sin enviarla.";
    },
    async () => {
      const attention = await cargarWebApi(page, attentionPath);
      await cargarWebApi(page, attentionPath, { method: "PUT", body: { ...attention,
        customers: { ...attention.customers, mode: "Assistant", returnRule: "Never", idleMinutes: null },
      } });
      const contact = burstCustomer;
      const started = performance.now();
      const id = await runTurn(contact, "E23:rafaga. ¿Hacen envíos a Córdoba, puedo consultar por mi pedido y quién atiende?");
      const result = await waitConversation(id, ({ messages }) => burst.every((line) => messages.items.some(({ text }) => text === line)), "El turno no registró las tres respuestas.");
      assert.equal(result.messages.items.filter(({ text }) => burst.includes(text)).length, 3);
      await contact.send("orgDeliver");
      const elapsed = Math.round(performance.now() - started);
      await show(id, burst[0]);
      for (const line of burst.slice(1)) await chatLog(page).getByText(line, { exact: true }).first().waitFor();
      return `El turno de la bandeja contiene las tres respuestas. Texto a despacho aislado: ${elapsed} ms.`;
    },
    async () => {
      const contact = await customer(1);
      const id = await runTurn(contact, "E23:desconocido. ¿Pueden confirmar el valor de un repuesto nuevo?");
      const result = await waitConversation(id, ({ conversation }) => conversation.needsPerson != null, "El turno no derivó a una persona.");
      assert.equal(result.conversation.attentionMode, "Person");
      await contact.send("orgDeliver");
      await show(id, "Te paso con una persona del equipo.");
      return "El estado del chat pasó a atención por una persona y salió el mensaje fijo de derivación.";
    },
    async () => {
      const agent = await cargarWebApi(page, agentPath);
      await cargarWebApi(page, agentPath, { method: "PUT", body: { profile: agent.profile, cases: agent.cases, version: agent.version,
        limits: { ...agent.limits, customers: { ...agent.limits.customers, formOffersPerDay: 1 } },
      } });
      await draftForm(page, base, { name: formName, submitLabel: "Enviar pedido", prefix: "SVE23", audience: "Customers",
        questions: [{ label: "Qué hay que reparar", type: "ShortText" }],
      }, { phone });
      form = await createForm(page);
      await role(page, "textbox", /Cuándo lo ofrece el asistente/u).fill("Cuando solicitan cargar un pedido de servicio técnico.");
      await saveForm(page, form);
      await publishForm(page, form, 1);
      offerCustomer = await customer(2);
      offerChat = await runTurn(offerCustomer, "E23:servicio. Quiero cargar un pedido de service.");
      await waitConversation(offerChat, ({ messages }) => messages.items.some(({ kind }) => kind === "Form"), "La oferta no dejó un formulario en el chat.");
      const outbox = await offerCustomer.send("orgDeliver");
      assert.equal(outbox.flowsCount, 1);
      await show(offerChat);
      await chatLog(page).getByText(formName, { exact: true }).first().waitFor();
      return "La publicación vigente se ofreció como formulario y el despachador registró una salida.";
    },
    async () => {
      await inbound(offerCustomer, "E23:servicio. Quiero cargar otro pedido de service.");
      await offerCustomer.send("orgProcess");
      const result = await waitConversation(offerChat, ({ conversation }) => conversation.needsPerson?.reason === "DailyOfferLimit", "El segundo intento no mostró el límite de ofrecimientos.");
      assert.equal(result.conversation.needsPerson.limit, 1);
      assert.equal((await offerCustomer.send("orgDeliver")).flowsCount, 1);
      await show(offerChat, "Te paso con una persona del equipo.");
      return "El segundo intento quedó derivado por el tope de un ofrecimiento. El despachador conserva una única salida de formulario.";
    },
    async () => {
      const contacts = [];
      for (const index of [3, 4, 5]) contacts.push(await customer(index));
      // El control de archivo procesa una orden por vez. Se encolan las tres entradas antes de drenar el worker de la API.
      for (const contact of contacts) await inbound(contact, "¿Hacen envíos a Córdoba?");
      await contacts[0].send("orgProcess");
      const chats = await Promise.all(contacts.map(findChat));
      assert.equal(new Set(chats).size, 3);
      await Promise.all(chats.map((id) => waitConversation(id, ({ messages }) => messages.items.some(({ text }) => text === answer),
        "Una persona no recibió la respuesta en su propio chat.")));
      for (const { send } of contacts) await send("orgDeliver");
      await show(chats[0], answer);
      return "La API procesó tres entradas encoladas en tres chats distintos. Cada uno tuvo su respuesta.";
    },
    async () => {
      const contact = await customer(6);
      const transcript = "¿Hacen envíos a Córdoba?";
      const started = performance.now();
      assert.equal((await contact.send("orgInboundAudio")).status, 200, "El Opus llegó al webhook aislado.");
      await contact.send("orgProcess");
      const id = await findChat(contact);
      await waitConversation(id, ({ messages }) => messages.items.some((message) => message.transcript === transcript)
        && messages.items.some(({ text }) => text === answer), "El chat no registró la transcripción y su respuesta.");
      await contact.send("orgDeliver");
      const elapsed = Math.round(performance.now() - started);
      await show(id, answer);
      await chatLog(page).getByText(transcript, { exact: true }).first().waitFor();
      return `La bandeja mostró la transcripción simulada y la respuesta. Audio a despacho aislado: ${elapsed} ms.`;
    },
    async () => {
      const rulesPath = `${formsApi}/${form.id}/rules`;
      const loaded = await act(page, apiResponse("GET", rulesPath),
        () => page.goto(url(`/org/formularios/${form.id}/reglas`)), { status: 200 });
      const before = await loaded.json();
      await button(page, "Armar desde un texto").click();
      const proposal = role(page, "dialog", "Armar desde un texto");
      await role(proposal, "textbox", "Qué tiene que pasar").fill("Cuando llegue una respuesta, prepará el PDF.");
      await act(page, apiResponse("POST", `${rulesPath}/proposals`), () => button(proposal, "Armar").click(), { status: 200 });
      await button(page, "Guardar reglas").waitFor();
      assert.equal((await cargarWebApi(page, rulesPath)).revision, before.revision);
      return "El editor mostró la propuesta. La revisión guardada del formulario siguió igual.";
    },
  ];

  try {
    for (const [index, step] of steps.entries()) {
      await record(casosAsistenteDefinitions[index].id, width, () => page, step, (error) => safeDiagnostic(error.message));
    }
    completed = true;
  } finally {
    await platformPage.setViewportSize(platformViewport);
    if (ownerReady && completed && !ctx.isolatedSession) {
      // La propuesta quedó sin guardar a propósito. La salida del recorrido confirma solo ese descarte.
      const discardDraft = (dialog) => dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss();
      page.on("dialog", discardDraft);
      try { await signOutOwnerFromHome(ctx); } finally { page.off("dialog", discardDraft); }
    }
  }
}
