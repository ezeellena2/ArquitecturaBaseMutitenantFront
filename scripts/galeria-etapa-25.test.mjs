import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { boardWidth, openApp, validateManifest } from "./capturar-etapa.mjs";
import { buildGallery, galleryText } from "./galeria-etapa-25.mjs";

const canvas = resolve("docs/design/lienzo");

test("cada caso usa el estado y el ancho de un tablero publicado de E25", () => {
  const manifest = validateManifest(buildGallery(), canvas);
  assert.deepEqual(JSON.parse(galleryText()), manifest);
  assert.deepEqual([...new Set(manifest.cases.map(({ group }) => group))],
    ["documentos", "lectura", "armar", "asistente", "catalogos", "campana", "configuracion"]);
  assert.deepEqual([...new Set(manifest.cases.map(({ viewport }) => viewport.width))], [1440, 390, 320]);
  for (const item of manifest.cases) {
    const expected = item.viewport.width === 320 ? 390 : item.viewport.width;
    assert.equal(boardWidth(resolve(canvas, item.board + ".dc.html")), expected, item.id);
    if (item.viewport.width !== 320) continue;
    const reference = manifest.cases.find(({ id }) => id === item.id.slice(0, -4));
    assert.ok(reference, item.id);
    assert.deepEqual(item.props, reference.props);
    assert.deepEqual(item.app, reference.app);
  }
});

test("la escena prepara la aprobación del catálogo mediante su ruta y el conflicto conserva su segundo paso", () => {
  const { cases } = buildGallery();
  const approval = cases.find(({ board, state }) => board === "FRM-Catalogo-Propuesta-25" && state === "Aprobado");
  assert.ok(approval);
  const approved = approval.app.responses.find(({ afterResponse }) => afterResponse);
  assert.equal(approved.afterResponse.method, "POST");
  assert.match(approved.afterResponse.path, /\/forms\/catalogs\/[0-9a-f-]+\/approval$/);
  assert.equal(approved.body.isProposal, false);
  const pending = approval.app.responses.find(({ body }) => body?.isProposal);
  assert.equal(pending.body.filters, null);
  assert.deepEqual(pending.body.presentation.title, ["text"]);
  const options = approval.app.responses.find(({ path }) => path.endsWith("/items"));
  assert.ok(options.body.items.every(({ code }) => typeof code === "string"));
  assert.deepEqual(approval.app.actions.map(({ name }) => name), ["Aprobar y activar"]);

  const duplicate = cases.find(({ board, state }) => board === "FRM-Documentos" && state === "Pasar un repetido");
  assert.ok(duplicate);
  assert.ok(duplicate.app.responses.some(({ status, body }) => status === 409 && body?.code === "Forms.Document.Duplicate"));
  assert.equal(duplicate.app.actions.at(-1).within.name, "¿Pasarlo al formulario?");
  assert.ok(duplicate.app.readyTexts.includes("¿Pasarlo igual?"));
});

test("la lectura de plantilla, el original del registro y los estados pendientes usan la API real del front", () => {
  const { cases, pending } = buildGallery();
  const find = (board, state) => cases.find((item) => item.board === board && item.state === state);
  const plain = find("FRM-Plantilla-25", "Sin permiso para usarla");
  const me = plain.app.responses.find(({ path }) => path === "/api/me").body;
  const template = plain.app.responses.find(({ body }) => body?.reading).body;
  assert.ok(!me.effectivePermissions.organization.includes("formcatalogs.manage"));
  assert.equal(template.questions.length, 15);
  assert.equal(template.reading.fields.length, 14);
  const amount = template.questions.find(({ type }) => type === "Number");
  assert.deepEqual(template.reading.fields.find(({ fieldId }) => fieldId === amount.fieldId).lockedValidations, ["Amount"]);
  assert.equal(template.questions.find(({ fieldId }) => fieldId === template.reading.attachmentFieldId).type, "Document");
  const currency = template.questions.find(({ label }) => label === "Moneda");
  assert.ok(template.catalogs.some(({ catalogRef, source }) => catalogRef === currency.catalogRef && source === "Manual"));

  const activity = find("FRM-Respuesta-25", "La pasó alguien del equipo: actividad");
  const record = activity.app.responses.find(({ body }) => body?.sourceDocument).body;
  assert.equal(record.displayNumber, "COB-000125");
  assert.equal(record.sourceDocument.fileName, "comprobante.jpg");
  assert.equal(record.sourceDocument.reviewedBy, "Tomás Acosta");
  assert.equal(activity.app.actions[0].role, "tab");
  assert.match(new URLSearchParams(activity.app.path.split("?")[1]).get("route"), /\/respuestas\?respuesta=/);

  const automatic = find("FRM-Respuesta-25", "Cargada automáticamente: actividad");
  const automaticRecord = automatic.app.responses.find(({ body }) => body?.sourceDocument).body;
  assert.equal(automaticRecord.channel, "whatsapp");
  assert.ok(automaticRecord.sourceDocument.autoLoadedAtUtc);
  assert.ok(automatic.app.readyTexts.includes("Se cargó automáticamente"));

  const sentChat = find("WA-Chats-Documento", "Seguro");
  const sentDetail = sentChat.app.responses.find(({ body }) => body?.messages);
  const sent = sentDetail.body.messages.items.find(({ form }) => form);
  assert.equal(sent.form.documentPrefill.originalAttached, true);
  assert.equal(sent.form.documentPrefill.fieldLabels.length, 2);
  const image = sentDetail.body.messages.items.find(({ file }) => file);
  assert.equal(image.mediaKind, "Image");
  assert.equal(image.file.kind, "Image");
  assert.ok(sentChat.app.responses.some(({ path, contentType }) =>
    path === `${sentDetail.path}/files/${image.file.id}/thumbnail` && contentType === "image/jpeg"));
  assert.ok(sentChat.app.responses.some(({ path, body }) =>
    path === `${sentDetail.path}/actions/${image.assistantActionId}` && body.documentReason));

  const sharedChat = find("WA-Chats-Documento", "La ubicación y un contacto");
  const thread = sharedChat.app.responses.find(({ body }) => body?.messages).body.messages.items;
  assert.equal(thread.find(({ sharedContact }) => sharedContact).text, null);
  assert.equal(thread.find(({ sharedContact }) => sharedContact).sharedContact.name, "Carlos Ibáñez");
  assert.equal(thread.filter(({ form }) => form).length, 3);
  assert.ok(thread.some(({ location }) => location));

  const agentCase = find("WA-Asistente-Casos-25", "Un caso con un documento");
  const agent = agentCase.app.responses.find(({ body }) => body?.cases);
  assert.ok(agent.body.cases.some(({ input }) => input === "Document"));
  assert.equal(agent.path, `/api/organization/whatsapp/assistant/agents/${agent.body.id}`);
  assert.equal(new URLSearchParams(agentCase.app.path.split("?")[1]).get("route"),
    `/org/whatsapp/asistentes/${agent.body.id}?tab=casos`);
  const types = find("WA-Asistente-Casos-25", "Tipo de entrada: menú");
  assert.equal(types.app.actions.at(-1).name, "Tipo de entrada Documento");

  const busy = find("FRM-Armar-Con-IA", "Armando");
  assert.equal(busy.app.hang.method, "POST");
  assert.match(busy.app.hang.path, /\/forms\/documents\/[0-9a-f-]+\/form-proposal$/);
  const recording = find("M-Asistente-Org-25", "Grabando");
  assert.equal(recording.app.recordingElapsedMs, 12_000);
  assert.equal(recording.app.readySelector, '[role="timer"]');
  assert.equal(recording.app.actions.at(-1).name, "Grabar audio");
  assert.ok(!recording.app.responses.some(({ method, path }) => method === "POST" && path.endsWith("/audio")));
  assert.deepEqual(pending.map(({ board }) => board), ["M-WA-Flow-Prellenado", "M-WA-Armar-Con-IA"]);
});

test("la captura instala el micrófono simulado antes de navegar y adelanta el reloj después de grabar", async () => {
  const entry = buildGallery().cases.find(({ board, state }) => board === "M-Asistente-Org-25" && state === "Grabando");
  const steps = [];
  const ready = { filter: () => ready, first: () => ready, waitFor: async () => {} };
  const fakeWindow = { navigator: { mediaDevices: { getUserMedia: () => assert.fail("micrófono nativo") } } };
  const page = {
    addInitScript: async (script) => {
      steps.push("micrófono");
      runInNewContext(`(${script.toString()})()`, fakeWindow);
    },
    clock: { install: async () => steps.push("reloj"), fastForward: async (ms) => steps.push(ms) },
    goto: async () => steps.push("navegar"),
    getByRole: (_role, { name }) => ({ click: async () => steps.push(name) }),
    locator: (selector) => { steps.push(selector); return ready; },
    getByText: () => ready, mouse: { move: async () => {} },
    waitForTimeout: async () => {}, evaluate: async () => {}, addStyleTag: async () => {},
  };
  await openApp({ route: async () => {}, newPage: async () => page }, "http://127.0.0.1:5193", entry);
  assert.deepEqual(steps.slice(0, 3), ["micrófono", "reloj", "navegar"]);
  assert.deepEqual(steps.slice(-3), ["Grabar audio", '[role="timer"]', 12_000]);
  const stream = await fakeWindow.navigator.mediaDevices.getUserMedia({ audio: true });
  assert.equal(stream.getTracks().length, 1);
  const recorder = new fakeWindow.MediaRecorder(stream, { mimeType: "audio/webm" });
  recorder.start();
  assert.equal(recorder.state, "recording");
});
