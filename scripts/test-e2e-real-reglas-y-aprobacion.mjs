import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { assistantApi, assistantLogin } from "./assistant-real-ui.mjs";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { act, apiResponse, enableModule, ensureDisplayName, formsModuleName, sessionOf } from "./recorrido-usuario-forms.mjs";
import { formsApi } from "./recorrido-usuario-formularios.mjs";
import { recordsRoute } from "./recorrido-usuario-respuestas.mjs";
import { plainTextBody } from "./test-e2e-real-mail.mjs";

const operatorEmail = "e2e-a1-operator@example.test";
const observation = "Terminé la visita de prueba";

const log = (name, result) => process.stdout.write(`CHECK OK ${name} ${result}\n`);
const visible = (locator) => locator.filter({ visible: true }).first();
const button = (scope, name) => visible(scope.getByRole("button", { name, exact: true }));

async function waitFor(description, read) {
  for (const deadline = Date.now() + 60_000; Date.now() < deadline;) {
    const value = await read();
    if (value) return value;
    await delay(250);
  }
  throw new Error(description);
}

export async function makeForm(owner, roleId) {
  const form = await cargarWebApi(owner, formsApi, { method: "POST", key: randomUUID(), body: {
    name: "Visita con aprobación", prefix: "APR", audience: "Employees", appOnly: true, submitLabel: "Enviar visita",
    questions: [{ type: "ShortText", label: "Observación", required: true, maxLength: 100 }],
  } }, 201);
  const path = `${formsApi}/${form.id}`;
  const { contentHash } = await cargarWebApi(owner, `${path}/publication-checks`, { method: "POST" });
  const published = await cargarWebApi(owner, `${path}/publications`, { method: "POST", key: randomUUID(), body: { contentHash } });
  assert.equal(published.state, "Published");
  const detail = await cargarWebApi(owner, path);
  const saved = await cargarWebApi(owner, `${path}/rules`, { method: "PUT", body: { revision: 0, rules: [
    { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId }] },
    { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" }] },
  ] } });
  assert.equal(saved.revision, 1);
  const history = await cargarWebApi(owner, `${path}/rules/revisions`);
  assert.deepEqual(history.items.map(({ revision }) => revision), [1]);
  assert.ok(history.items[0].savedBy);
  return detail;
}

export async function acceptInvitation(owner, approver, env, roleId) {
  const email = `e2e-aprobador-${randomUUID()}@example.test`;
  const before = new Set(await env.files());
  await cargarWebApi(owner, "/api/users/invitations", { method: "POST", key: randomUUID(), body: { email, roleIds: [roleId], companies: [] } }, 201);
  const link = await waitFor("No llegó la invitación de quien aprueba al correo aislado.", async () =>
    (await env.messages(email, before)).map(({ body }) => plainTextBody(body)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/u)?.[0]).find(Boolean));
  await approver.goto(link);
  await button(approver, "Aceptar invitación").click();
  await visible(approver.getByRole("heading", { name: /^Te sumaste a /u })).waitFor();
  await button(approver, "Más tarde").click({ timeout: 5_000 }).catch(() => {});
  await approver.waitForURL((url) => url.pathname.startsWith("/org"));
  await ensureDisplayName(approver, "Julia", "Medina");
}

export async function send(owner, form) {
  return owner.evaluate(async ({ formId, versionId, fieldId, value, key }) => {
    const { sendFormEntry } = await import("/src/modules/forms/api/entry.ts");
    return sendFormEntry({ formId, versionId, answers: [{ fieldId, value }], files: [] }, key);
  }, { formId: form.id, versionId: form.activeVersion.id, fieldId: form.questions[0].fieldId, value: observation, key: randomUUID() });
}

export async function decide(approver, form, receipt, decision, openTask) {
  const path = `${formsApi}/${form.id}`;
  const task = await waitFor("La regla no creó la tarea de aprobación.", async () => {
    const queue = await cargarWebApi(approver, `${path}/approvals`);
    return queue.items.find(({ recordId }) => recordId === receipt.recordId);
  });
  assert.equal(task.respondent, null);
  const record = `${path}/records/${receipt.recordId}`;
  assert.equal((await assistantApi(approver, { route: record })).status, 403);
  const location = new URL(recordsRoute(form.id), baseUrl);
  location.search = new URLSearchParams({ vista: "por-aprobar", respuesta: task.taskId }).toString();
  if (openTask) await openTask(location);
  else await approver.goto(location.href);
  await approver.waitForURL((url) => url.origin === location.origin && url.pathname === location.pathname
    && url.searchParams.get("vista") === "por-aprobar" && url.searchParams.get("respuesta") === task.taskId);
  const panel = visible(approver.getByRole("dialog", { name: new RegExp(receipt.displayNumber, "u") }));
  await panel.waitFor();
  assert.equal(await panel.getByText(observation, { exact: true }).count(), 0);
  await button(panel, decision).click();
  const approving = decision === "Aprobar";
  const confirmation = visible(approver.getByRole("dialog", {
    name: approving ? `¿Aprobar ${receipt.displayNumber}?` : `Rechazar ${receipt.displayNumber}`, exact: true,
  }));
  if (!approving) {
    await button(confirmation, decision).click();
    await confirmation.getByText("Escribí el motivo.", { exact: true }).waitFor();
    await confirmation.getByRole("textbox", { name: /Motivo/u }).fill("Revisar la observación");
  }
  const outcome = await act(approver, apiResponse("POST", `${record}/decision`),
    () => button(confirmation, decision).click(), { status: 200 });
  assert.equal((await outcome.json()).state, approving ? "Approved" : "Rejected");
  return record;
}

export function waitForPendingApproval(owner, recordPath) {
  return waitFor("La respuesta corregida no volvió a la cola de aprobación.", async () => {
    const detail = await cargarWebApi(owner, recordPath);
    return detail.state === "PendingApproval" ? detail : null;
  });
}

export async function verifyPdf(owner, approver, path) {
  const response = await waitFor("La aprobación no generó su PDF.", async () => {
    const read = await assistantApi(owner, { route: `${path}/pdf` });
    if (read.status === 404) return null;
    assert.equal(read.status, 200);
    return read;
  });
  assert.equal(response.contentType, "application/pdf");
  assert.equal(Buffer.from(response.bytes).subarray(0, 5).toString(), "%PDF-");
  assert.equal((await assistantApi(approver, { route: `${path}/pdf` })).status, 403);
  assert.deepEqual((await assistantApi(owner, { route: `${path}/pdf` })).bytes, response.bytes);
}

/** Usa Chromium y la API sobre PostgreSQL y correo de prueba aislados. */
export async function runReglasYAprobacionRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const options = { ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } };
    const owner = await browser.newPage(options);
    const platform = await browser.newPage(options);
    const approver = await browser.newPage(options);
    for (const page of [owner, platform, approver]) page.setDefaultTimeout(30_000);
    await owner.goto(new URL("/alive", baseUrl).href);
    await assistantLogin(owner, env, baseUrl, env.businessEmail, "business");
    await assistantLogin(platform, env, baseUrl, operatorEmail, "platform");
    const { tenantId } = await sessionOf(owner);
    await enableModule(platform, baseUrl, tenantId, formsModuleName, "Verificar reglas y aprobación", operatorEmail);
    const role = "Aprueba visitas";
    const roles = await createActionRoles(owner, [[role, ["formapprovals.decide"]]]);
    await acceptInvitation(owner, approver, env, roles[role]);
    const form = await makeForm(owner, roles[role]);
    log("E21-reglas", "La regla se guardó en la versión 1 con su autora en el historial.");

    const approved = await decide(approver, form, await send(owner, form), "Aprobar");
    log("E21-aprobacion", "La aprobadora confirmó la tarea desde el navegador sin ver los datos de la respuesta.");
    await verifyPdf(owner, approver, approved);
    log("E21-pdf", "El PDF generado es privado y conserva sus bytes al volver a descargarlo.");

    const rejected = await decide(approver, form, await send(owner, form), "Rechazar");
    const workflow = await cargarWebApi(owner, `${rejected}/workflow`);
    assert.equal(workflow.approval.reason, "Revisar la observación");
    assert.equal((await assistantApi(owner, { route: `${rejected}/pdf` })).status, 404);
    log("E21-rechazo", "El motivo quedó en Actividad y el rechazo no generó un PDF.");
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runReglasYAprobacionRealE2E({ build: process.argv.includes("--build") });
}
