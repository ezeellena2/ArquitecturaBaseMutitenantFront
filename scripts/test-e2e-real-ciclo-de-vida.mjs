import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import {
  cicloDeVidaPhones, cicloDeVidaSteps, commercialForm, draftToRemove, publishedToRemove, surveyForm,
} from "./recorrido-usuario-ciclo-de-vida.mjs";
import { formsApi, recordNumber } from "./recorrido-usuario-formularios.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";

/**
 * E2E real del ciclo de vida de un formulario (E17, verificación: «con el canal de prueba de la E14: dar de baja con un envío
 * abierto y responderlo; reactivar, con versión nueva y la numeración siguiente; borrar un borrador y un publicado sin
 * respuestas; copiar uno con catálogo y filtro, y publicar la copia»). Corre a 1440 los cinco pasos del recorrido
 * (recorrido-usuario-ciclo-de-vida.mjs) con el front, la sesión, la base, el correo aislado y el canal de prueba de WhatsApp
 * reales y sin Meta, en la organización de la preparación E7: Plataforma prende Formularios y WhatsApp, el control conecta un
 * número y el cliente recibe y responde por `orgDeliver` y `orgFormReply`. CIC-06 lee la API con lo que dejaron. La prueba con
 * Meta (los Flows deprecados al vencer, el Flow nuevo al reactivar) va en la I1 de la etapa 10.
 */
export const cicloDeVidaE2ECases = [
  ["CIC-01", "Dar de baja «Relevamiento de obra» con un envío abierto: el diálogo dice qué deja de pasar y qué se conserva"],
  ["CIC-02", "Responder el envío abierto después de la baja: se guarda con su número y el chat ya no lo ofrece"],
  ["CIC-03", "Reactivar con la versión 2 y la numeración siguiente, y responderlo otra vez"],
  ["CIC-04", "Borrar un borrador y un publicado sin respuestas; con respuestas, «Borrar» queda apagado"],
  ["CIC-05", "Copiar «Visita comercial», con un catálogo y un filtro fijo, y publicar la copia"],
  ["CIC-06", "La API después: los borrados responden 404, su prefijo queda reservado y el reactivado sigue activo con su numeración"],
];

/** Lo que cada caso necesita que haya corrido antes, en la misma corrida. */
export const cicloDeVidaDependencies = Object.freeze({
  // CIC-03 espera la respuesta siguiente a la de CIC-02, y CIC-04 busca el formulario con respuestas entre los activos.
  "CIC-02": ["CIC-01"], "CIC-03": ["CIC-02"], "CIC-04": ["CIC-03"], "CIC-06": ["CIC-03", "CIC-04", "CIC-05"],
});

export function validateCicloDeVidaCases(cases) {
  assert.ok(Array.isArray(cases) && cases.length > 0 && cases.every((id) => cicloDeVidaE2ECases.some(([known]) => known === id))
    && new Set(cases).size === cases.length, "Casos del ciclo de vida inválidos.");
  for (const [index, id] of cases.entries())
    for (const needed of cicloDeVidaDependencies[id] ?? [])
      assert.ok(cases.slice(0, index).includes(needed), `${id} sigue a ${needed}, en la misma corrida.`);
}

/** El operador de Plataforma que prende los módulos (el del asistente real a 1440). */
const operatorEmail = "e2e-a1-operator@example.test";
/** La organización de la preparación E7 (E7Preparation.cs): el menú de la Dueña dice su nombre cuando la pestaña recuperó la sesión. */
export const cicloDeVidaE2EOrganization = "Empresa E2E";

/** Lo que dice la lista de los activos de un formulario reactivado, con dos respuestas: la versión 2 y la última, la segunda. */
export function reactivatedRow(row) {
  return { version: row?.activeVersionNumber ?? null, status: row?.status ?? null, deactivated: row?.deactivatedAtUtc ?? null,
    last: row?.lastRecord?.displayNumber ?? null, records: row?.hasRecords ?? null };
}
export const expectedReactivatedRow = Object.freeze({ version: 2, status: "Published", deactivated: null, last: recordNumber(surveyForm.prefix, 2), records: true });

/** Los pasos del recorrido con el escenario y el teléfono del E2E, y CIC-06 con la API de lo que dejaron. */
export function cicloDeVidaE2ESteps({ page, platformPage, env, tag }) {
  // La Dueña ya entró (sin `login`, los pasos no vuelven a pedir el ingreso).
  const steps = cicloDeVidaSteps({ page, platformPage, width: 1440, env, base: baseUrl, owner: env.businessEmail, operator: operatorEmail,
    organization: cicloDeVidaE2EOrganization }, { scenario: `e17-e2e-${tag}`, customer: cicloDeVidaPhones.e2e });
  const done = new Set();
  const run = (key) => async () => { const result = await steps[key](); done.add(key); return result; };
  const list = async (query) => {
    const reply = await assistantApi(page, { route: `${formsApi}?${query}` });
    assert.equal(reply.status, 200, `El listado (${query}) respondió ${reply.status}.`);
    return reply.body;
  };
  return {
    "CIC-01": run("01"), "CIC-02": run("02"), "CIC-03": run("03"), "CIC-04": run("04"), "CIC-05": run("05"),
    "CIC-06": async () => {
      assert.ok(["03", "04", "05"].every((key) => done.has(key)), "CIC-06 sigue a CIC-03, CIC-04 y CIC-05, que dejan el reactivado, los borrados y la copia.");
      const state = steps.state();

      // Borrados: la ficha responde 404 con su código y no vuelven en ninguna lista.
      for (const removed of [state.draft, state.published]) {
        const read = await assistantApi(page, { route: `${formsApi}/${removed.id}` });
        assert.deepEqual({ status: read.status, code: read.code }, { status: 404, code: "Forms.Definition.NotFound" }, `«${removed.name}» borrado no se lee.`);
      }
      const active = await list("page=1&pageSize=50");
      const deactivated = await list("page=1&pageSize=50&status=Deactivated");
      const ids = [...active.items, ...deactivated.items].map((row) => row.id);
      assert.ok(!ids.includes(state.draft.id) && !ids.includes(state.published.id), "Un borrado no está ni entre los activos ni entre los dados de baja.");

      // Su prefijo queda reservado: otro formulario con el del borrador borrado choca.
      const again = await assistantApi(page, { route: formsApi, method: "POST", key: randomUUID(),
        body: { ...state.draftBody, name: `${draftToRemove.name} de nuevo` } });
      assert.deepEqual({ status: again.status, code: again.code }, { status: 409, code: "Forms.Definition.PrefixTaken" },
        `El prefijo ${draftToRemove.prefix} sigue reservado después de borrar.`);

      // El reactivado: activo, con la versión 2 y la última respuesta REL-000002; ya no está entre los dados de baja.
      assert.deepEqual(reactivatedRow(active.items.find((row) => row.id === state.survey.id)), expectedReactivatedRow,
        "El reactivado está entre los activos, con la versión 2 y la numeración siguiente.");
      assert.ok(!deactivated.items.some((row) => row.id === state.survey.id), "El reactivado ya no está entre los dados de baja.");
      const counts = await assistantApi(page, { route: `${formsApi}/filter-counts` });
      assert.equal(counts.status, 200, `Los conteos de «Estado» respondieron ${counts.status}.`);
      assert.equal(counts.body.deactivated, deactivated.totalCount, "«Dados de baja» cuenta lo que lista.");

      // La copia y el original: dos formularios, con prefijos distintos, y solo la copia publicada.
      const original = active.items.find((row) => row.id === state.original.id);
      const copy = active.items.find((row) => row.id === state.copy.id);
      assert.deepEqual({ original: original?.prefix, published: original?.activeVersionNumber ?? null }, { original: commercialForm.prefix, published: null },
        "El original sigue en borrador, con su prefijo.");
      assert.ok(copy && copy.prefix !== commercialForm.prefix && copy.activeVersionNumber === 1, "La copia, con su prefijo, tiene publicada la versión 1.");
      return `«${draftToRemove.name}» y «${publishedToRemove.name}» borrados responden 404 y no están en ninguna lista; crear otro con ${draftToRemove.prefix} dio 409 PrefixTaken; «${surveyForm.name}» está activo con la versión 2 y la última respuesta ${expectedReactivatedRow.last}; la copia (${copy.prefix}) tiene la versión 1 y el original sigue en borrador.`;
    },
  };
}

/** Corre los casos pedidos en la organización de la preparación E7 del entorno aislado, a 1440. */
export async function runCicloDeVidaRealE2E({ build = false, cases = cicloDeVidaE2ECases.map(([id]) => id) } = {}) {
  validateCicloDeVidaCases(cases);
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
      const steps = cicloDeVidaE2ESteps({ page, platformPage, env, tag: Date.now().toString(36).slice(-6) });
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
