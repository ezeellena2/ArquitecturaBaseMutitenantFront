import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { documentosDefinitions, readSourceOfFlow } from "./recorrido-usuario-documentos.mjs";
import { recorridoCatalogUpload } from "./recorrido-usuario-e25-planilla.mjs";
import { readXlsx } from "./recorrido-usuario-respuestas.mjs";

test("E25 enlaza los recorridos de documentos y de autoría libre y usa un XLSX real", async () => {
  assert.deepEqual(documentosDefinitions.map(({ id, recorrido }) => [id, recorrido]), [
    ["E25-01", "un-comprobante-por-whatsapp"],
    ["E25-02", "un-documento-sin-reconocer"],
    ["E25-03", "un-catalogo-desde-un-excel"],
    ["E25-04", "autoria-libre-en-inicio"],
  ]);
  const entry = await readFile(new URL("./recorrido-usuario.mjs", import.meta.url), "utf8");
  assert.match(entry, /claves: Object.freeze\(\["25-documentos"\]\)[^}]*run: runDocumentosJourney/u);
  assert.match(recorridoCatalogUpload.name, /\.xlsx$/u);
  assert.deepEqual([...recorridoCatalogUpload.buffer.subarray(0, 4)], [0x50, 0x4b, 3, 4]);
  assert.deepEqual(readXlsx(recorridoCatalogUpload.buffer), {
    name: "Repuestos",
    rows: [["Código", "Texto"], ["FILT", "Filtro de aceite"], ["CORR", "Correa"]],
  });
});

test("O38 exige un Flow de ese chat que marque el adjunto conservado", () => {
  const flow = { index: 0, data: { sys_doc_picker: false, sys_doc_retained: true,
    sys_doc_name: "comprobante-e25.pdf · lo mandaste por WhatsApp" } };
  assert.equal(readSourceOfFlow({ lastFlow: null }), null);
  assert.equal(readSourceOfFlow({ lastFlow: flow }), flow);
  assert.throws(() => readSourceOfFlow({ lastFlow: { ...flow, index: -1 } }));
  assert.throws(() => readSourceOfFlow({ lastFlow: { ...flow, data: { ...flow.data, sys_doc_picker: true } } }));
  assert.throws(() => readSourceOfFlow({ lastFlow: { ...flow, data: { ...flow.data, sys_doc_retained: false } } }));
  assert.throws(() => readSourceOfFlow({ lastFlow: { ...flow, data: { ...flow.data, sys_doc_name: "otro.pdf · lo mandaste por WhatsApp" } } }));
});
