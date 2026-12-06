import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import {
  datosPersonasPhones, datosPersonasSteps, deliveryForm, sendableForm, zoneData,
} from "./recorrido-usuario-datos-personas.mjs";
import { catalogsApi } from "./recorrido-usuario-forms.mjs";
import { formsApi, internalChatsApi } from "./recorrido-usuario-formularios.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";

/**
 * E2E real de Datos de las personas (E16, verificación: «con el Meta simulado de la E14, definir «Zona», cargarla, armar el
 * filtro, publicar con avisos y mandar a quien tiene el dato y a quien no»). Corre a 1440 los siete pasos del recorrido
 * (recorrido-usuario-datos-personas.mjs) con el front, la sesión, la base, el correo aislado y el canal de prueba de WhatsApp
 * reales y sin Meta, en la organización de la preparación E7: Plataforma prende Formularios y WhatsApp, el control conecta un
 * número para la Dueña y otro para Juan, y el formulario sale por `orgDeliver`. DAT-08 lee la API con lo que dejaron, después
 * de sacar a Juan y revocar a Ana. La prueba con Meta (dos zonas, una persona sin el dato y una de dos organizaciones) va en la
 * I1 de la etapa 10.
 */
export const datosPersonasE2ECases = [
  ["DAT-01", "Definir «Zona» de «Zonas de reparto» por la pantalla: la clave nace del nombre y queda activa"],
  ["DAT-02", "Cargarle «Zona» a Juan (activo, con su WhatsApp) y a Ana (invitada) en la pestaña «Datos» de su ficha, por delta"],
  ["DAT-03", "«Zona» como campo de filtro de «Clientes de reparto», con la zona de cada cliente"],
  ["DAT-04", "El filtro «según quien lo recibe»: el máximo, las personas sin el dato y «Como si lo recibiera» con Juan y con la Dueña"],
  ["DAT-05", "Publicar con el aviso de las personas sin «Zona», que no frena"],
  ["DAT-06", "Por Internos, a la Dueña (sin «Zona») no se le manda y a Juan le llegan solo los clientes de Centro"],
  ["DAT-07", "Sacar a Juan y revocar a Ana borra sus valores, con su auditoría"],
  ["DAT-08", "La API después: nadie ve ninguna opción, a quien no tiene el dato no se le manda y publicar avisa las dos cosas"],
];

/** Lo que cada caso necesita que haya corrido antes, en la misma corrida. */
export const datosPersonasDependencies = Object.freeze({
  "DAT-02": ["DAT-01"], "DAT-03": ["DAT-01"], "DAT-04": ["DAT-02", "DAT-03"], "DAT-05": ["DAT-04"], "DAT-06": ["DAT-05"],
  "DAT-07": ["DAT-02"], "DAT-08": ["DAT-06", "DAT-07"],
});

export function validateDatosPersonasCases(cases) {
  assert.ok(Array.isArray(cases) && cases.length > 0 && cases.every((id) => datosPersonasE2ECases.some(([known]) => known === id))
    && new Set(cases).size === cases.length, "Casos de Datos de las personas inválidos.");
  for (const [index, id] of cases.entries())
    for (const needed of datosPersonasDependencies[id] ?? [])
      assert.ok(cases.slice(0, index).includes(needed), `${id} sigue a ${needed}, en la misma corrida.`);
}

/** El operador de Plataforma que prende los módulos (el del asistente real a 1440). */
const operatorEmail = "e2e-a1-operator@example.test";
/** La organización de la preparación E7 (E7Preparation.cs): el menú de la Dueña dice su nombre cuando la pestaña recuperó la sesión. */
export const datosPersonasE2EOrganization = "Empresa E2E";

/** Lo que espera DAT-08 de los avisos de publicar: nadie ve ninguna opción y las personas sin el dato, sin el máximo. */
export function expectedWarnings(missing, name) {
  assert.ok(Number.isInteger(missing) && missing > 0, "Al menos una persona sin el dato.");
  return [{ code: "NoOptionsForRecipients", max: 0, people: null, dataName: null }, { code: "PeopleWithoutData", max: null, people: missing, dataName: name }];
}

/** Los pasos del recorrido con los números, los teléfonos y los correos del E2E, y DAT-08 con la API de lo que dejaron. */
export function datosPersonasE2ESteps({ page, platformPage, env, tag }) {
  // La Dueña ya entró (sin `login`, los pasos no vuelven a pedir el ingreso).
  const steps = datosPersonasSteps({ page, platformPage, width: 1440, env, base: baseUrl, owner: env.businessEmail, operator: operatorEmail,
    organization: datosPersonasE2EOrganization }, { scenario: `e16-e2e-${tag}`, phones: datosPersonasPhones.e2e, tag });
  const done = new Set();
  const run = (key) => async () => { const result = await steps[key](); done.add(key); return result; };
  const post = async (route, body) => {
    const reply = await assistantApi(page, { route, method: "POST", body });
    assert.equal(reply.status, 200, `${route} respondió ${reply.status}.`);
    return reply.body;
  };
  return {
    close: () => steps.close(),
    "DAT-01": run("01"), "DAT-02": run("02"), "DAT-03": run("03"), "DAT-04": run("04"), "DAT-05": run("05"), "DAT-06": run("06"), "DAT-07": run("07"),
    "DAT-08": async () => {
      assert.ok(done.has("06") && done.has("07"), "DAT-08 sigue a DAT-06 y DAT-07, que dejan el formulario, los chats y a Juan y Ana afuera.");
      const state = steps.state();
      const catalog = await assistantApi(page, { route: `${catalogsApi}/${state.clients.id}` });
      assert.equal(catalog.status, 200, `El catálogo respondió ${catalog.status}.`);
      const field = catalog.body.fields.find((item) => item.name === zoneData.name);
      const filters = [{ fieldId: field.id, mode: "recipient", personDataId: state.zone.id, value: null }];

      // Nadie activo con «formrecords.create» tiene «Zona»: la Dueña nunca la tuvo y Juan ya no es de la organización.
      const maximums = await post(`${catalogsApi}/${state.clients.id}/offer-maximums`, { multiple: false, filters });
      assert.equal(maximums.max, 0, "Con Juan afuera, nadie ve ninguna opción.");
      assert.deepEqual(maximums.peopleWithoutData.map(({ personDataId, count }) => ({ personDataId, count })),
        [{ personDataId: state.zone.id, count: state.missing }], "Las mismas personas sin «Zona» que antes: Juan la tenía.");
      const preview = await post(`${catalogsApi}/${state.clients.id}/offer-previews`,
        { sampleMemberId: state.members.owner, multiple: false, filters, presentation: null });
      assert.deepEqual({ status: preview.status, missing: preview.missingData }, { status: "RecipientDataMissing", missing: zoneData.name });

      const check = await post(`${formsApi}/${state.form.id}/publication-checks`);
      assert.equal(check.canPublish, false, "No hay nada nuevo que publicar.");
      assert.deepEqual(check.warnings.map(({ code, max, people, dataName }) => ({ code, max, people, dataName })), expectedWarnings(state.missing, zoneData.name),
        "Los avisos de publicar, en el orden de la spec.");

      const ownerForm = await sendableForm(page, state.conversations.owner, deliveryForm.name);
      assert.deepEqual(ownerForm.offerProblems.map(({ code, dataName }) => ({ code, dataName })), [{ code: "Forms.Offer.RecipientDataMissing", dataName: zoneData.name }]);
      const sent = await assistantApi(page, { route: `${internalChatsApi}/${state.conversations.owner}/forms`, method: "POST",
        key: randomUUID(), body: { definitionId: ownerForm.definitionId, versionId: ownerForm.versionId, text: null } });
      assert.equal(sent.status, 409, "Mandárselo igual lo rechaza el servidor, no solo la pantalla.");
      assert.ok(sent.code === undefined || sent.code === "Forms.Offer.RecipientDataMissing", `El rechazo dice qué falta (${sent.code}).`);
      return `Con Juan afuera, el máximo dio 0 y ${state.missing} sin «${zoneData.name}»; «Como si lo recibiera» con la Dueña dijo que le falta el dato; publicar avisó «nadie ve ninguna opción» y las personas sin el dato, y mandárselo a la Dueña dio 409.`;
    },
  };
}

/** Corre los casos pedidos en la organización de la preparación E7 del entorno aislado, a 1440. */
export async function runDatosPersonasRealE2E({ build = false, cases = datosPersonasE2ECases.map(([id]) => id) } = {}) {
  validateDatosPersonasCases(cases);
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
      const steps = datosPersonasE2ESteps({ page, platformPage, env, tag: Date.now().toString(36).slice(-6) });
      try {
        for (const id of cases) {
          const result = await steps[id]();
          process.stdout.write(`CHECK OK ${id} ${result}\n`);
        }
      } finally { await steps.close(); }
    } finally { await context.close(); }
  } finally {
    await browser?.close();
    await env.stop();
  }
}
