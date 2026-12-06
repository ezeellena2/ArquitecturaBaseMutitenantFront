import assert from "node:assert/strict";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { formDetail, formsApi, questionsByLabel } from "./recorrido-usuario-formularios.mjs";
import { chosen, partsAnswers, partsForm, respuestasPhones, respuestasSteps, rowsByNumber } from "./recorrido-usuario-respuestas.mjs";

/**
 * E2E real de Respuestas (E15, verificación: «con respuestas del Meta simulado de la E14, un catálogo con campos, «elegir
 * varias» y una opcional vacía, de la lista al tablero»). Corre a 1440 los cinco pasos del recorrido (recorrido-usuario-
 * respuestas.mjs) con el front, la sesión, la base y el canal de prueba de WhatsApp reales y sin Meta: Plataforma prende
 * Formularios y WhatsApp en la organización de la preparación E7, el control conecta un número y un cliente escribe con su
 * nombre en el perfil; el formulario sale y vuelve respondido por `orgDeliver` y `orgFormReply`. RES-06 lee la API de la
 * planilla y del tablero con lo que dejaron. Abrir el .xlsx en Excel de escritorio va a mano.
 */
export const respuestasE2ECases = [
  ["RES-01", "Del Meta simulado de la E14 a la lista, la planilla, la respuesta, el Excel y el tablero, con «elegir varias» y una opcional vacía"],
  ["RES-02", "Un catálogo importado desde Excel llega a la planilla y al Excel sin volver a publicar"],
  ["RES-03", "Un campo del catálogo sellado en la respuesta: su columna, «—» en las de antes, el orden y el Excel"],
  ["RES-04", "Un cliente con su nombre en «Cargó» y «Abrir conversación» sin mandarle nada"],
  ["RES-05", "Un enlace abierto en otra pestaña, sin los filtros privados y con el mismo orden"],
  ["RES-06", "La API de la planilla y del tablero: sumas, conteos de «elegir varias», el dato sellado y lo vacío al final en los dos sentidos"],
];

/** Lo que cada caso necesita que haya corrido antes, en la misma corrida. */
export const respuestasDependencies = Object.freeze({
  "RES-02": ["RES-01"], "RES-03": ["RES-02"], "RES-04": ["RES-03"], "RES-05": ["RES-03"], "RES-06": ["RES-03"],
});

export function validateRespuestasCases(cases) {
  assert.ok(Array.isArray(cases) && cases.length > 0 && cases.every((id) => respuestasE2ECases.some(([known]) => known === id))
    && new Set(cases).size === cases.length, "Casos de Respuestas inválidos.");
  for (const [index, id] of cases.entries())
    for (const needed of respuestasDependencies[id] ?? [])
      assert.ok(cases.slice(0, index).includes(needed), `${id} sigue a ${needed}, en la misma corrida.`);
}

/** El operador de Plataforma que prende los módulos (el del asistente real a 1440). */
const operatorEmail = "e2e-a1-operator@example.test";
/** La organización de la preparación E7 (E7Preparation.cs): el menú de la Dueña dice su nombre cuando la pestaña recuperó la sesión. */
export const respuestasE2EOrganization = "Empresa E2E";

/** Cuántas veces se eligió cada opción, como lo cuentan el tablero y los filtros. */
const counts = (options) => Object.fromEntries(options.map((option) => [option.label, option.count]));
export function expectedCounts(answers, pickOf) {
  const total = {};
  for (const answer of answers) for (const label of [pickOf(answer)].flat()) total[label] = (total[label] ?? 0) + 1;
  return total;
}

/** Los pasos del recorrido con el número y el cliente del E2E, y RES-06 con la API de lo que dejaron. */
export function respuestasE2ESteps({ page, platformPage, env, tag }) {
  // La Dueña ya entró (sin `login`, los pasos no vuelven a pedir el ingreso).
  const steps = respuestasSteps({ page, platformPage, width: 1440, env, base: baseUrl, operator: operatorEmail, organization: respuestasE2EOrganization },
    { scenario: `e15-e2e-${tag}`, customer: respuestasPhones.e2e });
  let done = 0;
  const run = (key) => async () => { const result = await steps[key](); done = Math.max(done, Number(key)); return result; };
  return {
    "RES-01": run("01"), "RES-02": run("02"), "RES-03": run("03"), "RES-04": run("04"), "RES-05": run("05"),
    "RES-06": async () => {
      assert.ok(done >= 3, "RES-06 sigue a RES-03, que deja las cuatro respuestas.");
      const list = await assistantApi(page, { route: `${formsApi}?pageSize=100` });
      assert.equal(list.status, 200, `El listado respondió ${list.status}.`);
      const form = list.body.items.find((item) => item.name === partsForm.name);
      assert.equal(form?.recordCount, partsAnswers.length, "La lista cuenta las cuatro.");
      const questions = questionsByLabel(await formDetail(page, form.id));
      const records = `${formsApi}/${form.id}/records`;
      const post = async (route, body) => {
        const reply = await assistantApi(page, { route: `${records}/${route}`, method: "POST", body });
        assert.equal(reply.status, 200, `${route} respondió ${reply.status}.`);
        return reply.body;
      };
      const columns = await assistantApi(page, { route: `${records}/columns` });
      const labels = columns.body.columns.map((column) => column.label);
      assert.equal(labels.indexOf("Proveedor · CUIT"), labels.indexOf("Proveedor") + 1, "El dato sellado va al lado de su pregunta.");
      const cuit = columns.body.columns.find((column) => column.catalogField?.key === "cuit").catalogField;

      const board = await post("dashboard", {});
      assert.equal(board.total, partsAnswers.length);
      const choiceOf = (label) => board.choices.find((choice) => choice.fieldId === questions[label].fieldId);
      assert.deepEqual(counts(choiceOf("Fallas").options), expectedCounts(partsAnswers, (answer) => answer.faults), "«Elegir varias» cuenta cada opción elegida.");
      assert.deepEqual(counts(choiceOf("Proveedor").options), expectedCounts(partsAnswers, (answer) => answer.provider));
      const quantity = board.numbers.find((number) => number.fieldId === questions.Cantidad.fieldId);
      assert.equal(Number(quantity.sum), partsAnswers.reduce((sum, answer) => sum + Number(answer.quantity), 0), "La cantidad suma sin redondear.");
      assert.equal(Number(quantity.max), 4);

      const facets = await post("facets", { dimensions: [`field:${questions.Fallas.fieldId}`] });
      const faults = facets.dimensions.find((dimension) => dimension.key === `field:${questions.Fallas.fieldId}`);
      assert.deepEqual(counts(faults.options), expectedCounts(partsAnswers, (answer) => answer.faults));
      assert.equal(faults.answered, partsAnswers.length);

      const search = await post("search", { sort: "-submittedAtUtc" });
      const rows = rowsByNumber(search);
      assert.equal(rows["REP-000001"].values[questions.Observaciones.fieldId] ?? null, null, "La opcional vacía no tiene valor.");
      assert.deepEqual([...chosen(rows["REP-000001"], questions.Fallas.fieldId)].sort(), [...partsAnswers[0].faults].sort());
      for (const sort of ["catalogField", "-catalogField"]) {
        const sorted = await post("search", { sort, sortFieldId: questions.Proveedor.fieldId, sortCatalogFieldId: cuit.id });
        const order = sorted.items.map((row) => row.displayNumber);
        assert.equal(order[0], "REP-000004", `Por el CUIT (${sort}), la única con el dato va primera y lo vacío al final.`);
        assert.equal(order.length, partsAnswers.length);
      }
      return `La lista contó ${partsAnswers.length}; el tablero sumó la cantidad y contó «Fallas» y «Proveedor» como las respuestas, igual que los filtros; la opcional vacía volvió sin valor y, por el CUIT sellado, REP-000004 fue primera en los dos sentidos.`;
    },
  };
}

/** Corre los casos pedidos en la organización de la preparación E7 del entorno aislado, a 1440. */
export async function runRespuestasRealE2E({ build = false, cases = respuestasE2ECases.map(([id]) => id) } = {}) {
  validateRespuestasCases(cases);
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    try {
      const page = await context.newPage();
      const platformPage = await context.newPage();
      page.setDefaultTimeout(30_000); platformPage.setDefaultTimeout(30_000);
      await page.goto(new URL("/alive", baseUrl).href);
      await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
      await assistantLogin(platformPage, env, baseUrl, operatorEmail, "platform");
      const steps = respuestasE2ESteps({ page, platformPage, env, tag: Date.now().toString(36).slice(-6) });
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
