import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseJourneyArguments, stageJourneyOf } from "./recorrido-usuario.mjs";
import {
  openPhotoFromTable, openSettings, responseDateLabel, e18FileForm, e18Phones, formFileReply, fotosYDocumentosDefinitions, fotosYDocumentosManualChecks, fotosYDocumentosSteps,
  runFotosYDocumentosJourney,
} from "./recorrido-usuario-fotos-y-documentos.mjs";

test("E18 desplaza la celda completa antes del clic del visor de escritorio", async () => {
  const events = [];
  const button = { click: async () => events.push("clic") };
  const page = {
    getByRole: (role, opts) => {
      if (role === "button") {
        assert.deepEqual(opts, { name: "Ver las fotos", exact: true });
        return button;
      }
      assert.equal(role, "cell");
      return { filter: ({ has }) => {
        assert.equal(has, button);
        return { scrollIntoViewIfNeeded: async () => events.push("celda") };
      } };
    },
  };
  await openPhotoFromTable(page);
  assert.deepEqual(events, ["celda", "clic"]);
});

test("E18 busca en el visor la fecha de respuesta que muestra la app (KAN-664)", () => {
  const { files } = JSON.parse(readFileSync(new URL("../src/locales/es/common.json", import.meta.url), "utf8"));
  const viewer = readFileSync(new URL("../src/shared/ui/PhotoViewer.tsx", import.meta.url), "utf8");
  assert.equal(responseDateLabel, files.responseDate);
  assert.notEqual(responseDateLabel, files.date);
  assert.ok(viewer.includes('"submittedAtUtc" in photo') && viewer.includes('t("files.responseDate")'));
});

test("E18 descarta la lectura anterior al cambio de documento", async () => {
  let committed = false;
  const page = {
    goto: async (_, options) => { committed = options?.waitUntil === "commit"; },
    waitForResponse: async (matches) => {
      assert.ok(committed);
      assert.ok(matches({ request: () => ({ method: () => "GET" }), url: () => "https://localtest.me/api/organization/forms/settings" }));
      return { status: () => 200, json: async () => ({ maxFileMiB: 10 }) };
    },
    getByRole: () => ({ waitFor: async () => {} }),
  };
  assert.equal((await openSettings(page, "https://localtest.me")).maxFileMiB, 10);
});

test("el registro de E18 corre los dos recorridos aprobados, para escritorio y teléfono", () => {
  const clave = "18-fotos-y-documentos";
  for (const width of [1440, 390]) {
    assert.deepEqual(parseJourneyArguments(["--no-build", `--width=${width}`, `--etapa=${clave}`]),
      { build: false, widths: [width], stage: clave });
  }
  const stage = stageJourneyOf(clave);
  assert.equal(stage.definitions, fotosYDocumentosDefinitions);
  assert.equal(stage.manual, fotosYDocumentosManualChecks);
  assert.equal(stage.run, runFotosYDocumentosJourney);
  const names = [...new Set(stage.definitions.map(({ recorrido }) => recorrido))];
  assert.deepEqual(names, ["fotos-y-documentos", "archivos-en-el-chat"]);
  for (const name of names) {
    const source = new URL(`../docs/design/recorridos/${name}.json`, import.meta.url);
    assert.equal(JSON.parse(readFileSync(source, "utf8")).id, name);
  }
  assert.equal(new Set(stage.definitions.map(({ id }) => id)).size, stage.definitions.length);
  assert.equal(new Set(Object.values(e18Phones)).size, 3);
  for (const phone of Object.values(e18Phones)) assert.match(phone, /^\+54911345678\d{2}$/u);
});

test("la respuesta comparte los alias por identidad y omite la pregunta opcional", () => {
  const questions = Object.fromEntries(e18FileForm.questions.map(({ label }, index) => [label, { fieldId: `field-${index}` }]));
  assert.deepEqual(formFileReply(questions), {
    answers: { "field-0": "Visita de prueba" },
    files: { "field-1": ["photo", "photoAlt"], "field-2": ["document"] },
  });
  assert.deepEqual(formFileReply(questions, { photos: ["badPhotoHash", "photo"], text: "Rechazo" }), {
    answers: { "field-0": "Rechazo" }, files: { "field-1": ["badPhotoHash", "photo"], "field-2": ["document"] },
  });
  assert.throws(() => formFileReply({ ...questions, "Fotos adicionales": null }), /«Fotos adicionales»/u);
});

test("los pasos de E18 dejan leer su estado y avisan si todavía falta preparar el navegador", async () => {
  const ctx = { page: {}, platformPage: {}, base: new URL("http://localtest.me:5192"), width: 390 };
  const steps = fotosYDocumentosSteps(ctx);
  assert.equal(steps.capture(), ctx.page);
  assert.equal(steps.state().customer, e18Phones[390]);
  assert.equal(steps.state().org, null);
  for (const { action } of fotosYDocumentosDefinitions) assert.equal(typeof steps[action], "function", action);
  await assert.rejects(steps.editor(), /Configuración de Formularios/u);
  await assert.rejects(steps.publicarYEnviar(), /preparar el número/u);
  await assert.rejects(steps.recibirRespuesta(), /formulario enviado/u);
  await assert.rejects(steps.planilla(), /respuesta guardada/u);
  await assert.rejects(steps.visor(), /respuesta con fotos/u);
  await assert.rejects(steps.detalleYDescarga(), /respuesta con el PDF/u);
  await assert.rejects(steps.recibirFotoChat(), /chat de Clientes/u);
  await assert.rejects(steps.enviarPdfChat(), /PDF descargado/u);
  await assert.rejects(steps.listaChat(), /PDF enviado/u);
  await assert.rejects(runFotosYDocumentosJourney(ctx), /control privado de WhatsApp/u);
});
