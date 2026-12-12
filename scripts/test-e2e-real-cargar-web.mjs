import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import { act, apiResponse } from "./recorrido-usuario-forms.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import {
  cargarWebApi, cargarWebDefinitions, cargarWebPhones, cargarWebSteps, photoLabel, positionLabel, reference,
} from "./recorrido-usuario-cargar-web.mjs";
import { openFormsList, rowMenuItem } from "./recorrido-usuario-ciclo-de-vida.mjs";
import { order, orderReply, products } from "./recorrido-usuario-condiciones-calculos-lineas.mjs";
import {
  chatLog, deliverForm, formDetail, formsApi, offeredIds, openChat, openForm, publishForm,
  questionsByLabel, recordNumber, sendFormFromChat,
} from "./recorrido-usuario-formularios.mjs";
import { exportToExcel, openRecord, openRecords, recordsRoute, rowsByNumber } from "./recorrido-usuario-respuestas.mjs";

const operator = "e2e-a1-operator@example.test";
const organization = "Empresa E2E";
const log = (name, message) => process.stdout.write(`CHECK OK ${name} ${message}\n`);

function comparedValues(detail, fields) {
  const value = (label) => detail.values[fields[label].fieldId];
  return {
    condition: value(order.gate), amount: value(order.amount), remarks: value(order.remarks), total: value(order.total),
    photo: value(photoLabel)?.files?.map(({ kind }) => kind),
    items: value(order.block).rows.map(({ values }) => ({
      product: values[fields[order.product].fieldId].choices[0].label,
      quantity: values[fields[order.quantity].fieldId], subtotal: values[fields[order.subtotal].fieldId],
    })),
  };
}

async function compareWithWhatsApp(page, { form, receipt, org, conversationId }) {
  await openChat(page, baseUrl, conversationId);
  await sendFormFromChat(page, conversationId, form.name);
  const flow = await deliverForm(org, 1);
  const fields = questionsByLabel(await formDetail(page, form.id));
  const included = products.slice(0, 2);
  const offered = offeredIds(flow, fields[order.product].fieldId, included.map(({ name }) => name));
  const answers = orderReply(fields, { offered, quantities: included.map(({ quantity }) => quantity), minimum: 1, maximum: 2, sold: true, amount: "5.25" });
  answers[fields[order.remarks].fieldId] = reference;
  const posted = await org("orgFormReply", { flowIndex: flow.index, answers, files: { [fields[photoLabel].fieldId]: ["photo"] } });
  assert.equal(posted.status, 200);
  await org("orgProcess");
  await org("orgDeliver");
  await openChat(page, baseUrl, conversationId);
  const number = recordNumber(form.prefix, 4);
  await chatLog(page).getByText(`Guardada como ${number}`, { exact: true }).first().waitFor();

  const { search } = await openRecords(page, baseUrl, form);
  assert.equal(search.body.totalCount, 4);
  const waRow = rowsByNumber(search.body)[number];
  const [web, wa] = await Promise.all([receipt.recordId, waRow.id].map((id) => cargarWebApi(page, `${formsApi}/${form.id}/records/${id}`)));
  assert.deepEqual([web.channel, wa.channel], ["web", "whatsapp"]);
  const webFields = questionsByLabel(web);
  const waFields = questionsByLabel(wa);
  const fromWeb = comparedValues(web, webFields);
  const fromWhatsApp = comparedValues(wa, waFields);
  assert.deepEqual(fromWhatsApp, fromWeb);
  assert.deepEqual(fromWeb.items.map(({ product }) => product), included.map(({ name }) => name));
  assert.deepEqual(fromWeb.photo, ["Image"]);
  assert.deepEqual([fromWeb.total.kind, Number(fromWeb.total.amount), fromWeb.total.currency], ["money", 80, "ARS"]);
}

async function readLocationAndExport(page, { locationForm, locationReceipt, withoutNumber }) {
  const { search } = await openRecords(page, baseUrl, locationForm);
  const saved = rowsByNumber(search.body)[locationReceipt.displayNumber];
  assert.equal(saved.id, locationReceipt.recordId);
  assert.equal(saved.channel, "web");
  const field = questionsByLabel(locationForm)[positionLabel].fieldId;
  const point = saved.values[field];
  assert.deepEqual([point.kind, point.latitude, point.longitude], ["location", -34.603723, -58.381593]);
  const { scope } = await openRecord(page, locationReceipt.displayNumber, { full: true });
  const link = scope.getByRole("link", { name: "Ver en el mapa", exact: true }).filter({ visible: true }).first();
  await link.waitFor();
  assert.match(await link.getAttribute("href"), /-34\.603723/u);

  await openRecords(page, baseUrl, locationForm);
  const { sheet } = await exportToExcel(page, locationForm, { count: 2 });
  const [headings, ...rows] = sheet.rows;
  const columns = ["Canal", "Latitud", "Longitud", "Precisión (m)"].map((name) => headings.findIndex((header) => header.endsWith(name)));
  assert.ok(columns.every((index) => index >= 0), `Excel sin las columnas de ubicación: ${headings.join(", ")}`);
  for (const receipt of [locationReceipt, withoutNumber]) {
    const row = rows.find((cells) => cells[0] === receipt.displayNumber);
    assert.ok(row);
    const [channel, latitude, longitude, precision] = columns.map((index) => row[index]);
    assert.equal(channel, "App");
    assert.deepEqual([latitude, longitude, precision].map(Number), [-34.603723, -58.381593, 25]);
  }
}

async function checkDirectOwnIsolation({ member, form, ownerReceipt }) {
  const path = `${formsApi}/${form.id}/own-records/${ownerReceipt.recordId}`;
  const denied = await act(member, apiResponse("GET", path),
    () => member.goto(new URL(`${recordsRoute(form.id)}/${ownerReceipt.recordId}/completa`, baseUrl).href), { status: 404 });
  assert.equal((await denied.json()).code, "Forms.Record.NotFound");
  await member.getByText("No encontramos esta respuesta.", { exact: true }).first().waitFor();
}

async function republishForWhatsAppAndDeactivate(page, { locationForm, locationReceipt, withoutNumber, conversationId, member, org }) {
  assert.equal((await formDetail(page, locationForm.id)).activeVersion.appOnly, true);
  await openForm(page, baseUrl, locationForm);
  const currentVersion = (await formDetail(page, locationForm.id)).activeVersion.number;
  await publishForm(page, locationForm, currentVersion + 1);
  await openChat(page, baseUrl, conversationId);
  await sendFormFromChat(page, conversationId, locationForm.name);
  await org("orgDeliver");
  await openChat(page, baseUrl, conversationId);
  await chatLog(page).getByText("Pedido de ubicación", { exact: true }).first().waitFor();

  await openFormsList(page, baseUrl);
  const menu = await rowMenuItem(page, locationForm.name, "Dar de baja");
  const dialog = page.getByRole("dialog", { name: `Dar de baja «${locationForm.name}»`, exact: true });
  await menu.click();
  const api = `${formsApi}/${locationForm.id}`;
  const deactivated = await act(page, apiResponse("POST", `${api}/deactivation`),
    () => dialog.getByRole("button", { name: "Dar de baja", exact: true }).click(), { status: 200 });
  assert.ok((await deactivated.json()).deactivatedAtUtc);
  const unavailable = await assistantApi(member, { route: `${api}/entry` });
  assert.equal(unavailable.code, "Forms.Entry.Deactivated");
  const kept = await cargarWebApi(member, `${api}/own-records/${locationReceipt.recordId}`);
  assert.equal(kept.displayNumber, locationReceipt.displayNumber);
  assert.equal(withoutNumber.displayNumber, recordNumber(locationForm.prefix, 1));
}

/** Usa navegador, API y datos del entorno aislado. El corte descarta una respuesta ya procesada y Meta se simula. */
export async function runCargarWebRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  let browser;
  let steps;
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
    steps = cargarWebSteps({ page, platformPage, width: 1440, env, base: baseUrl, owner: env.businessEmail, operator, organization },
      { customer: cargarWebPhones.e2e, scenario: "e20-e2e-carga", verifyNoNumber: true });
    for (const { id, action } of cargarWebDefinitions) log(id, await steps[action]());
    const state = steps.state();
    await checkDirectOwnIsolation(state);
    log("E20-direccion", "La dirección de una respuesta ajena dio 404 con la sesión que solo carga.");
    await compareWithWhatsApp(page, state);
    log("E20-paridad", "App y WhatsApp conservaron la misma condición, ítems, cálculo y foto.");
    await readLocationAndExport(page, state);
    log("E20-excel", "La planilla, el detalle y el Excel muestran el punto de App con sus coordenadas y precisión.");
    await republishForWhatsAppAndDeactivate(page, state);
    log("E20-conexion-y-baja", "Sin número guardó en App. Con número se volvió a publicar y se pidió la ubicación. La baja impide otra carga y conserva la respuesta previa.");
  } finally {
    try { await steps?.close(); }
    finally {
      try { await browser?.close(); }
      finally { await env.stop(); }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runCargarWebRealE2E({ build: process.argv.includes("--build") });
}
