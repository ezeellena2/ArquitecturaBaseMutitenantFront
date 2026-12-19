import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { assistantApi } from "./assistant-real-ui.mjs";
import { act, apiResponse, enableModule, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import {
  chatLog, conversationOf, createForm, customerChatsApi, customerWrites, deliverForm, draftForm, fieldName, formDetail,
  formsApi, openChat, publishForm, questionsByLabel, recordNumber, savedForm, sendFormFromChat, signOutOwnerFromHome, takeChat,
} from "./recorrido-usuario-formularios.mjs";
import { expectRows, openRecord, openRecords, recordsRoute, rowsByNumber } from "./recorrido-usuario-respuestas.mjs";

const formWalk = "fotos-y-documentos";
const chatWalk = "archivos-en-el-chat";
const expectedLimit = 10;
const organizationSettings = "/api/organization/forms/settings";
const maximumFile = "Tamaño máximo de un archivo";
const photoLabel = "Fotos de la visita";
const documentLabel = "Comprobante";
const optionalLabel = "Fotos adicionales";
const referenceLabel = "Referencia";
const originalPdfName = "comprobante.pdf";
const outgoingPdfName = "informe-de-visita.pdf";

// El visor de una respuesta nombra la fecha según su origen (KAN-664): se toma el texto vigente de la app.
export const responseDateLabel = JSON.parse(readFileSync(new URL("../src/locales/es/common.json", import.meta.url), "utf8")).files.responseDate;

export const e18Phones = Object.freeze({ e2e: "+5491134567823", 1440: "+5491134567824", 390: "+5491134567825" });

const definition = (id, recorrido, action, title, expected, controlled = false) => Object.freeze({ id: `E18-${id}`, recorrido, action, title, expected, controlled });
export const fotosYDocumentosDefinitions = Object.freeze([
  definition("01", formWalk, "configuracion", "Fijar el tamaño de cada archivo", "La Dueña guarda 10 MB en Configuración de Formularios."),
  definition("02", formWalk, "editor", "Elegir la cámara y leer los topes", "La pregunta pide dos fotos, solo de cámara. Su (i) informa 10 MB por foto y hasta diez archivos por respuesta."),
  definition("03", formWalk, "publicarYEnviar", "Publicar y enviar el formulario", "La primera versión usa el límite configurado y el cliente de prueba recibe el formulario.", true),
  definition("04", formWalk, "recibirRespuesta", "Ver la respuesta en el chat", "El cliente responde con dos fotos y un PDF y omite la pregunta opcional. El chat muestra las miniaturas, el documento y el número guardado.", true),
  definition("05", formWalk, "planilla", "Encontrar los archivos en la planilla", "La fila conserva los archivos por pregunta, la cantidad de fotos y documentos y la opcional sin respuesta."),
  definition("06", formWalk, "visor", "Recorrer las fotos en el visor", "El visor carga las dos fotos completas. La tira permite ir a la segunda y las flechas permiten volver en escritorio."),
  definition("07", formWalk, "detalleYDescarga", "Revisar el detalle y descargar el PDF", "El detalle agrupa los archivos por pregunta. El menú Descargar entrega el PDF completo con su nombre."),
  definition("08", chatWalk, "recibirFotoChat", "Abrir la foto que llegó al chat", "Una foto recibida en Clientes se abre desde la miniatura en el visor.", true),
  definition("09", chatWalk, "enviarPdfChat", "Enviar un PDF al cliente", "El clip permite confirmar el PDF y un texto. En el hilo se puede volver a descargar el PDF íntegro.", true),
  definition("10", chatWalk, "listaChat", "Ver el resumen en la lista de chats", "La fila del cliente dice «Vos: Documento»."),
]);

export const fotosYDocumentosManualChecks = [
  "En un teléfono y con Meta real, elegir cámara y adjuntar archivos en un Flow, y abrir fotos, audios y videos. El recorrido automatizado usa medios sintéticos.",
  "En el chat, recorrer «Sin confirmar», «No se pudo mandar» y el clip fuera de las 24 horas. Esos estados requieren una señal de falla de Meta o avanzar el reloj.",
];

export const e18FileForm = Object.freeze({
  name: "Evidencia de visita", prefix: "EVI", submitLabel: "Enviar evidencia", audience: "Customers",
  questions: Object.freeze([
    { label: referenceLabel, type: "ShortText", required: true, maxLength: "80" },
    { label: photoLabel, type: "Photo", min: "2", max: "2" },
    { label: documentLabel, type: "Document", min: "1", max: "1" },
    { label: optionalLabel, type: "Photo", min: "0", max: "1" },
  ]),
});

export function formFileReply(questions, { photos = ["photo", "photoAlt"], documents = ["document"], text = "Visita de prueba" } = {}) {
  for (const label of [referenceLabel, photoLabel, documentLabel, optionalLabel])
    assert.ok(questions?.[label]?.fieldId, `Falta la identidad de «${label}».`);
  return { answers: { [questions[referenceLabel].fieldId]: text }, files: {
    [questions[photoLabel].fieldId]: [...photos], [questions[documentLabel].fieldId]: [...documents],
  } };
}

const visibleFirst = (value) => value.filter({ visible: true }).first();
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

async function ensureOwner(ctx) {
  await ctx.page.goto(new URL("/org", ctx.base).href);
  const login = ctx.page.getByRole("textbox", { name: "Correo electrónico", exact: true })
    .or(ctx.page.getByRole("link", { name: "Ingresá", exact: true }));
  const inside = ctx.page.getByRole("button", { name: new RegExp(`, ${escapeRegExp(ctx.organization)}$`, "u") })
    .or(ctx.page.getByRole("navigation", { name: "Secciones", exact: true }));
  await visibleFirst(login.or(inside)).waitFor();
  if (!await login.filter({ visible: true }).count()) return;
  assert.equal(typeof ctx.login, "function", "Iniciá la sesión de la Dueña antes de usar los pasos de E18.");
  await ctx.login(ctx.owner, "business", ctx.page);
}

export async function openPhotoFromTable(page) {
  const button = page.getByRole("button", { name: "Ver las fotos", exact: true });
  // Al tomar foco, la tabla desplaza la celda entera. Evitamos que se mueva entre la pulsación y el clic.
  await page.getByRole("cell").filter({ has: button }).scrollIntoViewIfNeeded();
  await button.click();
}

export async function openSettings(page, base) {
  // El PUT invalida Configuración y puede dejar un GET del documento anterior en vuelo.
  await page.goto(new URL("/org/formularios/configuracion", base).href, { waitUntil: "commit" });
  const response = await page.waitForResponse(apiResponse("GET", organizationSettings));
  assert.equal(response.status(), 200, "El documento nuevo volvió a leer Configuración.");
  const settings = await response.json();
  await page.getByRole("textbox", { name: fieldName(maximumFile) }).waitFor();
  return settings;
}

async function imageLoaded(image) {
  await image.waitFor();
  assert.ok(await image.evaluate((element) => element.decode().then(() => element.naturalWidth > 0)), "La imagen original se pudo abrir.");
}

async function recordPdf(page, button, path, file) {
  await button.waitFor();
  const downloadStarted = page.waitForEvent("download", { timeout: 35_000 });
  const [, download] = await Promise.all([
    act(page, apiResponse("GET", path), () => button.click(), { status: 200 }),
    downloadStarted,
  ]);
  assert.equal(download.suggestedFilename(), file.name, "El navegador conserva el nombre del documento.");
  const bytes = await readFile(await download.path());
  assert.equal(bytes.length, file.size, "La descarga conserva el tamaño registrado.");
  // Chromium puede omitir el cuerpo de esta descarga en Playwright. Leerlo por el cliente autenticado verifica el contenido.
  const expected = await assistantApi(page, { route: path });
  assert.equal(expected.status, 200, "La lectura privada de control respondió 200.");
  assert.ok(bytes.equals(Buffer.from(expected.bytes)), "El PDF descargado coincide byte a byte con el archivo de la API.");
  assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
  assert.match(bytes.subarray(-32).toString("ascii"), /%%EOF\s*$/u);
  return bytes;
}

function recordFiles(saved, questions) {
  const photos = saved.files.filter((file) => file.fieldId === questions[photoLabel].fieldId);
  const documents = saved.files.filter((file) => file.fieldId === questions[documentLabel].fieldId);
  assert.deepEqual(photos.map(({ name, kind, hasThumbnail }) => [name, kind, hasThumbnail]),
    [["frente.png", "Image", true], ["detalle.png", "Image", true]]);
  assert.deepEqual(documents.map(({ name, kind }) => [name, kind]), [[originalPdfName, "Document"]]);
  assert.equal(saved.files.length, 3, "La pregunta opcional quedó sin archivos.");
  return { photos, document: documents[0] };
}

/** Pasos de la puerta y del caso real. El E2E puede leer el cursor, el formulario y las preguntas e intercalar sus propias respuestas. */
export function fotosYDocumentosSteps(ctx, { scenario = `walkthrough-e18-${ctx.width}`, customer = e18Phones[ctx.width] } = {}) {
  const { page, platformPage, base, width, env } = ctx;
  const phone = width === 390;
  assert.ok(customer, "E18 necesita un teléfono sintético para el destino.");
  const state = { customer, org: null, tenantId: null, form: null, questions: null, conversationId: null, flowIndex: null,
    recordNumber: null, recordId: null, photos: null, document: null, outgoingFile: null };
  let photoEditor;
  let pdf;

  const steps = {
    capture: () => page,
    state: () => ({ ...state }),

    configuracion: async () => {
      await ensureOwner(ctx);
      const { tenantId } = await sessionOf(page);
      state.tenantId = tenantId;
      const reason = "Recorrido de fotos y documentos con un número de prueba.";
      for (const name of [formsModuleName, "WhatsApp"]) await enableModule(platformPage, base, tenantId, name, reason, ctx.operator);
      state.org = await env.whatsapp.begin(scenario, customer);
      assert.equal(typeof (await state.org("orgNumber", { tenantId })).numberId, "string", "El control conectó el número de WhatsApp.");
      const current = await openSettings(page, base);
      assert.ok(current.platformMaxFileMiB >= expectedLimit, "El máximo de Plataforma permite guardar 10 MB.");
      if (current.maxFileMiB !== expectedLimit) {
        await page.getByRole("textbox", { name: fieldName(maximumFile) }).fill(String(expectedLimit));
        const saved = await act(page, apiResponse("PUT", organizationSettings),
          () => visibleFirst(page.getByRole("button", { name: "Guardar cambios", exact: true })).click(), { status: 200 });
        assert.ok(Number.isInteger((await saved.json()).version), "Guardar devolvió la versión de Configuración.");
      }
      assert.equal((await openSettings(page, base)).maxFileMiB, expectedLimit, "El ajuste se conserva al volver a abrir la pantalla.");
      return "El máximo de un archivo quedó guardado en 10 MB.";
    },

    editor: async () => {
      assert.ok(state.org, "Este paso requiere la Configuración de Formularios.");
      await draftForm(page, base, e18FileForm, { phone });
      const questions = page.getByRole("region", { name: "Preguntas", exact: true });
      await questions.getByRole("button", { name: `Editar ${photoLabel}`, exact: true }).click();
      photoEditor = phone ? page.getByRole("dialog", { name: "Editar pregunta", exact: true }) : questions;
      await pick(page, photoEditor, "De dónde sale la foto", "Solo cámara");
      const info = photoEditor.getByRole("button", { name: "Más información sobre Cuántas fotos", exact: true });
      await info.click();
      const tooltip = page.getByRole("tooltip").filter({ hasText: /Cada foto, hasta 10 MB/u });
      await tooltip.waitFor();
      assert.match(await tooltip.textContent(), /hasta 10 archivos por respuesta/u);
      return "La pregunta quedó con dos fotos de la cámara y la (i) muestra el ajuste de 10 MB y el cupo de la respuesta.";
    },

    publicarYEnviar: async () => {
      assert.ok(state.org, "Este paso requiere preparar el número y la Configuración de Formularios.");
      if (!photoEditor) await steps.editor();
      await photoEditor.getByRole("button", { name: "Listo", exact: true }).click();
      state.form = await createForm(page);
      await publishForm(page, state.form, 1);
      const detail = await formDetail(page, state.form.id);
      state.questions = questionsByLabel(detail);
      assert.equal(state.questions[photoLabel].photoSource, "CameraOnly");
      assert.equal(state.questions[photoLabel].minFiles, 2);
      assert.equal(state.questions[photoLabel].maxFiles, 2);
      await customerWrites(state.org, "Hola, tengo la evidencia de la visita.");
      state.conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, state.conversationId);
      await takeChat(page, state.conversationId, { phone });
      await openChat(page, base, state.conversationId);
      await sendFormFromChat(page, state.conversationId, e18FileForm.name, { phone });
      state.flowIndex = (await deliverForm(state.org, 1)).index;
      return "La primera versión se publicó con la pregunta de cámara y el formulario llegó al cliente sintético.";
    },

    recibirRespuesta: async ({ flowIndex = state.flowIndex, number = 1 } = {}) => {
      assert.ok(state.org && state.questions && Number.isInteger(flowIndex), "Este paso requiere un formulario enviado.");
      const reply = await state.org("orgFormReply", { ...formFileReply(state.questions), flowIndex });
      assert.equal(reply.status, 200, "El webhook aceptó los tres medios sintéticos.");
      await state.org("orgProcess");
      await state.org("orgDeliver");
      state.recordNumber = recordNumber(e18FileForm.prefix, number);
      await openChat(page, base, state.conversationId);
      const log = chatLog(page);
      await log.getByText(`Guardada como ${state.recordNumber}`, { exact: true }).waitFor({ timeout: 60_000 });
      for (const index of [1, 2]) await log.getByRole("button", { name: `Ver la foto ${index} de 2`, exact: true }).waitFor();
      await log.getByText(originalPdfName, { exact: true }).waitFor();
      const saved = await savedForm(page, state.conversationId, state.recordNumber);
      state.recordId = saved.recordId;
      assert.ok(state.recordId, "La respuesta del chat enlaza el registro de Formularios.");
      Object.assign(state, recordFiles(saved, state.questions));
      return `${state.recordNumber} reúne las dos miniaturas y el PDF en el chat.`;
    },

    planilla: async () => {
      assert.ok(state.recordId, "Este paso requiere una respuesta guardada.");
      const { columns, search } = await openRecords(page, base, state.form);
      for (const label of [photoLabel, documentLabel, optionalLabel]) {
        assert.ok(columns.columns.some((column) => column.label === label && column.fieldId === state.questions[label].fieldId && !column.sortable), `La planilla tiene «${label}».`);
      }
      const row = rowsByNumber(search.body)[state.recordNumber];
      assert.ok(row, "La planilla incluye el número guardado en el chat.");
      const filesOf = (label) => row.values[state.questions[label].fieldId]?.files ?? [];
      assert.equal(filesOf(photoLabel).length, 2);
      assert.equal(filesOf(documentLabel).length, 1);
      assert.equal(filesOf(optionalLabel).length, 0);
      await expectRows(page, [state.recordNumber], { phone });
      if (!phone) {
        const table = page.getByRole("table");
        const optional = table.getByRole("columnheader", { name: optionalLabel, exact: true });
        await optional.waitFor();
        assert.equal(await optional.getByRole("button").count(), 0, "Una columna de archivos no ordena.");
        await table.getByRole("row").filter({ hasText: state.recordNumber }).getByText("Sin respuesta", { exact: true }).waitFor();
      }
      return "La planilla mostró las tres preguntas de archivo, con dos fotos, un documento y la opcional vacía.";
    },

    visor: async () => {
      assert.ok(state.photos, "El visor requiere la respuesta con fotos.");
      if (phone) await openRecord(page, state.recordNumber, { phone });
      if (phone) await page.getByRole("button", { name: `Ver «${state.photos[0].name}»`, exact: true }).click();
      else await openPhotoFromTable(page);
      const viewer = page.getByRole("dialog", { name: "Fotos", exact: true });
      await viewer.getByText("1 de 2", { exact: true }).waitFor();
      await imageLoaded(viewer.getByRole("img", { name: state.photos[0].name, exact: true }));
      await viewer.getByRole("button", { name: phone ? `Ver ${state.photos[1].name}` : "Foto siguiente", exact: true }).click();
      await viewer.getByText("2 de 2", { exact: true }).waitFor();
      await imageLoaded(viewer.getByRole("img", { name: state.photos[1].name, exact: true }));
      await viewer.getByText(state.photos[1].name, { exact: true }).waitFor();
      const size = viewer.locator("dt").filter({ hasText: /^Tamaño$/u }).locator("..").locator("dd");
      const date = viewer.locator("dt").filter({ hasText: new RegExp(`^${responseDateLabel}$`, "u") }).locator("..").locator("dd");
      await size.waitFor();
      await date.waitFor();
      assert.match(await size.innerText(), /\d.*(?:B|bytes?)/iu, "El visor muestra el tamaño del archivo.");
      assert.match(await date.innerText(), /\d{2}\/\d{2}\/\d{4}/u, "El visor muestra la fecha.");
      return "El visor abrió las dos fotos y mostró el nombre, el tamaño y la fecha de la segunda.";
    },

    detalleYDescarga: async () => {
      assert.ok(state.document, "La descarga requiere la respuesta con el PDF.");
      const viewer = page.getByRole("dialog", { name: "Fotos", exact: true });
      if (await viewer.isVisible()) await viewer.getByRole("button", { name: "Cerrar", exact: true }).click();
      // En el teléfono, el visor se abrió desde la respuesta completa; en la compu, desde la planilla.
      if (!phone || !new URL(page.url()).pathname.endsWith("/completa")) {
        if (new URL(page.url()).pathname !== recordsRoute(state.form.id)) await openRecords(page, base, state.form);
        await openRecord(page, state.recordNumber, { phone, full: true });
      }
      const files = page.getByRole("region", { name: "Fotos y documentos", exact: true });
      for (const label of [photoLabel, documentLabel, optionalLabel]) await files.getByText(label, { exact: true }).waitFor();
      const menu = page.getByRole("menu", { name: "Descargar", exact: true });
      await page.getByRole("button", { name: "Descargar", exact: true }).click();
      pdf = await recordPdf(page, menu.getByRole("menuitem", { name: new RegExp(`^${escapeRegExp(state.document.name)}`, "u") }),
        `${formsApi}/${state.form.id}/records/${state.recordId}/files/${state.document.id}/content`, state.document);
      return "El detalle conservó las preguntas y descargó el PDF completo con su nombre y sus bytes originales.";
    },

    recibirFotoChat: async () => {
      assert.ok(state.org && state.conversationId, "Este paso requiere el chat de Clientes.");
      const result = await state.org("orgInboundPhoto");
      assert.equal(result.status, 200, "El webhook aceptó la foto sintética.");
      await state.org("orgProcess");
      await openChat(page, base, state.conversationId);
      const photo = chatLog(page).getByRole("button", { name: /^Ver .+\.png$/u }).last();
      await photo.waitFor({ timeout: 60_000 });
      await photo.click();
      const viewer = page.getByRole("dialog", { name: "Fotos", exact: true });
      await viewer.getByText("1 de 1", { exact: true }).waitFor();
      await imageLoaded(viewer.getByRole("img", { name: /\.png$/u }));
      return "La foto recibida por el chat de Clientes abrió en el visor.";
    },

    enviarPdfChat: async () => {
      assert.ok(pdf && state.org && state.conversationId, "Este paso requiere el PDF descargado y el chat de Clientes.");
      const viewer = page.getByRole("dialog", { name: "Fotos", exact: true });
      if (await viewer.isVisible()) await viewer.getByRole("button", { name: "Cerrar", exact: true }).click();
      await openChat(page, base, state.conversationId);
      await page.getByLabel("Adjuntar un archivo", { exact: true }).and(page.locator("input[type=file]"))
        .setInputFiles({ name: outgoingPdfName, mimeType: "application/pdf", buffer: pdf });
      const dialog = page.getByRole("dialog", { name: /^Mandar un archivo/u });
      await dialog.getByText(outgoingPdfName, { exact: true }).waitFor();
      await dialog.getByRole("textbox", { name: fieldName("Texto") }).fill("Te comparto el informe.");
      const chatApi = `${customerChatsApi}/${state.conversationId}`;
      const accepted = await act(page, apiResponse("POST", `${chatApi}/attachments`),
        () => dialog.getByRole("button", { name: "Enviar", exact: true }).click(), { status: 202 });
      const { messageId } = await accepted.json();
      await state.org("orgDeliver");
      await openChat(page, base, state.conversationId);
      const detail = await assistantApi(page, { route: chatApi });
      const sent = detail.body?.messages?.items.find((message) => message.id === messageId);
      assert.equal(sent?.file?.name, outgoingPdfName);
      assert.equal(sent.file.state, "Stored");
      assert.equal(sent.status, "Sent", "El canal de prueba aceptó la entrega del PDF.");
      state.outgoingFile = sent.file;
      const download = chatLog(page).getByRole("button", { name: `Descargar ${outgoingPdfName}`, exact: true });
      const bytes = await recordPdf(page, download, `${chatApi}/files/${sent.file.id}/content`, sent.file);
      assert.deepEqual(bytes, pdf, "El PDF del chat conserva los bytes del documento adjuntado.");
      return "El PDF enviado quedó disponible en el hilo y volvió a descargarse íntegro.";
    },

    listaChat: async () => {
      assert.ok(state.outgoingFile, "La lista de chats requiere el PDF enviado.");
      const expected = "Vos: Documento";
      const result = await act(page, apiResponse("GET", customerChatsApi), () => page.goto(new URL("/org/whatsapp/chats", base).href),
        { status: 200 });
      const listed = (await result.json()).conversations.items.find((item) => item.id === state.conversationId);
      assert.equal(listed?.lastMessagePreview, expected);
      await page.locator(`a[href*="/chats/${state.conversationId}"]`).getByText(expected, { exact: true }).waitFor();
      return "La lista muestra «Vos: Documento» en la fila del cliente.";
    },
  };
  return steps;
}

export async function runFotosYDocumentosJourney(ctx) {
  assert.ok(ctx?.page && ctx.platformPage && ctx.base, "E18 necesita la organización y Plataforma.");
  assert.equal(typeof ctx.env?.whatsapp?.begin, "function", "E18 necesita el control privado de WhatsApp.");
  assert.ok([1440, 390].includes(ctx.width), "E18 corre a 1440 o a 390.");
  const steps = fotosYDocumentosSteps(ctx);
  try {
    for (const { id, action } of fotosYDocumentosDefinitions) {
      await ctx.record(id, ctx.width, steps.capture, steps[action],
        (error) => `Ruta ${new URL(ctx.page.url()).pathname}. ${error.name}.`);
    }
  } catch (error) {
    await signOutOwnerFromHome(ctx).catch(() => {});
    throw error;
  }
  await signOutOwnerFromHome(ctx);
}
