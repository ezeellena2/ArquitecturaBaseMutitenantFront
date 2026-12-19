import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseJourneyArguments, stageJourneyOf } from "./recorrido-usuario.mjs";
import { condicionesCalculosLineasDefinitions, e19Phones, itemKey, order, orderQuestions, orderReply } from "./recorrido-usuario-condiciones-calculos-lineas.mjs";
import { checkItemExport } from "./test-e2e-real-condiciones-calculos-lineas.mjs";
import { validateManifest } from "./capturar-etapa.mjs";
import { boardStates, buildGallery, galleryFile, galleryText } from "./galeria-etapa-19.mjs";

const fieldId = (n) => "00000000-0000-4000-8000-00000000000" + n;
const questions = Object.fromEntries(
  [order.gate, order.amount, order.block, order.product, order.quantity].map((label, index) => [label, { fieldId: fieldId(index + 1) }]),
);
const board = JSON.parse(readFileSync(new URL("../docs/design/recorridos/un-pedido-con-renglones.json", import.meta.url), "utf8"));

test("el recorrido de E19 declara los siete pasos del lienzo en los dos anchos", () => {
  const stage = "19-condiciones-calculos-y-lineas";
  for (const width of [1440, 390]) {
    assert.deepEqual(parseJourneyArguments(["--no-build", "--width=" + width, "--etapa=" + stage]), { build: false, widths: [width], stage });
  }
  assert.equal(stageJourneyOf(stage).definitions, condicionesCalculosLineasDefinitions);
  assert.equal(condicionesCalculosLineasDefinitions.length, board.pasos.length);
  assert.ok(condicionesCalculosLineasDefinitions.every(({ recorrido }) => recorrido === board.id));
  assert.equal(new Set(Object.values(e19Phones)).size, 3);
});

test("las referencias del fixture se resuelven con alias y las fórmulas usan el campo real del catálogo", () => {
  const request = orderQuestions({ catalogId: fieldId(7), priceId: fieldId(8) });
  const find = (label) => request.find((item) => item.label === label);
  const block = find(order.block);
  const product = find(order.product);
  const subtotal = find(order.subtotal);
  assert.equal(product.catalogId, fieldId(7));
  assert.equal(product.rowsOf, block.clientFieldId);
  assert.deepEqual(subtotal.calculation.tokens[2], { kind: "catalogField", fieldId: product.clientFieldId, catalogFieldId: fieldId(8) });
  assert.equal(find(order.total).calculation.tokens[0].fieldId, subtotal.clientFieldId);
  assert.equal(find(order.amount).visibleIf[0].fieldId, find(order.gate).clientFieldId);
});

test("el protocolo reproduce No en el primer ítem, mínimo cero y último ítem sin otro marcador", () => {
  const key = (label, row) => itemKey(questions[label].fieldId, row);
  assert.deepEqual(orderReply(questions, { minimum: 0 }), {
    [questions[order.gate].fieldId]: "false", [key(order.block, 0)]: "false",
  });
  const one = orderReply(questions, { offered: ["o1"], quantities: ["2"] });
  assert.equal(one[key(order.block, 1)], "false");
  assert.equal(one[key(order.quantity, 1)], "2");
  const last = orderReply(questions, { minimum: 0, maximum: 2, offered: ["o1", "o2"], quantities: ["2", "1"], sold: true, amount: "5" });
  assert.equal(last[questions[order.amount].fieldId], "5");
  assert.equal(last[key(order.block, 0)], "true");
  assert.equal(last[key(order.block, 1)], "true");
  assert.equal(last[key(order.product, 2)], "o2");
  assert.equal(Object.hasOwn(last, key(order.block, 2)), false);
});

test("el comprobador de Excel detecta una fila omitida, un total incorrecto o una pregunta oculta exportada como vacía", () => {
  const headings = ["N°", "Ítem", "Monto", "Total (ARS)"];
  const rows = [headings, [1, 1, "No se mostró", 110], [1, 2, "No se mostró", 110], [1, 3, "No se mostró", 110], [2, 1, 5, 20]];
  assert.doesNotThrow(() => checkItemExport({ rows }, [1, 2]));
  assert.throws(() => checkItemExport({ rows: rows.toSpliced(2, 1) }, [1, 2]));
  assert.throws(() => checkItemExport({ rows: rows.with(1, [1, 1, "", 110]) }, [1, 2]));
  assert.throws(() => checkItemExport({ rows: rows.with(1, [1, 1, "No se mostró", 20]) }, [1, 2]));
});

test("E19 enlaza la definición, la planilla y el chat con los ejemplos vigentes en ambos anchos", () => {
  const { examples } = JSON.parse(readFileSync(new URL("../../ArquitecturaBaseMutitenant/docs/contracts/examples/forms.json", import.meta.url), "utf8"));
  const form = examples.find(({ name }) => name === "Leer la definición con condiciones, cálculos y bloque").body;
  const record = examples.find(({ name }) => name === "Respuesta con monto, bloque e ítem sin valores").body;
  const root = "/api/organization/forms/" + form.id;
  const { cases } = JSON.parse(readFileSync(galleryFile, "utf8"));
  for (const width of [1440, 390]) {
    const responses = cases.filter((item) => item.viewport.width === width).flatMap(({ app }) => app.responses);
    const definitions = responses.filter(({ path }) => path === root);
    assert.ok(definitions.length > 0 && definitions.every(({ body }) => body.id === form.id), `Definición de E19 a ${width}`);
    assert.ok(responses.some(({ path, body }) => path === root + "/records/search" && body.items.some(({ id }) => id === record.id)));
    assert.ok(responses.some(({ path, body }) => path === root + "/records/" + record.id && body.id === record.id));
    const cards = responses.flatMap(({ body }) => body?.messages?.items ?? []).map(({ form }) => form).filter(Boolean);
    assert.ok(cards.length > 0, `Hay tarjetas de respuesta a ${width}`);
    for (const card of cards) {
      assert.equal(card.formId, form.id);
      assert.equal(card.recordId, record.id);
    }
  }
});

test("E19 cubre el contador de documentos del menú en cada caso", () => {
  const { examples } = JSON.parse(readFileSync(new URL("../../ArquitecturaBaseMutitenant/docs/contracts/examples/forms-document-browse.json", import.meta.url), "utf8"));
  const facets = examples.find(({ name }) => name === "Conteos de la bandeja");
  for (const { id, app } of buildGallery().cases) {
    const matches = app.responses.filter(({ method, path }) => method === facets.method && path === facets.path);
    assert.equal(matches.length, 1, id);
    assert.equal(matches[0].status, facets.status, id);
    assert.deepEqual(matches[0].body, { total: 0, states: [], forms: [], companies: [] }, id);
  }
});

test("E19 sigue los textos y las consultas vigentes del editor y del detalle", () => {
  const { formEditor } = JSON.parse(readFileSync(new URL("../src/modules/forms/locales/es/forms.json", import.meta.url), "utf8"));
  const text = galleryText();
  assert.ok(text.includes(JSON.stringify(formEditor.calculation.rowSum)), "rowSum vigente");
  assert.ok(!text.includes('"Suma del bloque"'), "sin el texto viejo de rowSum");
  for (const { id, app } of buildGallery().cases) {
    const has = (method, path) => app.responses.some((item) => item.method === method && item.path === path);
    for (const { method, path } of app.responses) {
      if (method === "GET" && /^\/api\/organization\/forms\/[0-9a-f-]{36}$/.test(path)) assert.ok(has("POST", path + "/publication-checks"), id + ": cuenta de componentes");
      if (method === "GET" && /\/records\/[0-9a-f-]{36}$/.test(path)) assert.ok(has("GET", path + "/workflow"), id + ": actividad del flujo");
    }
  }
});

test("la galería genera casos válidos para los 16 tableros propios y recuadros de ítems a 320", () => {
  const gallery = buildGallery();
  assert.deepEqual(new Set(gallery.cases.map(({ board }) => board)), new Set(Object.keys(boardStates)));
  assert.equal(Object.keys(boardStates).length, 16);
  assert.equal(gallery.stage, "19");
  assert.doesNotThrow(() => validateManifest(gallery));
  assert.equal(readFileSync(galleryFile, "utf8").replace(/\r\n/gu, "\n").trimEnd(), galleryText().trimEnd());
  assert.deepEqual(gallery.cases.filter(({ viewport }) => viewport.width === 320).map(({ board }) => board),
    ["M-FRM-Respuesta-19", "M-WA-Conversacion-Respuesta-19"]);
});
