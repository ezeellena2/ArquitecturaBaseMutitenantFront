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
const fixedRecipient = "e2e-aviso-visita@example.test";
const answerRecipient = "e2e-correo-respuesta@example.test";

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

export async function makeForm(owner, roleId, {
  emailNotices = false, prefix = "APR", submitterMayDecide = false, reasonRequired = true,
} = {}) {
  const questions = [{ type: "ShortText", label: "Observación", required: true, maxLength: 100 }];
  if (emailNotices) questions.push({ type: "Email", label: "Correo de la visita", required: false });
  const form = await cargarWebApi(owner, formsApi, { method: "POST", key: randomUUID(), body: {
    name: "Visita con aprobación", prefix, audience: "Employees", appOnly: true, submitLabel: "Enviar visita",
    questions,
  } }, 201);
  const path = `${formsApi}/${form.id}`;
  const { contentHash } = await cargarWebApi(owner, `${path}/publication-checks`, { method: "POST" });
  const published = await cargarWebApi(owner, `${path}/publications`, { method: "POST", key: randomUUID(), body: { contentHash } });
  assert.equal(published.state, "Published");
  const detail = await cargarWebApi(owner, path);
  const actions = [{ kind: "BuildPdf" }];
  if (emailNotices) actions.push(
    { kind: "SendEmail", emailRecipient: { kind: "Address", address: fixedRecipient }, text: "Visita aprobada", attachPdf: true },
    { kind: "SendEmail", emailRecipient: { kind: "Answer", fieldId: detail.questions[1].fieldId }, text: "Visita aprobada", attachPdf: true },
  );
  const saved = await cargarWebApi(owner, `${path}/rules`, { method: "PUT", body: { revision: 0, rules: [
    { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId, submitterMayDecide, rejectReasonRequired: reasonRequired }] },
    { event: "Approved", conditions: [], actions },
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

export async function send(owner, form, { email } = {}) {
  const answers = [{ fieldId: form.questions[0].fieldId, value: observation }];
  if (email) answers.push({ fieldId: form.questions[1].fieldId, value: email });
  return owner.evaluate(async ({ formId, versionId, answers, key }) => {
    const { sendFormEntry } = await import("/src/modules/forms/api/entry.ts");
    return sendFormEntry({ formId, versionId, answers, files: [] }, key);
  }, { formId: form.id, versionId: form.activeVersion.id, answers, key: randomUUID() });
}

export async function decide(approver, form, receipt, decision, openTask, { reasonRequired = true } = {}) {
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
  if (!approving && reasonRequired) {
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
  return Buffer.from(response.bytes);
}

async function verifyEmail(env, before, address, pdf) {
  const mail = await waitFor(`El correo con comprobante no llegó a ${address}.`, async () =>
    (await env.messages(address, before)).find(({ body }) =>
      /Content-Type:\s*application\/pdf\b/iu.test(body)));
  const attachment = mail.body.split(/\r?\n(?=--)/u).find((part) => /Content-Type:\s*application\/pdf\b/iu.test(part));
  assert.match(attachment, /Content-Transfer-Encoding:\s*base64/iu);
  assert.deepEqual(Buffer.from(attachment.split(/\r?\n\r?\n/u).at(-1), "base64"), pdf);
}

async function waitForEmailDelivery(owner, record) {
  let last = [];
  try {
    await waitFor("El historial no confirmó los dos correos de la aprobación.", async () => {
      const { activity } = await cargarWebApi(owner, `${record}/workflow`);
      last = activity.filter(({ actionKind }) => actionKind === "SendEmail")
        .map(({ state, failureCode, recipients }) => ({ state, failureCode,
          recipients: recipients?.map(({ state: delivery, failureCode: cause }) => ({ delivery, cause })) }));
      assert.ok(last.every(({ state, recipients }) => state !== "Failed" &&
        recipients?.every(({ delivery }) => delivery !== "Failed") !== false));
      return last.length === 2 && last.every(({ recipients }) => recipients?.length === 1 && recipients[0].delivery === "Sent");
    });
  } catch (error) {
    throw new Error(`Resultado del envío de avisos: ${JSON.stringify(last)}`, { cause: error });
  }
}

async function verifyRecoverableApproval(owner, approver, env, roleId) {
  const form = await makeForm(owner, roleId, { prefix: "APE" });
  const receipt = await send(owner, form);
  const record = `${formsApi}/${form.id}/records/${receipt.recordId}`;
  const stalled = await waitFor("La respuesta sin aprobadores no quedó por resolver.", async () => {
    const { activity } = await cargarWebApi(owner, `${record}/workflow`);
    return activity.find((event) => event.actionKind === "RequestApproval" && event.failureCode === "RoleWithoutMembers");
  });
  assert.equal(stalled.state, "Failed");
  await acceptInvitation(owner, approver, env, roleId);
  const retriable = await waitFor("El nuevo integrante del rol no habilitó el reintento.", async () => {
    const { activity } = await cargarWebApi(owner, `${record}/workflow`);
    return activity.find((event) => event.executionId === stalled.executionId && event.canRetry);
  });
  await cargarWebApi(owner, `${record}/executions/${stalled.executionId}/retry`, {
    method: "POST", key: randomUUID(), body: { version: retriable.version },
  });
  await decide(approver, form, receipt, "Aprobar");
  const { activity } = await cargarWebApi(owner, `${record}/workflow`);
  assert.ok(activity.some((event) => event.executionId === stalled.executionId && event.state === "Done"));
}

async function verifyOwnApproval(owner, respondent, env, roleId) {
  await acceptInvitation(owner, respondent, env, roleId);
  const form = await makeForm(owner, roleId, { prefix: "APP", submitterMayDecide: true, reasonRequired: false });
  await decide(respondent, form, await send(respondent, form), "Aprobar");
  const receipt = await send(respondent, form);
  const rejected = await decide(respondent, form, receipt, "Rechazar", undefined, { reasonRequired: false });
  const workflow = await cargarWebApi(owner, `${rejected}/workflow`);
  assert.equal(workflow.approval.reason, null);
  await owner.goto(new URL(`${recordsRoute(form.id)}/${receipt.recordId}/completa`, baseUrl).href);
  await owner.getByRole("region", { name: "Actividad" }).getByText("Sin motivo", { exact: true }).waitFor();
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
    const form = await makeForm(owner, roles[role], { emailNotices: true });
    log("E21-reglas", "La regla se guardó en la versión 1 con su autora en el historial.");

    const before = new Set(await env.files());
    const approved = await decide(approver, form, await send(owner, form, { email: answerRecipient }), "Aprobar");
    log("E21-aprobacion", "La aprobadora confirmó la tarea desde el navegador sin ver los datos de la respuesta.");
    const pdf = await verifyPdf(owner, approver, approved);
    log("E21-pdf", "El PDF generado es privado y conserva sus bytes al volver a descargarlo.");
    await waitForEmailDelivery(owner, approved);
    await verifyEmail(env, before, fixedRecipient, pdf);
    await verifyEmail(env, before, answerRecipient, pdf);
    log("E21-correo", "El destinatario fijo y el de la respuesta recibieron el comprobante en el correo aislado.");

    const rejected = await decide(approver, form, await send(owner, form), "Rechazar");
    const workflow = await cargarWebApi(owner, `${rejected}/workflow`);
    assert.equal(workflow.approval.reason, "Revisar la observación");
    assert.equal((await assistantApi(owner, { route: `${rejected}/pdf` })).status, 404);
    log("E21-rechazo", "El motivo quedó en Actividad y el rechazo no generó un PDF.");

    const emptyRole = "Aprueba tras reintento";
    const ownRole = "Carga y decide su visita";
    const moreRoles = await createActionRoles(owner, [
      [emptyRole, ["formapprovals.decide"]], [ownRole, ["formrecords.create", "formapprovals.decide"]],
    ]);
    await verifyRecoverableApproval(owner, await browser.newPage(options), env, moreRoles[emptyRole]);
    log("E21-reintento", "El rol vacío dejó la acción por resolver y el reintento abrió una única aprobación.");
    await verifyOwnApproval(owner, await browser.newPage(options), env, moreRoles[ownRole]);
    log("E21-decisión-propia", "La persona pudo decidir su respuesta y el rechazo opcional mostró «Sin motivo».");
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runReglasYAprobacionRealE2E({ build: process.argv.includes("--build") });
}
