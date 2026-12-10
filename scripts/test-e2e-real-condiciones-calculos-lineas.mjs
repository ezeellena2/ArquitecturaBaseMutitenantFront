import assert from "node:assert/strict";
import { chromium } from "playwright";
import { assistantLogin } from "./assistant-real-ui.mjs";
import { act, apiResponse } from "./recorrido-usuario-forms.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import {
  condicionesCalculosLineasDefinitions, condicionesCalculosLineasSteps, e19Phones, order, products, seedOrder,
} from "./recorrido-usuario-condiciones-calculos-lineas.mjs";
import { formsApi, formDetail, openForm, publishForm, questionsByLabel } from "./recorrido-usuario-formularios.mjs";
import { openFormsList, rowMenuItem } from "./recorrido-usuario-ciclo-de-vida.mjs";
import { exportToExcel, openRecords, rowsByNumber } from "./recorrido-usuario-respuestas.mjs";

const operator = "e2e-a1-operator@example.test";
const organization = "Empresa E2E";

export function checkItemExport(sheet, numbers) {
  const [headings, ...rows] = sheet.rows;
  const item = headings.indexOf("Ítem");
  const total = headings.indexOf("Total (ARS)");
  const amount = headings.indexOf(order.amount);
  assert.ok(item >= 0 && total >= 0 && amount >= 0, "El Excel incluye un ítem y el encabezado monetario.");
  const [three, one] = numbers.map((number) => rows.filter((row) => row[0] === number));
  assert.deepEqual(three.map((row) => Number(row[item])), [1, 2, 3]);
  assert.deepEqual(three.map((row) => Number(row[total])), [110, 110, 110]);
  assert.ok(three.every((row) => row[amount] === "No se mostró"));
  assert.deepEqual(one.map((row) => Number(row[item])), [1]);
  assert.deepEqual(one.map((row) => Number(row[total])), [20]);
}

async function verifyCopy(page, original) {
  const current = questionsByLabel(await formDetail(page, original.id));
  await openFormsList(page, baseUrl);
  await (await rowMenuItem(page, original.name, "Copiar")).click();
  const dialog = page.getByRole("dialog", { name: "Copiar «" + original.name + "»", exact: true });
  const response = await act(page, apiResponse("POST", formsApi + "/" + original.id + "/copies"),
    () => dialog.getByRole("button", { name: "Copiar", exact: true }).click(), { status: 201 });
  assert.ok(response.request().headers()["idempotency-key"]);
  const { id } = await response.json();
  const copy = await formDetail(page, id);
  assert.equal(copy.activeVersion ?? null, null);
  assert.equal(copy.hasRecords, false);
  const questions = questionsByLabel(copy);
  for (const [label, old] of Object.entries(current)) {
    assert.deepEqual(questions[label].visibleIf, old.visibleIf);
    assert.deepEqual(questions[label].calculation, old.calculation);
    assert.deepEqual(questions[label].rows, old.rows);
    assert.deepEqual(questions[label].rowsOf, old.rowsOf);
    assert.equal(questions[label].catalogId, old.catalogId);
  }
}

/** La API, la base y el navegador son reales. Sólo el proveedor es el adaptador de Meta del entorno aislado. */
export async function runCondicionesCalculosLineasRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const platformPage = await context.newPage();
    for (const tab of [page, platformPage]) tab.setDefaultTimeout(30_000);
    await page.goto(new URL("/alive", baseUrl).href);
    await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
    await assistantLogin(platformPage, env, baseUrl, operator, "platform");
    const steps = condicionesCalculosLineasSteps({ page, platformPage, width: 1440, env, base: baseUrl,
      owner: env.businessEmail, operator, organization }, { customer: e19Phones.e2e, scenario: "e19-e2e-logic" });
    for (const { id, action } of condicionesCalculosLineasDefinitions) {
      const result = await steps[action]();
      process.stdout.write("CHECK OK " + id + " " + result + "\n");
    }

    const { form, identity } = steps.state();
    await steps.reply(form, { items: [{ ...products[1], quantity: "1" }], sold: true, amount: "5" });
    await openRecords(page, baseUrl, form);
    const exported = await exportToExcel(page, form, { count: 2 });
    assert.ok(exported.request.rowsPer === undefined || exported.request.rowsPer === "item");
    checkItemExport(exported.sheet, steps.state().numbers);
    await verifyCopy(page, form);
    process.stdout.write("CHECK OK E19-excel-copia Una fila por ítem y copia con las mismas referencias sin historial.\n");

    const finalForm = await seedOrder(page, {
      identity, form: { ...order, name: "Materiales al cierre", prefix: "FIN" }, minimum: 0, maximum: 2, blockLast: true,
    });
    await openForm(page, baseUrl, finalForm);
    await publishForm(page, finalForm, 1);
    const none = await steps.reply(finalForm, { minimum: 0, maximum: 2, items: [] });
    const first = await steps.reply(finalForm, { minimum: 0, maximum: 2, items: [products[0]] });
    const last = await steps.reply(finalForm, { minimum: 0, maximum: 2, items: products.slice(0, 2) });
    const { search } = await openRecords(page, baseUrl, finalForm);
    const records = rowsByNumber(search.body);
    const blockId = questionsByLabel(finalForm)[order.block].fieldId;
    assert.equal(records[none.number].values[blockId] ?? null, null);
    assert.equal(records[first.number].values[blockId].count, 1);
    assert.equal(records[last.number].values[blockId].count, 2);
    process.stdout.write("CHECK OK E19-bloque-final Mínimo cero, salir tras el primero y llegar al último guardan la respuesta completa.\n");
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}
