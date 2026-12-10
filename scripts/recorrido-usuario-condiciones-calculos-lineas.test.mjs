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
