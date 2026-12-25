import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { createAssistantControl } from "./assistant-real-control.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { askAssistant, startConversation } from "./recorrido-usuario-acciones.mjs";
import { readWhen } from "./recorrido-usuario-casos-asistente.mjs";
import { act, apiResponse, enableModule, formsModuleName, openCatalogs, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import { chatsApiOf, createForm, draftForm, openDesignView, publishForm, saveForm, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { recorridoCatalogUpload } from "./recorrido-usuario-e25-planilla.mjs";

const forms = "/api/organization/forms";
const documents = `${forms}/documents`;
const catalog = `${forms}/catalogs`;
const documentPage = "/org/formularios/documentos";
const attentionPath = "/api/organization/whatsapp/attention";
const formLabel = "Comprobante del recorrido E25";
const question = "Código de operación";
const attachment = "Comprobante original";
const receiptFile = "comprobante-e25.pdf";
const unknownFile = "sin-clasificar-e25.pdf";
const operation = "E25-7341";
const catalogName = "Repuestos del recorrido E25";
const catalogPrompt = "Armá un catálogo de repuestos desde este Excel del recorrido.";
const fixturePhones = Object.freeze({ 1440: [54, 55], 390: [64, 65] });
const visible = (area, role, name) => area.getByRole(role, { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const button = (area, name) => visible(area, "button", name);
const heading = (area, name) => visible(area, "heading", name);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

const definition = (id, recorrido, title, expected) => Object.freeze({ id: `E25-${id}`, recorrido, title, expected });
export const documentosDefinitions = Object.freeze([
  definition("01", "un-comprobante-por-whatsapp", "Un comprobante por WhatsApp",
    "Un PDF dispara el Flow r14. La simulación responde sin el archivo y la respuesta conserva el PDF de la bandeja, con sus mismos bytes."),
  definition("02", "un-documento-sin-reconocer", "Un documento sin reconocer",
    "Un PDF que no coincide con un formulario queda como Sin clasificar, se puede descargar, descartar con confirmación y volver a abrir."),
  definition("03", "un-catalogo-desde-un-excel", "Un catálogo desde un Excel",
    "Desde Inicio se adjunta un XLSX real, se revisan dos filas en la propuesta, se aplica el archivo y se aprueba el catálogo."),
  definition("04", "autoria-libre-en-inicio", "Una propuesta de formulario desde Inicio",
    "La caja común da lugar a una propuesta real. Una segunda consulta agrega una fecha y deja la tarjeta anterior como Reemplazada."),
]);

export const documentosManualChecks = Object.freeze([
  "I1 de E10: Meta real en un celular y modelo real autorizado. La simulación no comprueba el comportamiento del proveedor externo.",
  "La creación de un formulario a partir de un documento sin reconocer y las propuestas por audio o WhatsApp se prueban con B9, B10 y B12 en el cierre integral.",
]);

export function readSourceOfFlow(delivery) {
  const flow = delivery?.lastFlow;
  if (!flow) return null;
  assert.ok(Number.isInteger(flow.index) && flow.index >= 0, "El simulador debe identificar el Flow enviado al mismo chat.");
  assert.equal(flow.data?.sys_doc_picker, false, "El selector de archivos debe ocultarse.");
  assert.equal(flow.data?.sys_doc_retained, true, "El Flow debe indicar que ya adjuntó el original.");
  assert.equal(flow.data?.sys_doc_name, `${receiptFile} · lo mandaste por WhatsApp`);
  return flow;
}

async function askHomeWithoutShortcut(page, text) {
  const response = await askAssistant(page, text, "Te preparé la propuesta. Revisala antes de guardarla.");
  assert.match(response.headers()["content-type"], /^text\/event-stream\b/u);
  const request = response.request().postDataJSON();
  assert.equal(request.text, text);
  assert.equal(request.authoringKind ?? null, null, "La caja común no manda un tipo de autoría.");
  assert.deepEqual(request.attachmentIds ?? [], []);
  return new URL(response.url()).pathname.replace(/\/messages$/u, "");
}

async function checkFreeHomeAuthoring(page, base, width, signal) {
  await page.goto(new URL(width === 390 ? "/org/asistente" : "/org", base).href);
  const notice = button(page, "Entendido");
  const composer = visible(page, "textbox", "Tu consulta");
  await notice.or(composer).first().waitFor();
  if (await notice.isVisible()) await notice.click();
  await startConversation(page);

  const draftName = "Control de estanterías";
  const originalQuestion = "Estado de la estantería";
  const addedQuestion = "Fecha del control";
  const conversation = await askHomeWithoutShortcut(page, "Armame un formulario de control de estanterías.");
  const draft = page.getByText(draftName, { exact: true }).filter({ visible: true });
  await draft.first().waitFor();
  // Una obligatoria lleva su asterisco para la tarjeta angosta: se busca la fila y no el texto justo.
  await page.getByRole("row", { name: new RegExp(originalQuestion, "u") }).filter({ visible: true }).first().waitFor();
  await button(page, "Crear borrador").waitFor();

  const proposals = async () => (await cargarWebApi(page, conversation)).messages.items
    .map(({ proposal }) => proposal).filter((proposal) => proposal?.kind === "form");
  const [initial] = await waitFor(async () => {
    const current = await proposals();
    return current.length === 1 && current[0].state === "new" ? current : null;
  }, signal, "La primera propuesta no quedó en el historial.");
  assert.equal(initial.content.name, draftName);
  assert.deepEqual(initial.content.questions.map(({ label }) => label), [originalQuestion]);

  const sameConversation = await askHomeWithoutShortcut(page, "Agregá una pregunta obligatoria de fecha al formulario.");
  assert.equal(sameConversation, conversation);
  await page.getByText("Reemplazada", { exact: true }).filter({ visible: true }).first().waitFor();
  await page.getByRole("row", { name: new RegExp(addedQuestion, "u") }).filter({ visible: true }).first().waitFor();
  assert.equal(await draft.count(), 2, "Ambas propuestas siguen visibles en el hilo.");
  assert.equal(await page.getByRole("button", { name: "Crear borrador", exact: true }).filter({ visible: true }).count(), 1);

  const final = await proposals();
  assert.equal(final.length, 2);
  assert.equal(final.find(({ id }) => id === initial.id)?.state, "replaced");
  const revised = final.find(({ id }) => id !== initial.id);
  assert.equal(revised.state, "new");
  assert.equal(revised.content.name, draftName);
  assert.deepEqual(revised.content.questions.map(({ label }) => label), [originalQuestion, addedQuestion]);
  const date = revised.content.questions[1];
  assert.equal(date.type, "Date");
  assert.equal(date.required, true);
  assert.deepEqual(revised.changedQuestionIds, [date.fieldId]);
  return "Los dos mensajes se enviaron por la caja común. La pregunta de fecha quedó marcada en la propuesta nueva y la anterior sigue en el historial como Reemplazada.";
}

async function waitFor(action, signal, message) {
  const end = Date.now() + 45_000;
  do {
    signal?.throwIfAborted();
    const value = await action();
    if (value) return value;
    await wait(350, undefined, { signal });
  } while (Date.now() < end);
  assert.fail(message);
}

async function inbound(cursor, kind, data) {
  const result = await cursor(kind, data);
  assert.equal(result.status, 200, "El callback firmado llegó al webhook del entorno aislado.");
  await cursor("orgProcess");
}

async function inspectDocument(page, name) {
  const detail = await act(page, (response) => {
    const route = new URL(response.url()).pathname;
    return response.request().method() === "GET" && route.startsWith(documents + "/")
      && /^[0-9a-f-]{36}$/iu.test(route.slice(documents.length + 1));
  }, () => documentButton(page, name).click(), { status: 200 });
  return detail.json();
}

function documentButton(page, name) {
  return page.getByRole("button").filter({ has: page.getByText(name, { exact: true }), visible: true }).first();
}

async function setupReceiptForm(page, base, width) {
  await draftForm(page, base, {
    name: `${formLabel} ${width}`, prefix: width === 390 ? "PDFM" : "PDFD", audience: "Customers", submitLabel: "Enviar comprobante",
    questions: [{ label: question, type: "ShortText", required: true }, { label: attachment, type: "Document", min: "1" }],
  });
  let form = await createForm(page);
  await openDesignView(page, "Lectura");
  const section = page.getByRole("region", { name: "Lectura de documentos", exact: true });
  await visible(section, "switch", "Lectura de documentos").click();
  await visible(section, "textbox", /^Cómo reconocerlo/u).fill("Un comprobante bancario de una transferencia con su código.");
  await pick(page, section, "Pregunta Elegí una pregunta", question);
  await button(section, "Sumar dato").click();
  await pick(page, section, "Dato", "Número de operación");
  await pick(page, section, "Pregunta que recibe el original", attachment);
  await saveForm(page, form);
  form = await cargarWebApi(page, `${forms}/${form.id}`);
  const reading = form.draft?.reading ?? form.reading;
  assert.ok(reading?.attachmentFieldId, "La pregunta del original quedó guardada antes de publicar.");
  assert.equal(reading.fields.length, 1);
  await publishForm(page, form, 1);
  return { id: form.id, field: reading.fields[0].fieldId };
}

function documentContent(path, identity) {
  return apiResponse("GET", `${path}/${identity}/content`);
}

export async function runDocumentosJourney(ctx) {
  const { page, platformPage, base, env, login, owner, operator, width, record, signal } = ctx;
  assert.ok(width in fixturePhones);
  const control = createAssistantControl(env.command);
  assert.equal((await control("channelReady")).simulated, true, "E25 requiere un canal WhatsApp de Testing.");
  const phone = width === 390;
  const size = platformPage.viewportSize();
  const go = (path) => page.goto(new URL(path, base).href);
  const diagnostics = (error) => `Ruta ${new URL(page.url()).pathname}; ${error.name}.`;
  const scenario = `walkthrough-e25-${width}`;
  let signedIn = false;
  let tenantId;
  async function customer(index) {
    assert.ok(tenantId, "Primero prepará la organización del escenario.");
    const number = `+54911345678${fixturePhones[width][index]}`;
    const cursor = await env.whatsapp.begin(`${scenario}-${index}`, number);
    const known = index === 0 ? {} : { reuseScenario: `${scenario}-0` };
    const { numberId } = await cursor("orgNumber", { tenantId, ...known });
    assert.equal(typeof numberId, "string");
    return { cursor, number, numberId };
  }

  const steps = [
    async () => {
      await login(owner, "business", page);
      signedIn = true;
      ({ tenantId } = await sessionOf(page));
      if (phone) await platformPage.setViewportSize({ width: 1440, height: size.height });
      for (const module of [formsModuleName, "WhatsApp"]) {
        await enableModule(platformPage, base, tenantId, module, "Recorrido aislado de documentos E25", operator);
      }
      await control("prepare", { email: owner, access: "business", tenantId });
      const { cursor, number, numberId } = await customer(0);
      const form = await setupReceiptForm(page, base, width);
      const attention = await cargarWebApi(page, attentionPath);
      const saved = await cargarWebApi(page, attentionPath, { method: "PUT", body: { ...attention,
        customers: { ...attention.customers, mode: "Assistant", returnRule: "Never", idleMinutes: null },
      } });
      assert.equal(saved.customers.mode, "Assistant");

      await go(documentPage);
      await heading(page, "Documentos recibidos").waitFor();
      // La primera entrada es el comprobante. Así el chat se abre con la atención configurada y sin otra respuesta en cola.
      await inbound(cursor, "orgInboundReceipt");
      const query = new URLSearchParams({ page: "1", pageSize: "10", search: number.slice(1) });
      await readWhen(page, `${chatsApiOf()}?${query}`, ({ conversations }) => conversations.items.some((row) =>
        row.channel.id === numberId && row.displayNumber === number && row.attentionMode === "Assistant"),
      { signal, label: "El comprobante no abrió el chat de Clientes en modo Asistente para el número del escenario." });
      await documentButton(page, receiptFile).waitFor({ timeout: 45_000 });
      const flow = await waitFor(async () => readSourceOfFlow(await cursor("orgDeliver")), signal, "El comprobante no generó el Flow r14.");

      const before = await inspectDocument(page, receiptFile);
      assert.equal(before.definitionId, form.id);
      assert.equal(before.document.state, "Proposed");
      const [sourceDownload] = await Promise.all([page.waitForEvent("download"), button(page, "Descargar").click()]);
      assert.equal(sourceDownload.suggestedFilename(), receiptFile);
      const original = await readFile(await sourceDownload.path());
      assert.equal(original.subarray(0, 4).toString(), "%PDF");

      await inbound(cursor, "orgFormReply", { answers: { [form.field]: operation }, flowIndex: flow.index });
      await go(documentPage);
      await page.getByText("Cargado", { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 45_000 });
      const current = await inspectDocument(page, receiptFile);
      assert.equal(current.document.id, before.document.id);
      assert.equal(current.document.state, "Confirmed");
      const linked = current.document.record;
      assert.equal(linked.definitionId, form.id);
      await visible(page, "link", `Abrir ${linked.displayNumber}`).click();
      await page.getByText(operation, { exact: true }).filter({ visible: true }).first().waitFor();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        act(page, (reply) => {
          const route = new URL(reply.url()).pathname;
          return reply.request().method() === "GET" && route.includes(`/records/${linked.id}/files/`) && route.endsWith("/content");
        }, () => button(page, `Descargar ${receiptFile}`).click(), { status: 200 }),
      ]);
      assert.equal(download.suggestedFilename(), receiptFile);
      assert.equal(sha256(await readFile(await download.path())), sha256(original), "Se descargaron los mismos bytes del PDF original.");
      return "El Flow recibió datos sin adjunto. La respuesta conserva el PDF, comprobado descargando los mismos bytes.";
    },
    async () => {
      await go(documentPage);
      const { cursor } = await customer(1);
      await inbound(cursor, "orgInbound", { text: "Hola, te comparto un documento." });
      await inbound(cursor, "orgInboundUnknownDocument");
      await documentButton(page, unknownFile).waitFor({ timeout: 45_000 });
      await page.getByText("Sin clasificar", { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 45_000 });
      const detail = await inspectDocument(page, unknownFile);
      assert.equal(detail.document.state, "Unclassified");
      assert.equal(detail.definitionId ?? null, null);
      const preview = documentContent(documents, detail.document.id);
      const [download] = await Promise.all([page.waitForEvent("download"), button(page, "Descargar").click()]);
      assert.equal(download.suggestedFilename(), unknownFile);
      assert.equal(await download.failure(), null);
      await button(page, "Descartar").click();
      const discard = visible(page, "dialog", `¿Descartar ${unknownFile}?`);
      const source = documents + "/" + detail.document.id;
      await act(page, apiResponse("POST", source + "/discard"),
        () => button(discard, "Descartar").click(), { status: 200 });
      const discarded = await cargarWebApi(page, source);
      assert.equal(discarded.document.state, "Discarded");
      assert.equal(discarded.document.record ?? null, null);
      await button(page, "Volver a abrir").click();
      const reopen = visible(page, "dialog", `¿Volver a abrir ${unknownFile}?`);
      await act(page, apiResponse("POST", `${documents}/${detail.document.id}/reopen`),
        () => button(reopen, "Volver a abrir").click(), { status: 200 });
      await go(documentPage);
      const [content, restored] = await Promise.all([page.waitForResponse(preview), inspectDocument(page, unknownFile)]);
      assert.equal(content.status(), 200);
      assert.equal(restored.document.state, "Unclassified");
      assert.equal(restored.document.id, detail.document.id);
      assert.equal(restored.document.record ?? null, null);
      const proposal = await act(page, apiResponse("POST", source + "/form-proposal"),
        () => visible(page, "link", "Armar formulario con la IA").click(), { status: 200 });
      const formPreview = await proposal.json();
      assert.equal(formPreview.content.name, "Acta sin formato E25");
      assert.equal(formPreview.content.reading.writtenByAi, true);
      await page.getByText("Asunto del acta", { exact: true }).filter({ visible: true }).first().waitFor();
      await button(page, "Crear borrador").waitFor();
      return "El mismo PDF conservado abrió una propuesta de formulario con lectura, lista para crear el borrador por decisión de la persona.";
    },
    async () => {
      await openCatalogs(page, base);
      await visible(page, "link", "Armar con la IA").click();
      const notice = visible(page, "button", "Entendido");
      const composer = visible(page, "textbox", "Tu consulta");
      await notice.or(composer).first().waitFor();
      if (await notice.isVisible()) await notice.click();
      await composer.waitFor();
      await page.getByLabel("Adjuntar un archivo", { exact: true }).and(page.locator('input[type="file"]'))
        .setInputFiles(recorridoCatalogUpload);
      await button(page, `Quitar ${recorridoCatalogUpload.name}`).waitFor();
      const send = Promise.all([
        page.waitForResponse((reply) => reply.request().method() === "POST"
          && /\/assistant\/conversations\/[^/]+\/attachments$/u.test(new URL(reply.url()).pathname)),
        askAssistant(page, catalogPrompt, "Preparé el catálogo a partir de la planilla."),
      ]);
      const rejected = page.waitForResponse((reply) => reply.request().method() === "POST"
        && new URL(reply.url()).pathname.includes("/assistant/") && reply.status() >= 400).then(async (reply) => {
        const path = new URL(reply.url()).pathname;
        const body = await reply.json().catch(() => null);
        const code = typeof body?.code === "string" && /^[A-Za-z0-9.]+$/u.test(body.code) ? body.code : "";
        throw new Error(`La autoría desde Excel recibió HTTP ${reply.status()} en ${path} ${code}.`);
      });
      const [upload] = await Promise.race([send, rejected]);
      assert.equal(upload.status(), 201, "El XLSX llegó al almacenamiento real de la conversación.");
      await page.getByText(catalogName, { exact: true }).filter({ visible: true }).first().waitFor();
      await button(page, "Ver cómo queda").click();
      const sample = visible(page, "dialog", `Cómo queda · ${catalogName}`);
      await sample.getByText("Filtro de aceite", { exact: true }).waitFor();
      await sample.getByText("Correa", { exact: true }).waitFor();
      await button(sample, "Cerrar").click();
      const response = await act(page, apiResponse("POST", `${catalog}/assistant-proposals`),
        () => button(page, "Crear catálogo").click(), { status: 201 });
      const { id } = await response.json();
      assert.match(id, /^[0-9a-f-]{36}$/iu);
      const imports = `${catalog}/${id}/imports`;
      const importDialog = visible(page, "dialog", `Importar opciones a «${catalogName}»`);
      await importDialog.getByText("Planilla del chat del Inicio", { exact: true }).waitFor();
      const preview = await act(page, apiResponse("POST", imports + "/previews"),
        () => button(importDialog, "Revisar").click(), { status: 200 });
      assert.equal((await preview.json()).rowsRead, 2);
      await act(page, apiResponse("POST", imports), () => button(importDialog, "Aplicar").click(), { status: 200 });
      await heading(page, catalogName).waitFor();
      const pending = await cargarWebApi(page, `${catalog}/${id}`);
      assert.equal(pending.isProposal, true);
      assert.equal(pending.isActive, false);
      const approve = button(page, "Aprobar y activar");
      await act(page, apiResponse("POST", `${catalog}/${id}/approval`), () => approve.click(), { status: 200 });
      await approve.waitFor({ state: "hidden" });
      const saved = await cargarWebApi(page, `${catalog}/${id}`);
      assert.equal(saved.name, catalogName);
      assert.equal(saved.isProposal ?? false, false);
      assert.equal(saved.isActive, true);
      assert.equal(saved.usable, true);
      const rows = await cargarWebApi(page, `${catalog}/${id}/items?page=1&pageSize=10`);
      assert.deepEqual(rows.items.map(({ text }) => text).sort(), ["Correa", "Filtro de aceite"]);
      return "La planilla llegó al chat, mostró dos filas reales y el catálogo quedó activo y usable con ambas opciones.";
    },
    () => checkFreeHomeAuthoring(page, base, width, signal),
  ];
  try {
    for (const [index, step] of steps.entries()) {
      await record(documentosDefinitions[index].id, width, () => page, step, diagnostics);
    }
  } finally {
    await platformPage.setViewportSize(size);
    if (signedIn && !ctx.isolatedSession) await signOutOwnerFromHome(ctx).catch(() => {});
  }
}
