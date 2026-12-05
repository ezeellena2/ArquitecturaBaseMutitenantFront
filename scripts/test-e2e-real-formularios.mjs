import assert from "node:assert/strict";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import { pickerButton } from "./e2e-pieza.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import {
  act, addOptions, apiResponse, createCatalog, enableModule, formsModuleName, openCatalog, openCatalogs, saveCatalog, sessionOf, startCatalog,
  visitReasons,
} from "./recorrido-usuario-forms.mjs";
import {
  addQuestion, answerForm, chatLog, choiceIds, conversationOf, createForm, customerWrites, deliverForm, draftForm, fieldName, flowKey, formDetail,
  formsApi, formulariosPhones, inboundForms, offeredIds, openAnswers, openChat, openForm, openOfficialPreview, publishForm, questionsByLabel,
  recordNumber, saveForm, savedForm, sendFormFromChat, takeChat,
} from "./recorrido-usuario-formularios.mjs";
import { sendWithCooldown } from "./recorrido-usuario-whatsapp.mjs";
import { fillOtp } from "./test-e2e-real-ui.mjs";
import { responsesForAction } from "./test-e2e-real-whatsapp-action.mjs";

/**
 * E2E real de Formularios (E14, fila «E2E real y recorrido» de la §10 de 14-parte-archivos-tests-y-meta.md): los siete casos,
 * con el front, la sesión, la base y el canal de prueba de WhatsApp reales y sin Meta (RecorridoWhatsAppModule del back: un
 * cliente de Flows falso que publica al primer intento, `orgDeliver` que entrega lo que sale y `orgFormReply` que responde el
 * formulario con su flow_token, firmado como Meta). Antes, Plataforma prende Formularios y WhatsApp en la organización de la
 * preparación E7 y el control conecta un número. La vista oficial carga una página simulada en lugar de la de Meta. Publicar
 * con el número de una organización contra Meta y abrirlo en un Android y en un iPhone es de la I1 de la etapa 10: va a mano.
 */
export const formulariosE2ECases = [
  ["FOR-01", "Crear «Visita a cliente» con los siete tipos y un título por la pantalla, y publicarlo en el canal de prueba"],
  ["FOR-02", "Mandarlo a una cuenta en inglés: el formulario llega como está escrito y los textos del sistema, en inglés"],
  ["FOR-03", "Responderlo y ver el número tras recargar, con «Sin respuesta» en la que quedó vacía"],
  ["FOR-04", "Un catálogo en una pregunta de «elegir varias»: publicar, mandar y responder con dos opciones"],
  ["FOR-05", "Una opción dada de baja antes de responder: no se guarda, «Mandar de nuevo» y el número sigue sin saltos"],
  ["FOR-06", "Cortar la red al publicar: la pantalla relee y «Repetir el mismo intento» publica una sola versión"],
  ["FOR-07", "Abrir la vista oficial y recorrerla, simulada, sin ir a Meta"],
];

/** Lo que cada caso necesita que haya corrido antes, en la misma corrida. */
export const formulariosDependencies = Object.freeze({
  "FOR-02": ["FOR-01"], "FOR-03": ["FOR-02"], "FOR-04": ["FOR-02"], "FOR-05": ["FOR-04"], "FOR-06": ["FOR-01"], "FOR-07": ["FOR-01"],
});

export function validateFormulariosCases(cases) {
  assert.ok(Array.isArray(cases) && cases.length > 0 && cases.every((id) => formulariosE2ECases.some(([known]) => known === id))
    && new Set(cases).size === cases.length, "Casos de Formularios inválidos.");
  for (const [index, id] of cases.entries())
    for (const needed of formulariosDependencies[id] ?? [])
      assert.ok(cases.slice(0, index).includes(needed), `${id} sigue a ${needed}, en la misma corrida.`);
}

/** El operador de Plataforma que prende los módulos (el del asistente real a 1440). */
const operatorEmail = "e2e-a1-operator@example.test";

/** Los siete tipos y un título, para el E2E: con «Tipo de visita» (elegir una) además de las del recorrido. */
export const e2eForm = Object.freeze({
  name: "Visita a cliente", submitLabel: "Enviar visita", prefix: "VIS", audience: "Both", title: "Datos de la visita",
  questions: Object.freeze([
    { label: "Cliente", type: "ShortText", required: true, maxLength: "80" },
    { label: "Observaciones", type: "LongText" },
    { label: "Horas", type: "Number", decimals: "2", required: true },
    { label: "Fecha de la visita", type: "Date", required: true },
    { label: "Conforme", type: "YesNo", required: true },
    { label: "Tipo de visita", type: "Choice", options: ["Instalación", "Reparación"], required: true },
    { label: "Fallas", type: "MultiChoice", options: ["Pérdida de agua", "Ruido", "No enciende"], min: "1", max: "2" },
  ]),
});

/** Los textos del sistema en inglés que lleva el formulario (WhatsAppTexts.en.resx). */
export const englishFlowTexts = Object.freeze({
  message: (name) => `Complete the form “${name}”.`,
  cta: "Open form",
  numberHelp: "No thousands separator; up to 2 decimals with a dot",
  chooseUpTo: (n) => `Choose up to ${n}`,
  yesNo: [{ id: "true", title: "Yes" }, { id: "false", title: "No" }],
});

/**
 * Cómo identifica WhatsApp el formulario que sale (§6.4, WhatsAppFlowSessionBuilder): con el id de Meta va por `flow_id` y sin
 * nombre; sin id, por el nombre de la publicación, que empieza con el del formulario. Dice si el envío nombra ese formulario así.
 */
export function flowIdentifiesForm(flow, formName) {
  if (typeof flow?.flowId === "string" && flow.flowId.trim() !== "") return flow.flowName === null || flow.flowName === undefined;
  return typeof flow?.flowName === "string" && flow.flowName.startsWith(formName);
}

/**
 * La cuenta de quien recibe, en inglés: se registra con su WhatsApp (OTP del control) en un navegador aparte y guarda «English»
 * en «Tus datos» (PUT /api/me con su versión). Así el chat de Clientes de ese número propone y manda en inglés.
 */
async function englishCustomer(browser, env, phone, scenario) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
  try {
    const person = await context.newPage();
    person.setDefaultTimeout(30_000);
    const signup = await env.whatsapp.begin(scenario, phone);
    await person.goto(new URL("/registro", baseUrl).href);
    await pickerButton(person, "Método de ingreso").click();
    await person.getByRole("option", { name: "WhatsApp", exact: true }).click();
    await person.getByRole("textbox", { name: /^(Tu )?número de WhatsApp$/iu }).fill(phone);
    await person.getByRole("checkbox", { name: /Acepto los Términos/u }).check();
    await sendWithCooldown(async () => (await responsesForAction(person, [apiResponse("POST", "/api/auth/signup")],
      () => person.getByRole("button", { name: "Crear cuenta", exact: true }).click()))[0]);
    await fillOtp(person, (await signup("code")).proof);
    await act(person, apiResponse("POST", "/api/auth/signup/verify"),
      () => person.getByRole("button", { name: "Verificar y crear la cuenta", exact: true }).click(), { status: 204 });
    // La cuenta nueva llega a su Inicio, con su sesión.
    await person.waitForURL((url) => url.origin === baseUrl.origin && url.pathname === "/");
    await person.getByRole("button", { name: /, Personal$/u }).waitFor();
    const me = await assistantApi(person, { route: "/api/me" });
    assert.equal(me.status, 200, "La cuenta nueva lee /api/me.");
    const saved = await assistantApi(person, { route: "/api/me", method: "PUT",
      body: { firstName: "Grace", lastName: "Walker", culture: "en-US", timeZoneId: me.body.timeZoneId, version: me.body.version } });
    assert.equal(saved.status, 200, `Guardar el idioma respondió ${saved.status}.`);
  } finally { await context.close(); }
}

/** Los pasos de la corrida: lo que arma uno lo usa el que sigue (formulariosDependencies). */
export function formulariosE2ESteps({ page, browser, env, org, tag }) {
  const base = baseUrl;
  let form; let conversationId; let catalog; let flows = 0;
  const created = () => { assert.ok(form, "Sigue a FOR-01, que crea el formulario."); return form; };
  const chat = () => { assert.ok(conversationId, "Sigue a FOR-02, que abre el chat en inglés."); return conversationId; };
  const withCatalog = () => { assert.ok(catalog, "Sigue a FOR-04, que suma el catálogo."); return catalog; };
  // Lo obligatorio de cada respuesta, con los ids de la versión publicada.
  const required = (questions) => ({
    [questions.Cliente.fieldId]: "Metalúrgica Sur",
    [questions.Horas.fieldId]: "12.50",
    [questions["Fecha de la visita"].fieldId]: "2026-12-04",
    [questions.Conforme.fieldId]: "true",
    [questions["Tipo de visita"].fieldId]: choiceIds(questions["Tipo de visita"], ["Reparación"])[0],
    [questions.Fallas.fieldId]: choiceIds(questions.Fallas, ["Ruido", "Pérdida de agua"]),
  });
  const sendAgain = async (options) => {
    const current = created();
    const { forms } = await openChat(page, base, chat());
    assert.equal(forms.available, true, "Sin envíos pendientes, se le puede mandar otro.");
    await sendFormFromChat(page, chat(), current.name, { expectedMessage: englishFlowTexts.message(current.name), ...options });
    return deliverForm(org, ++flows);
  };
  // Publica cortando el pedido: `reach` dice si llega al servidor antes de cortarse. Devuelve las claves que mandó.
  const publishCut = async (current, version, reach) => {
    const publications = `${formsApi}/${current.id}/publications`;
    const keys = []; const statuses = [];
    const cut = async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      keys.push(route.request().headers()["idempotency-key"]);
      if (reach) statuses.push((await route.fetch()).status());
      return route.abort("failed");
    };
    const matches = (url) => url.pathname === publications;
    await page.route(matches, cut);
    try {
      await act(page, apiResponse("POST", `${formsApi}/${current.id}/publication-checks`),
        () => page.getByRole("button", { name: "Publicar en WhatsApp", exact: true }).filter({ visible: true }).first().click(), { status: 200 });
      const dialog = page.getByRole("dialog", { name: `Publicar la versión ${version} en WhatsApp`, exact: true });
      // Cortado el pedido, el diálogo se cierra y la pantalla relee el formulario.
      await act(page, apiResponse("GET", `${formsApi}/${current.id}`),
        () => dialog.getByRole("button", { name: `Publicar versión ${version}`, exact: true }).click(), { status: 200 });
      await dialog.waitFor({ state: "hidden" });
    } finally { await page.unroute(matches, cut); }
    assert.equal(keys.length, 1, "Salió un solo pedido de publicar.");
    assert.ok(keys[0], "El pedido llevaba su Idempotency-Key.");
    return { key: keys[0], statuses };
  };

  return {
    "FOR-01": async () => {
      await draftForm(page, base, e2eForm, { title: e2eForm.title });
      form = await createForm(page);
      assert.deepEqual(form.questions.map((question) => question.type), ["ShortText", "LongText", "Number", "Date", "YesNo", "Choice", "MultiChoice"]);
      assert.equal(form.titles.length, 1, "El título quedó con el formulario.");
      await publishForm(page, form, 1);
      const detail = await formDetail(page, form.id);
      assert.equal(detail.activeVersion?.number, 1);
      assert.equal(detail.prefixLocked, true, "El prefijo queda fijo al publicar la primera versión.");
      assert.ok(detail.publication?.flowName?.startsWith(form.name), "En WhatsApp se llama como el formulario.");
      return `«${form.name}» con los siete tipos y «${e2eForm.title}», creado por la pantalla y publicado en el canal de prueba como «Publicado · versión 1».`;
    },
    "FOR-02": async () => {
      const current = created();
      await englishCustomer(browser, env, formulariosPhones.e2e, `e14-signup-${tag}`);
      await customerWrites(org, "Hi, I need the visit form.");
      conversationId = (await conversationOf(page, formulariosPhones.e2e)).id;
      await openChat(page, base, conversationId);
      await takeChat(page, conversationId);
      const { forms } = await openChat(page, base, conversationId);
      assert.match(forms.culture, /^en/u, "El chat es de una cuenta en inglés.");
      assert.equal(forms.available, true);
      await sendFormFromChat(page, conversationId, current.name, { expectedMessage: englishFlowTexts.message(current.name) });
      const flow = await deliverForm(org, ++flows);
      // Los textos del sistema van en inglés; el formulario, como está escrito: su nombre y sus preguntas, sin traducir.
      assert.equal(flow.body, englishFlowTexts.message(current.name));
      assert.equal(flow.flowCta, englishFlowTexts.cta);
      assert.equal(flow.data.sys_num_2, englishFlowTexts.numberHelp);
      assert.equal(flow.data.sys_multi_2, englishFlowTexts.chooseUpTo(2));
      assert.deepEqual(flow.data.sys_yes_no, englishFlowTexts.yesNo);
      assert.ok(flowIdentifiesForm(flow, current.name), `El formulario sale por su id de Meta o por el nombre publicado: ${JSON.stringify({ flowId: flow.flowId, flowName: flow.flowName })}.`);
      await chatLog(page).getByRole("group", { name: `Formulario: ${current.name}`, exact: true }).first().waitFor();
      return `La cuenta en inglés recibió «${englishFlowTexts.message(current.name)}» con «${englishFlowTexts.cta}», «${englishFlowTexts.numberHelp}», «${englishFlowTexts.chooseUpTo(2)}» y Yes/No; el formulario, el publicado en castellano.`;
    },
    "FOR-03": async () => {
      const current = created();
      const id = chat();
      const questions = questionsByLabel(await formDetail(page, current.id));
      await answerForm(org, required(questions));
      const saved = await savedForm(page, id, recordNumber(current.prefix, 1));
      assert.equal(saved.byLabel.Cliente.value, "Metalúrgica Sur");
      assert.match(String(saved.byLabel.Horas.value), /^12[.,]50?$/u, "Las horas con sus decimales.");
      assert.equal(saved.byLabel.Observaciones?.value ?? null, null, "Las observaciones quedaron sin respuesta.");
      assert.equal(saved.byLabel["Tipo de visita"].value, "Reparación");
      assert.deepEqual([...saved.byLabel.Fallas.value].sort(), ["Pérdida de agua", "Ruido"]);
      await openChat(page, base, id);
      const answers = await openAnswers(page, { displayNumber: recordNumber(current.prefix, 1), count: 7 });
      await answers.getByText("Sin respuesta", { exact: true }).first().waitFor();
      return `La respuesta entró por el webhook firmada, se guardó como ${recordNumber(current.prefix, 1)} y, tras recargar, la tarjeta lo dice; «Ver las 7 respuestas» muestra «Sin respuesta» en las observaciones.`;
    },
    "FOR-04": async () => {
      const current = created();
      const id = chat();
      await openCatalogs(page, base);
      await startCatalog(page, { name: `Motivos de visita ${tag}`, description: "Por qué se visita a un cliente." });
      await addOptions(page, visitReasons.map((text) => ({ text })));
      catalog = await createCatalog(page);
      await openForm(page, base, current);
      await addQuestion(page, { label: "Motivo", type: "Catalog", catalog: catalog.name, multiple: true, max: "2" });
      await page.getByText("Elegir de un catálogo, varias, hasta 2", { exact: true }).filter({ visible: true }).first().waitFor();
      await saveForm(page, current);
      await publishForm(page, current, 2);
      const flow = await sendAgain({ optionsText: `${visitReasons.length} opciones` });
      const questions = questionsByLabel(await formDetail(page, current.id));
      assert.deepEqual(flow.data[flowKey(questions.Motivo.fieldId)].map((option) => option.title), visitReasons);
      const reasons = [visitReasons[0], visitReasons[2]];
      await answerForm(org, { ...required(questions), [questions.Motivo.fieldId]: offeredIds(flow, questions.Motivo.fieldId, reasons) });
      const number = recordNumber(current.prefix, 2);
      const saved = await savedForm(page, id, number);
      assert.equal(saved.byLabel.Motivo.catalogName, catalog.name);
      assert.deepEqual([...saved.byLabel.Motivo.value].sort(), [...reasons].sort());
      await openChat(page, base, id);
      const answers = await openAnswers(page, { displayNumber: number, count: 8 });
      await answers.getByText(catalog.name, { exact: true }).first().waitFor();
      return `«Motivo», de «${catalog.name}» con varias hasta 2, salió en la versión 2 con sus ${visitReasons.length} opciones; la respuesta con «${reasons.join("» y «")}» se guardó como ${number} con el catálogo debajo.`;
    },
    "FOR-05": async () => {
      const current = created();
      const id = chat();
      const reasons = withCatalog();
      const flow = await sendAgain({ optionsText: `${visitReasons.length} opciones` });
      const questions = questionsByLabel(await formDetail(page, current.id));
      const withdrawn = visitReasons[2];
      // La opción se da de baja con el formulario ya en el teléfono, antes de que la persona lo mande.
      await openCatalog(page, base, reasons, visitReasons[0]);
      await page.getByRole("checkbox", { name: `Activa: ${withdrawn}`, exact: true }).click();
      await saveCatalog(page, reasons.id);
      const savedBefore = (await inboundForms(page, id)).filter((item) => item.state === "Saved").length;
      await answerForm(org, { ...required(questions), [questions.Motivo.fieldId]: offeredIds(flow, questions.Motivo.fieldId, [withdrawn]) });
      const rejected = (await inboundForms(page, id)).filter((item) => item.errorCode === "Forms.Record.OptionWithdrawn");
      assert.equal(rejected.length, 1, "La respuesta con la opción dada de baja no se guardó.");
      assert.equal(rejected[0].errorFieldLabel, "Motivo");
      assert.equal(rejected[0].displayNumber ?? null, null, "No se gastó un número.");
      await openChat(page, base, id);
      const log = chatLog(page);
      await log.getByText("Motivo: una opción se dio de baja. No se guardó la respuesta.", { exact: true }).first().waitFor();
      await log.getByRole("button", { name: "Mandar de nuevo", exact: true }).last().click();
      await sendFormFromChat(page, id, current.name, { resend: true, optionsText: `${visitReasons.length - 1} opciones`,
        expectedMessage: englishFlowTexts.message(current.name) });
      const again = await deliverForm(org, ++flows);
      assert.deepEqual(again.data[flowKey(questions.Motivo.fieldId)].map((option) => option.title),
        visitReasons.filter((text) => text !== withdrawn), "La baja ya no se ofrece.");
      await answerForm(org, { ...required(questions), [questions.Motivo.fieldId]: offeredIds(again, questions.Motivo.fieldId, [visitReasons[0]]) });
      const number = recordNumber(current.prefix, savedBefore + 1);
      await savedForm(page, id, number);
      await openChat(page, base, id);
      await chatLog(page).getByText(`Guardada como ${number}`, { exact: true }).first().waitFor();
      return `Con «${withdrawn}» dada de baja, la respuesta no se guardó («Motivo: una opción se dio de baja…») ni gastó número; «Mandar de nuevo» ofreció ${visitReasons.length - 1} opciones y la nueva respuesta se guardó como ${number}, sin saltos.`;
    },
    "FOR-06": async () => {
      const current = created();
      await openForm(page, base, current);
      const submit = page.getByRole("textbox", { name: fieldName("Texto del botón final") });
      // El pedido no llega: la pantalla relee, no encuentra la publicación y ofrece repetir con la misma clave.
      await submit.fill("Mandar visita");
      await saveForm(page, current);
      let version = (await formDetail(page, current.id)).activeVersion.number + 1;
      const lost = await publishCut(current, version, false);
      const repeat = page.getByRole("button", { name: "Repetir el mismo intento", exact: true }).filter({ visible: true }).first();
      await repeat.waitFor();
      const repeated = await act(page, apiResponse("POST", `${formsApi}/${current.id}/publications`), () => repeat.click(), { status: 202 });
      assert.equal(repeated.request().headers()["idempotency-key"], lost.key, "Repite el mismo intento: la misma clave.");
      await page.getByText(`Publicamos la versión ${version}.`, { exact: true }).first().waitFor({ timeout: 60_000 });
      await page.getByText(`Publicado · versión ${version}`, { exact: true }).filter({ visible: true }).first().waitFor();
      await repeat.waitFor({ state: "hidden" });
      let detail = await formDetail(page, current.id);
      assert.equal(detail.activeVersion.number, version, "Salió una sola versión.");
      // El pedido llega y la respuesta se corta: la pantalla relee, encuentra la publicación y la sigue, sin ofrecer repetir.
      await submit.fill("Enviar la visita");
      await saveForm(page, current);
      version += 1;
      const reached = await publishCut(current, version, true);
      assert.deepEqual(reached.statuses, [202], "El servidor aceptó el pedido antes del corte.");
      await page.getByText(`Publicado · versión ${version}`, { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 60_000 });
      assert.equal(await page.getByRole("button", { name: "Repetir el mismo intento", exact: true }).filter({ visible: true }).count(), 0);
      detail = await formDetail(page, current.id);
      assert.equal(detail.activeVersion.number, version, "La publicación que llegó es la que quedó, sin repetirla.");
      return `Con el pedido cortado antes de llegar, la pantalla releyó y «Repetir el mismo intento» publicó la versión ${version - 1} con la misma clave; con la respuesta cortada, releyó, encontró la versión ${version} y la siguió sin ofrecer repetir.`;
    },
    "FOR-07": async () => {
      const current = created();
      const detail = await openForm(page, base, current);
      const version = detail.activeVersion.number;
      const url = await openOfficialPreview(page, current, version);
      return `«Ver vista oficial» abrió «Vista oficial · versión ${version}» con su URL de Meta (${new URL(url).hostname}) en el marco, simulada, y «Abrir en otra pestaña» a la misma; nada salió hacia Meta.`;
    },
  };
}

/** Corre los casos pedidos en la organización de la preparación E7 del entorno aislado, a 1440. */
export async function runFormulariosRealE2E({ build = false, cases = formulariosE2ECases.map(([id]) => id) } = {}) {
  validateFormulariosCases(cases);
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      const platformPage = await context.newPage();
      page.setDefaultTimeout(30_000); platformPage.setDefaultTimeout(30_000);
      await page.goto(new URL("/alive", baseUrl).href);
      await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
      await assistantLogin(platformPage, env, baseUrl, operatorEmail, "platform");
      const { tenantId } = await sessionOf(page);
      assert.ok(await enableModule(platformPage, baseUrl, tenantId, formsModuleName, "E2E de Formularios (E14).", operatorEmail), "Formularios llega apagado y Plataforma lo prende.");
      await enableModule(platformPage, baseUrl, tenantId, "WhatsApp", "E2E de Formularios (E14): el número de prueba.", operatorEmail);
      const tag = Date.now().toString(36).slice(-6);
      const org = await env.whatsapp.begin(`e14-form-${tag}`, formulariosPhones.e2e);
      assert.equal(typeof (await org("orgNumber", { tenantId })).numberId, "string", "El control conectó el número.");
      const steps = formulariosE2ESteps({ page, browser, env, org, tag });
      for (const id of cases) {
        const result = await steps[id]();
        process.stdout.write(`CHECK OK ${id} ${result}\n`);
      }
    } finally { await context.close(); }
  } finally {
    await browser?.close();
    await env.stop();
  }
}
