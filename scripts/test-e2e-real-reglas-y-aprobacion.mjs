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
import { answerForm, conversationOf, customerChatsApi, customerWrites, deliverForm, flowKey, formsApi, openChat, sendFormFromChat, takeChat }
  from "./recorrido-usuario-formularios.mjs";
import { recordsRoute, unzip } from "./recorrido-usuario-respuestas.mjs";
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
    name: "Visita con aprobación", prefix, audience: "Employees", submitLabel: "Enviar visita",
    questions,
  } }, 201);
  const path = `${formsApi}/${form.id}`;
  // El alta no recibe appOnly. Si la organización ya conectó WhatsApp hay que guardarlo en el borrador.
  const draft = await owner.evaluate(async (detail) => {
    const { draftFromFormDetail, toUpdateDraftRequest } = await import("/src/modules/forms/lib/formDraft.ts");
    return toUpdateDraftRequest({ ...draftFromFormDetail(detail), appOnly: true }, detail.version);
  }, form);
  await cargarWebApi(owner, `${path}/draft`, { method: "PUT", body: draft });
  const { contentHash, appOnly } = await cargarWebApi(owner, `${path}/publication-checks`, { method: "POST" });
  assert.equal(appOnly, true, "La visita se publica solo para la app aunque haya un número conectado.");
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
  return email;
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

// --- Revisión de E21 (P2-5): lo que la verificación no ejercitaba con PostgreSQL, el correo local y el canal simulado. ---

const customerPhone = "+5491134567870";
const urgentRecipient = "e2e-urgentes@example.test";

/** El texto plano de un correo del pickup, decodificado (quoted-printable o base64). */
export function mailText(eml) {
  const start = eml.search(/^Content-Type: text\/plain\b/imu);
  if (start < 0) return "";
  const headersEnd = eml.indexOf("\r\n\r\n", start);
  const headers = eml.slice(start, headersEnd);
  const raw = plainTextBody(eml) ?? "";
  if (/Content-Transfer-Encoding:\s*base64/iu.test(headers)) return Buffer.from(raw.replace(/\s+/gu, ""), "base64").toString("utf8");
  if (!/Content-Transfer-Encoding:\s*quoted-printable/iu.test(headers)) return raw;
  const bytes = [];
  const text = raw.replace(/=\r?\n/gu, "");
  for (let index = 0; index < text.length; index++) {
    const hex = text[index] === "=" ? text.slice(index + 1, index + 3) : "";
    if (/^[0-9A-F]{2}$/iu.test(hex)) { bytes.push(Number.parseInt(hex, 16)); index += 2; }
    else bytes.push(...Buffer.from(text[index], "utf8"));
  }
  return Buffer.from(bytes).toString("utf8");
}

function pdfAttachment(mail) {
  const part = mail.body.split(/\r?\n(?=--)/u).find((item) => /Content-Type:\s*application\/pdf\b/iu.test(item));
  assert.ok(part, "El correo trae el PDF adjunto.");
  return Buffer.from(part.split(/\r?\n\r?\n/u).at(-1), "base64");
}

async function publish(owner, formId) {
  const path = `${formsApi}/${formId}`;
  const { contentHash } = await cargarWebApi(owner, `${path}/publication-checks`, { method: "POST" });
  const reply = await assistantApi(owner, { route: `${path}/publications`, method: "POST", key: randomUUID(), body: { contentHash } });
  assert.ok([200, 202].includes(reply.status), `Publicar respondió ${reply.status} ${reply.code ?? ""}.`);
  if (reply.status === 202) {
    await waitFor("La publicación en WhatsApp (canal simulado) no terminó.", async () =>
      (await cargarWebApi(owner, `${path}/publications/${reply.body.publicationId}`)).state === "Published");
  }
  return waitFor("El formulario no quedó publicado.", async () => {
    const detail = await cargarWebApi(owner, path);
    return detail.activeVersion && (detail.publication?.state ?? "Published") === "Published" ? detail : null;
  });
}

async function saveRules(owner, formId, rules) {
  const path = `${formsApi}/${formId}/rules`;
  const { revision } = await cargarWebApi(owner, path);
  return cargarWebApi(owner, path, { method: "PUT", body: { revision, rules } });
}

const approvalTask = (page, formId, recordId) => cargarWebApi(page, `${formsApi}/${formId}/approvals`)
  .then((queue) => queue.items.find((item) => item.recordId === recordId));
const searchRecords = (page, formId, filters) => cargarWebApi(page, `${formsApi}/${formId}/records/search`,
  { method: "POST", body: filters ? { filters } : {} });

/** Los avisos del formulario que salieron por el chat del cliente, como los lee la pantalla de Chats. */
async function chatNotices(owner, conversationId) {
  const { messages } = await cargarWebApi(owner, `${customerChatsApi}/${conversationId}`);
  return messages.items.filter((message) => message.direction === "Outbound" && message.formNotice);
}

async function openActivityRetry(owner, formId, recordId) {
  await owner.goto(new URL(`${recordsRoute(formId)}/${recordId}/completa`, baseUrl).href);
  const activity = visible(owner.getByRole("region", { name: "Actividad" }));
  await activity.waitFor();
  const triggers = activity.getByRole("button", { name: /^(?:Acciones|Más acciones)/u });
  await triggers.first().waitFor();
  for (let index = 0; index < await triggers.count(); index++) {
    await triggers.nth(index).click();
    const retry = owner.getByRole("menuitem", { name: "Reintentar", exact: true });
    if (await retry.count()) {
      const retried = (response) => response.request().method() === "POST" && /\/executions\/[^/]+\/retry$/u.test(new URL(response.url()).pathname);
      await act(owner, retried, () => retry.click(), { status: 200 });
      return;
    }
    await owner.keyboard.press("Escape");
  }
  throw new Error("El ⋮ de Actividad no ofreció «Reintentar».");
}

/**
 * Puntos 1 y 10: un cliente responde por WhatsApp (canal simulado). Al recibir, le llega «Recibimos …» y la aprobación va a un
 * rol sin personas: la respuesta queda «Por resolver» y al cliente le llega el aviso de regla frenada una sola vez. Con alguien en
 * el rol, «Reintentar» desde el ⋮ de Actividad abre la tarea y la marca se va.
 */
async function verifyWhatsAppNoticeAndStalledRole(owner, platform, env, tenantId, newPage) {
  await enableModule(platform, baseUrl, tenantId, "WhatsApp", "Verificar los avisos de las reglas", operatorEmail);
  const org = await env.whatsapp.begin(`e21-review-${Date.now().toString(36)}`, customerPhone);
  assert.equal(typeof (await org("orgNumber", { tenantId })).numberId, "string");
  await customerWrites(org, "Hola, quiero dejar una visita");
  const [emptyRole] = Object.values(await createActionRoles(owner, [[`Aprueba sin personas ${randomUUID().slice(0, 6)}`, ["formapprovals.decide"]]]));
  const created = await cargarWebApi(owner, formsApi, { method: "POST", key: randomUUID(), body: {
    name: "Visita por WhatsApp", prefix: "WVA", audience: "Customers", appOnly: false, submitLabel: "Enviar visita",
    questions: [{ type: "ShortText", label: "Observación", required: true, maxLength: 100 }] } }, 201);
  const form = await publish(owner, created.id);
  await saveRules(owner, form.id, [{ event: "Received", conditions: [], actions: [
    { kind: "NotifySubmitter", text: "Recibimos {number}. Te avisamos cuando la aprueben." },
    { kind: "RequestApproval", roleId: emptyRole, submitterMayDecide: false, rejectReasonRequired: true }] }]);

  const conversationId = (await conversationOf(owner, customerPhone)).id;
  await openChat(owner, baseUrl, conversationId);
  await takeChat(owner, conversationId);
  await openChat(owner, baseUrl, conversationId);
  await sendFormFromChat(owner, conversationId, form.name);
  await deliverForm(org, 1);
  await answerForm(org, { [flowKey(form.questions[0].fieldId)]: observation });
  const record = await waitFor("La respuesta por WhatsApp no llegó a la planilla.", async () => (await searchRecords(owner, form.id)).items[0]);
  const notices = await waitFor("No salieron por el chat el aviso de la regla y el de la regla frenada.", async () => {
    await org("orgDeliver");
    const items = await chatNotices(owner, conversationId);
    return items.some((item) => item.formNotice.kind === "Rule") && items.some((item) => item.formNotice.kind === "Stalled") ? items : null;
  });
  const received = notices.find((item) => item.formNotice.kind === "Rule");
  assert.equal(received.text, `Recibimos ${record.displayNumber}. Te avisamos cuando la aprueben.`);
  log("E21-aviso-al-recibir", `El cliente recibió por el chat «${received.text}».`);

  const columns = await cargarWebApi(owner, `${formsApi}/${form.id}/records/columns`);
  assert.equal(columns.unresolvedActionCount, 1);
  assert.deepEqual((await searchRecords(owner, form.id, { unresolvedActions: true })).items.map(({ id }) => id), [record.id]);
  const resolveView = new URL(recordsRoute(form.id), baseUrl);
  resolveView.search = "vista=por-resolver";
  await owner.goto(resolveView.href);
  await visible(owner.getByRole("button", { name: /^Por resolver/u })).waitFor();
  await visible(owner.getByText(record.displayNumber, { exact: true })).waitFor();
  const workflowOf = async () => (await cargarWebApi(owner, `${formsApi}/${form.id}/records/${record.id}/workflow`)).activity
    .find((event) => event.actionKind === "RequestApproval");
  const failed = await workflowOf();
  assert.deepEqual([failed.state, failed.failureCode], ["Failed", "RoleWithoutMembers"]);

  const member = await newPage();
  await acceptInvitation(owner, member, env, emptyRole);
  await waitFor("El nuevo integrante del rol no habilitó el reintento.", async () => {
    const { activity } = await cargarWebApi(owner, `${formsApi}/${form.id}/records/${record.id}/workflow`);
    return activity.some((event) => event.actionKind === "RequestApproval" && event.canRetry);
  });
  await openActivityRetry(owner, form.id, record.id);
  await waitFor("«Reintentar» no abrió la tarea de aprobación.", () => approvalTask(member, form.id, record.id));
  assert.notEqual((await workflowOf()).state, "Failed");
  await waitFor("La respuesta siguió «Por resolver» después de reintentar.", async () =>
    (await cargarWebApi(owner, `${formsApi}/${form.id}/records/columns`)).unresolvedActionCount === 0);
  assert.equal((await searchRecords(owner, form.id, { unresolvedActions: true })).items.length, 0);
  await owner.goto(resolveView.href);
  await visible(owner.getByText(record.displayNumber, { exact: true })).waitFor({ state: "hidden" });
  await org("orgDeliver");
  const stalled = (await chatNotices(owner, conversationId)).filter((item) => item.formNotice.kind === "Stalled");
  assert.equal(stalled.length, 1, "El aviso de regla frenada llega una sola vez.");
  log("E21-rol-sin-personas", `${record.displayNumber} quedó «Por resolver», el cliente recibió un solo aviso de regla frenada y «Reintentar» del ⋮ abrió la tarea.`);
}

/** Punto 4: quien cargó tiene la cuenta en inglés; el correo de la regla y su PDF le llegan en inglés. */
async function verifyEnglishSubmitter(owner, approver, env, approverRole, newPage) {
  const roles = await createActionRoles(owner, [[`Carga en inglés ${randomUUID().slice(0, 6)}`, ["formrecords.create"]]]);
  const submitter = await newPage();
  const email = await acceptInvitation(owner, submitter, env, Object.values(roles)[0]);
  const me = await cargarWebApi(submitter, "/api/me");
  await cargarWebApi(submitter, "/api/me", { method: "PUT", body: { firstName: me.firstName, lastName: me.lastName, culture: "en-US",
    timeZoneId: me.timeZoneId, version: me.version } });
  const form = await makeForm(owner, approverRole, { prefix: "ENG" });
  await saveRules(owner, form.id, [
    { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId: approverRole, submitterMayDecide: false, rejectReasonRequired: true }] },
    { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" },
      { kind: "SendEmail", emailRecipient: { kind: "Submitter" }, text: "Visit approved", attachPdf: true }] }]);
  const before = new Set(await env.files());
  const receipt = await send(submitter, form);
  const record = await decide(approver, form, receipt, "Aprobar");
  const mail = await waitFor("El correo de la regla no le llegó a la cuenta en inglés.", async () =>
    (await env.messages(email, before)).find(({ body }) => /Content-Type:\s*application\/pdf\b/iu.test(body)));
  const text = mailText(mail.body);
  assert.match(text, /This email was sent automatically by /u, "El pie del correo está en inglés.");
  assert.doesNotMatch(text, /automáticamente/u);
  assert.match(mail.body, /lang=(?:3D)?"en"/u, "El HTML del correo declara el inglés.");
  const english = pdfAttachment(mail);
  assert.equal(english.subarray(0, 5).toString(), "%PDF-");
  const spanish = await verifyPdf(owner, approver, record);
  assert.notDeepEqual(english, spanish, "La copia del PDF en inglés no es la de la organización en español.");
  log("E21-cuenta-en-ingles", `${receipt.displayNumber}: el aviso por correo y su PDF llegaron en inglés, distintos de la copia en español.`);
}

/** Punto 9: «Si algún ítem de Productos con ¿Urgente? Sí y ¿Con flete? Sí» avisa con los ítems y pide aprobación solo si un ítem cumple todo. */
async function verifyBlockRule(owner, approver, env, approverRole) {
  const productsId = randomUUID();
  const created = await cargarWebApi(owner, formsApi, { method: "POST", key: randomUUID(), body: {
    name: "Pedido de materiales con aprobación", prefix: "PMA", audience: "Employees", appOnly: true, submitLabel: "Enviar pedido", questions: [
      { type: "Rows", label: "Productos", required: true, clientFieldId: productsId, rows: { minRows: 1, maxRows: 3 } },
      { type: "ShortText", label: "Producto", required: true, maxLength: 60, rowsOf: productsId },
      { type: "YesNo", label: "¿Urgente?", required: true, rowsOf: productsId },
      { type: "YesNo", label: "¿Con flete?", required: true, rowsOf: productsId }] } }, 201);
  const form = await publish(owner, created.id);
  const field = Object.fromEntries(form.questions.map((question) => [question.label, question.fieldId]));
  await saveRules(owner, form.id, [{ event: "Received",
    conditions: [{ fieldId: field["¿Urgente?"], operator: "in", values: ["true"] }, { fieldId: field["¿Con flete?"], operator: "in", values: ["true"] }],
    actions: [{ kind: "SendEmail", emailRecipient: { kind: "Address", address: urgentRecipient }, text: `Pedido urgente {number}:\n{${field.Productos}}` },
      { kind: "RequestApproval", roleId: approverRole, submitterMayDecide: false, rejectReasonRequired: true }] }]);
  const order = (items) => owner.evaluate(async ({ formId, versionId, answers, key }) => {
    const { sendFormEntry } = await import("/src/modules/forms/api/entry.ts");
    return sendFormEntry({ formId, versionId, answers, files: [] }, key);
  }, { formId: form.id, versionId: form.activeVersion.id, key: randomUUID(), answers: [{ fieldId: field.Productos, rows: items.map(([name, urgent, freight]) => [
    { fieldId: field.Producto, value: name }, { fieldId: field["¿Urgente?"], value: urgent }, { fieldId: field["¿Con flete?"], value: freight }]) }] });
  const before = new Set(await env.files());
  const split = await order([["Cemento", true, false], ["Arena", false, true]]);
  const matching = await order([["Cal", true, true], ["Ladrillos", false, false]]);
  await waitFor("La regla del bloque no pidió la aprobación del ítem que cumplía todo.", () => approvalTask(approver, form.id, matching.recordId));
  const mail = await waitFor("El aviso con los ítems no llegó al correo aislado.", async () =>
    (await env.messages(urgentRecipient, before)).find(({ body }) => mailText(body).includes(matching.displayNumber)));
  const lines = mailText(mail.body).split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  assert.ok(lines.includes(`Pedido urgente ${matching.displayNumber}:`), lines.join(" | "));
  const items = lines.filter((line) => /^\d+ · /u.test(line));
  assert.equal(items.length, 2, `Un ítem por línea: ${lines.join(" | ")}`);
  assert.match(items[0], /^1 · .*Cal/u);
  assert.match(items[1], /^2 · .*Ladrillos/u);
  const { activity } = await cargarWebApi(owner, `${formsApi}/${form.id}/records/${split.recordId}/workflow`);
  assert.equal(await approvalTask(approver, form.id, split.recordId), undefined, "Sin un ítem que cumpla todo, no pide aprobación.");
  const ruled = activity.filter((event) => event.actionKind === "RequestApproval" || event.actionKind === "SendEmail");
  assert.deepEqual(ruled.map(({ state }) => state), ["NotApplicable", "NotApplicable"], "Sin un ítem que cumpla todo, las acciones quedan «No aplica».");
  assert.equal((await env.messages(urgentRecipient, before)).filter(({ body }) => mailText(body).includes(split.displayNumber)).length, 0);
  log("E21-regla-del-bloque", `${matching.displayNumber} avisó con sus dos ítems, uno por línea, y pidió aprobación; ${split.displayNumber}, sin un ítem que cumpliera todo, no.`);
}

/** Punto 8: anular con la aprobación abierta cierra la tarea y la saca de la planilla, los conteos y el Excel; aparece con «Anulada». */
async function verifyVoidWithOpenApproval(owner, approver, roleId) {
  const form = await makeForm(owner, roleId, { prefix: "ANU" });
  const kept = await send(owner, form);
  const voided = await send(owner, form);
  await waitFor("No se abrió la tarea a anular.", () => approvalTask(approver, form.id, voided.recordId));
  await waitFor("No se abrió la tarea que queda.", () => approvalTask(approver, form.id, kept.recordId));
  const record = `${formsApi}/${form.id}/records/${voided.recordId}`;
  const { version } = await cargarWebApi(owner, record);
  await cargarWebApi(owner, `${record}/void`, { method: "POST", key: randomUUID(), body: { reason: "Se cargó dos veces", version } });
  assert.equal(await approvalTask(approver, form.id, voided.recordId), undefined, "La tarea anulada sale de «Por aprobar».");
  const workflow = await cargarWebApi(owner, `${record}/workflow`);
  assert.notEqual(workflow.approval?.state, "Open", "La tarea queda cerrada.");
  assert.deepEqual((await searchRecords(owner, form.id)).items.map(({ id }) => id), [kept.recordId]);
  assert.equal((await cargarWebApi(owner, `${formsApi}/${form.id}/records/facets`, { method: "POST", body: {} })).total, 1);
  const listed = (await cargarWebApi(owner, `${formsApi}?pageSize=100`)).items.find(({ id }) => id === form.id);
  assert.equal(listed.recordCount, 1);
  const lifecycle = await cargarWebApi(owner, `${formsApi}/${form.id}/lifecycle`);
  // «Se conservan» al dar de baja cuenta también las anuladas: siguen siendo respuestas (21-parte-corregir-y-anular).
  if (lifecycle.pendingApprovals !== null && lifecycle.pendingApprovals !== undefined)
    assert.equal(lifecycle.pendingApprovals, 1, "«Por aprobar» cuenta solo la que queda.");
  assert.deepEqual((await cargarWebApi(approver, `${formsApi}/${form.id}/approvals`)).items.map(({ recordId }) => recordId), [kept.recordId]);
  const voidedOnly = await searchRecords(owner, form.id, { state: ["Voided"] });
  assert.deepEqual(voidedOnly.items.map(({ id, state }) => [id, state]), [[voided.recordId, "Voided"]]);
  const excel = async (body) => {
    const reply = await assistantApi(owner, { route: `${formsApi}/${form.id}/records/export`, method: "POST", body });
    assert.equal(reply.status, 200, `El Excel respondió ${reply.status}.`);
    return [...unzip(reply.bytes).values()].map((part) => Buffer.from(part).toString("utf8")).join("\n");
  };
  const plain = await excel({});
  assert.ok(plain.includes(kept.displayNumber) && !plain.includes(voided.displayNumber), "El Excel no trae la anulada.");
  assert.ok((await excel({ includeVoided: true })).includes(voided.displayNumber), "Con «Incluir las anuladas», sí.");
  const sheet = new URL(recordsRoute(form.id), baseUrl);
  sheet.search = "vista=todas";
  await owner.goto(sheet.href);
  await visible(owner.getByText(kept.displayNumber, { exact: true })).waitFor();
  assert.equal(await owner.getByText(voided.displayNumber, { exact: true }).count(), 0);
  await button(owner, "Filtros").click();
  await visible(owner.getByRole("tab", { name: "Estado de la respuesta" })).click();
  await visible(owner.getByRole("button", { name: /Todos los estados/u })).click();
  await owner.getByRole("option", { name: "Anulada", exact: true }).click();
  await owner.keyboard.press("Escape");
  await visible(owner.getByText(voided.displayNumber, { exact: true })).waitFor();
  await visible(owner.getByText("Anulada", { exact: true })).waitFor();
  log("E21-anular-abierta", `${voided.displayNumber} cerró su tarea, salió de la planilla, los conteos y el Excel, y aparece con «Anulada».`);
}

/** Dos personas del rol deciden la misma respuesta: una recibe 200 y la otra 409; la pantalla avisa que otra persona ya la resolvió. */
async function verifyConcurrentDecision(owner, approver, env, roleId, newPage) {
  const second = await newPage();
  await acceptInvitation(owner, second, env, roleId);
  const form = await makeForm(owner, roleId, { prefix: "DOS" });
  const receipt = await send(owner, form);
  const task = await waitFor("No se abrió la tarea compartida.", () => approvalTask(second, form.id, receipt.recordId));
  const location = new URL(recordsRoute(form.id), baseUrl);
  location.search = new URLSearchParams({ vista: "por-aprobar", respuesta: task.taskId }).toString();
  await second.goto(location.href);
  const panel = visible(second.getByRole("dialog", { name: new RegExp(receipt.displayNumber, "u") }));
  await button(panel, "Aprobar").click();
  const confirmation = visible(second.getByRole("dialog", { name: `¿Aprobar ${receipt.displayNumber}?`, exact: true }));
  await confirmation.waitFor();
  const record = `${formsApi}/${form.id}/records/${receipt.recordId}`;
  const { version } = await cargarWebApi(approver, `${formsApi}/${form.id}/approvals/${task.taskId}`);
  const first = await cargarWebApi(approver, `${record}/decision`, { method: "POST", key: randomUUID(), body: { decision: "Approve", version } });
  assert.equal(first.state, "Approved");
  const late = await act(second, apiResponse("POST", `${record}/decision`), () => button(confirmation, "Aprobar").click(), { status: 409 });
  assert.equal((await late.json()).code, "Forms.Approval.AlreadyDecided");
  await visible(second.getByText("Otra persona ya resolvió esta respuesta.", { exact: true }).first()).waitFor();
  log("E21-decision-concurrente", `${receipt.displayNumber}: la primera decisión respondió 200 y la segunda 409 (Forms.Approval.AlreadyDecided) con «Otra persona ya resolvió esta respuesta.».`);
}

/** Los escenarios que sumó la revisión de E21, en el orden en que se apoyan (cada uno con sus formularios). */
async function runReviewScenarios({ owner, platform, approver, env, tenantId, roleId, newPage }) {
  await verifyVoidWithOpenApproval(owner, approver, roleId);
  await verifyConcurrentDecision(owner, approver, env, roleId, newPage);
  await verifyBlockRule(owner, approver, env, roleId);
  await verifyEnglishSubmitter(owner, approver, env, roleId, newPage);
  await verifyWhatsAppNoticeAndStalledRole(owner, platform, env, tenantId, newPage);
}

/** Usa Chromium y la API sobre PostgreSQL y correo de prueba aislados. */
export async function runReglasYAprobacionRealE2E({ build = false, onlyReview = false } = {}) {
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
    const newPage = async () => { const page = await browser.newPage(options); page.setDefaultTimeout(30_000); return page; };
    if (onlyReview) {
      await runReviewScenarios({ owner, platform, approver, env, tenantId, roleId: roles[role], newPage });
      return;
    }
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
    await runReviewScenarios({ owner, platform, approver, env, tenantId, roleId: roles[role], newPage });
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runReglasYAprobacionRealE2E({ build: process.argv.includes("--build"), onlyReview: process.argv.includes("--revision") });
}
