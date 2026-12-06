import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import { chromium } from "playwright";
import { formulariosPhones, questionTypeLabels } from "./recorrido-usuario-formularios.mjs";
import {
  backToRecords, chosen, clearFilters, customerProfileName, expectEmptyAnswer, faultOptions, partsAnswers, partsForm, partsProviders, providersCatalogName, readXlsx, respuestasDefinitions,
  recordsRoute, respuestasManualChecks, respuestasPhones, respuestasSteps, rowsByNumber, runRespuestasJourney, sheetRecords, unzip,
  xlsxProblems,
} from "./recorrido-usuario-respuestas.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Un ZIP como lo arma System.IO.Packaging: la cabecera local sin tamaños (van en el directorio central), deflate o guardado. */
function zipOf(entries) {
  const locals = []; const centrals = []; let offset = 0;
  for (const [name, text, { store = false } = {}] of entries) {
    const raw = Buffer.from(text, "utf8");
    const data = store ? raw : deflateRawSync(raw);
    const nameBytes = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 6); local.writeUInt16LE(store ? 0 : 8, 8);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(store ? 0 : 8, 10); central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameBytes.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data); centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const workbookParts = () => [
  ["[Content_Types].xml", '<?xml version="1.0"?><Types><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="x"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="x"/><Override PartName="/xl/sharedStrings.xml" ContentType="x"/></Types>'],
  ["_rels/.rels", '<Relationships><Relationship Id="R1" Type="officeDocument" Target="xl/workbook.xml"/></Relationships>', { store: true }],
  ["xl/workbook.xml", '<workbook><sheets><sheet name="Respuestas" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ["xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId2" Type="sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId1" Type="worksheet" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="rId9" Type="hyperlink" Target="https://example.test" TargetMode="External"/></Relationships>'],
  ["xl/sharedStrings.xml", '<sst count="4"><si><t>N°</t></si><si><t>Fallas</t></si><si><r><t>Ruido</t></r><r><t xml:space="preserve">; Pérdida de agua</t></r></si><si><t>A &amp; B &#x2014; &lt;ok&gt;</t></si></sst>'],
  ["xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1" spans="1:4"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Cantidad</t></is></c><c r="D1" t="inlineStr"><is><t>Observaciones</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>REP-000001</t></is></c><c r="B2" t="s"><v>2</v></c><c r="C2" s="3"><v>2</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>REP-000002</t></is></c><c r="B3" t="s" s="1"/><c r="D3" t="s"><v>3</v></c></row></sheetData></worksheet>'],
];

test("Respuestas tiene los cinco pasos de la verificación de la E15, en orden, y los recorridos del lienzo existen", () => {
  assert.deepEqual(respuestasDefinitions.map((step) => step.id), ["RES-01", "RES-02", "RES-03", "RES-04", "RES-05"]);
  for (const step of respuestasDefinitions) {
    assert.match(step.title, /^Respuestas · /u);
    assert.ok(step.expected.length > 80, step.id);
    assert.equal(step.controlled, true, `${step.id} usa el control de WhatsApp.`);
  }
  const text = respuestasDefinitions.map((step) => `${step.title} ${step.expected}`).join(" ");
  // La sección de la verificación: los tres recorridos, un cliente con su nombre y «Abrir conversación», y un enlace en otra pestaña.
  for (const piece of ["Revisar las respuestas", "Del catálogo a la planilla", "Del campo a la planilla", "«Importar»", "«Proveedor · CUIT»",
    "«Exportar a Excel»", "«Tablero»", "«Sin respuesta»", "«Marta Gil»", "«Abrir conversación»", "otra pestaña", "filtros privados"]) assert.ok(text.includes(piece), piece);
  for (const journey of ["revisar-las-respuestas", "del-catalogo-a-la-planilla", "del-campo-a-la-planilla"])
    assert.ok(existsSync(path.join(root, "docs", "design", "recorridos", `${journey}.json`)), journey);
  assert.equal(respuestasManualChecks.length, 1);
  assert.match(respuestasManualChecks[0], /Excel de escritorio.*sin pedir reparación/u, "Abrir el .xlsx en Excel va a mano.");
});

test("los clientes de Respuestas son de la fixture y no los usa la E14", () => {
  assert.deepEqual(Object.keys(respuestasPhones).sort(), ["1440", "390", "e2e"]);
  for (const phone of Object.values(respuestasPhones)) {
    assert.match(phone, /^\+54911345678\d{2}$/u);
    assert.ok(!Object.values(formulariosPhones).includes(phone), phone);
  }
  assert.equal(new Set(Object.values(respuestasPhones)).size, 3);
  assert.ok(customerProfileName.length > 0 && customerProfileName.length <= 60, "El nombre del perfil entra en la orden `contactInbound`.");
});

test("«Pedido de repuesto» tiene un catálogo, «elegir varias», un número y una opcional; las respuestas usan lo que ofrece", () => {
  const byLabel = Object.fromEntries(partsForm.questions.map((question) => [question.label, question]));
  assert.ok(partsForm.questions.every((question) => question.type in questionTypeLabels));
  assert.equal(byLabel.Proveedor.type, "Catalog");
  assert.equal(byLabel.Proveedor.catalog, providersCatalogName);
  assert.equal(byLabel.Proveedor.multiple, undefined, "El proveedor es uno solo: su dato sellado va en una columna.");
  assert.deepEqual(byLabel.Fallas.options, faultOptions);
  assert.equal(byLabel.Fallas.max, String(faultOptions.length));
  assert.equal(byLabel.Cantidad.type, "Number");
  assert.equal(byLabel.Observaciones.required, undefined, "Observaciones es opcional.");
  assert.equal(partsForm.prefix, "REP");
  assert.equal(partsForm.audience, "Both", "Se manda a un cliente.");
  assert.deepEqual(partsAnswers.map((answer) => answer.number), ["REP-000001", "REP-000002", "REP-000003", "REP-000004"]);
  assert.equal(partsAnswers[0].notes, undefined, "La primera deja la opcional vacía.");
  assert.ok(partsAnswers[0].faults.length > 1, "La primera elige varias.");
  const providers = partsProviders.map((provider) => provider.text);
  for (const answer of partsAnswers) {
    assert.ok(providers.includes(answer.provider), answer.number);
    assert.ok(answer.faults.every((fault) => faultOptions.includes(fault)), answer.number);
    assert.match(answer.quantity, /^\d+$/u);
  }
  // Las dos primeras, antes de importar; las dos últimas, con un proveedor importado, y la última con su CUIT cargado.
  assert.deepEqual(partsAnswers.slice(0, 2).map((answer) => answer.provider), [partsProviders[0].text, partsProviders[0].text]);
  assert.ok(partsProviders.find((provider) => provider.text === partsAnswers[3].provider).cuit, "REP-000004 guarda un CUIT.");
  // «Fallas: Ruido» deja REP-000001 y REP-000004; por cantidad, de mayor a menor, REP-000004 primero.
  const noise = partsAnswers.filter((answer) => answer.faults.includes("Ruido")).map((answer) => answer.number);
  assert.deepEqual(noise, ["REP-000001", "REP-000004"]);
  assert.deepEqual([...partsAnswers].sort((a, b) => Number(b.quantity) - Number(a.quantity)).map((answer) => answer.number), ["REP-000004", "REP-000003", "REP-000001", "REP-000002"]);
  assert.equal(new Set(partsProviders.map((provider) => provider.code)).size, partsProviders.length);
});

test("el .xlsx se lee del directorio central: textos compartidos y en línea, entidades, celdas vacías y la hoja por su relación", () => {
  const sheet = readXlsx(zipOf(workbookParts()));
  assert.equal(sheet.name, "Respuestas");
  assert.deepEqual(sheet.rows, [
    ["N°", "Fallas", "Cantidad", "Observaciones"],
    ["REP-000001", "Ruido; Pérdida de agua", "2"],
    ["REP-000002", "", "", "A & B — <ok>"],
  ]);
  const records = sheetRecords(sheet);
  assert.deepEqual(Object.keys(records), ["REP-000001", "REP-000002"]);
  assert.equal(records["REP-000001"].Observaciones, "", "La celda que falta, vacía.");
  assert.equal(records["REP-000002"].Fallas, "");
  assert.equal(unzip(zipOf(workbookParts())).get("_rels/.rels").toString("utf8").includes("xl/workbook.xml"), true, "Una parte guardada sin comprimir.");
});

test("el .xlsx de ClosedXML, con el prefijo «x:» en el libro, la hoja y los textos, se lee igual que el de Excel", () => {
  // Así cortó RES-01 en el E2E de la verificación de la E15 (2026-12-05): «El libro tiene una hoja», porque el back escribe
  // con ClosedXML `<x:sheet>`, `<x:row>`, `<x:c>`, `<x:v>`, `<x:si>` y `<x:t>`, y el lector buscaba los nombres sin prefijo.
  // Los tipos de contenido y las relaciones del paquete van sin prefijo también en ClosedXML.
  const closedXml = workbookParts().map(([name, text, options]) => [name, /^xl\/(?:workbook\.xml|sharedStrings\.xml|worksheets\/)/u.test(name)
    ? `\uFEFF${text.replace(/<(\/?)(?![?!])/gu, "<$1x:")}` : text, options]);
  assert.match(closedXml.find(([name]) => name === "xl/workbook.xml")[1], /<x:sheets><x:sheet name="Respuestas"/u);
  assert.match(closedXml.find(([name]) => name === "xl/worksheets/sheet1.xml")[1], /<x:row r="1" spans="1:4"><x:c r="A1" t="s"><x:v>0<\/x:v><\/x:c>/u);
  const sheet = readXlsx(zipOf(closedXml));
  assert.equal(sheet.name, "Respuestas");
  assert.deepEqual(sheet.rows, readXlsx(zipOf(workbookParts())).rows);
  assert.equal(sheetRecords(sheet)["REP-000001"].Fallas, "Ruido; Pérdida de agua");
});

test("un .xlsx al que le falta una parte o una relación no se da por bueno", () => {
  assert.deepEqual(xlsxProblems(unzip(zipOf(workbookParts()))), []);
  const withoutSheet = workbookParts().filter(([name]) => name !== "xl/worksheets/sheet1.xml");
  const problems = xlsxProblems(unzip(zipOf(withoutSheet)));
  assert.ok(problems.some((problem) => problem.includes("/xl/worksheets/sheet1.xml") && problem.includes("[Content_Types].xml")), problems.join(" "));
  assert.ok(problems.some((problem) => problem.includes("xl/_rels/workbook.xml.rels")), problems.join(" "));
  assert.throws(() => readXlsx(zipOf(withoutSheet)), /paquete/u);
  assert.deepEqual(xlsxProblems(unzip(zipOf(workbookParts().filter(([name]) => name !== "[Content_Types].xml")))), ["Falta [Content_Types].xml."]);
  assert.throws(() => unzip(Buffer.from("no es un zip")), /ZIP/u);
});

test("lo elegido de una fila: las etiquetas o el dato sellado de la opción", () => {
  const body = { items: [
    { displayNumber: "REP-000004", values: { p: { kind: "choices", choices: [{ label: "Aceros Rosario", fields: [{ key: "cuit", value: "30-70988123-4" }] }] } } },
    { displayNumber: "REP-000003", values: { p: { kind: "choices", choices: [{ label: "Aceros Rosario", fields: [] }] }, o: null } },
  ] };
  const rows = rowsByNumber(body);
  assert.deepEqual(chosen(rows["REP-000004"], "p"), ["Aceros Rosario"]);
  assert.equal(chosen(rows["REP-000004"], "p", "cuit"), "30-70988123-4");
  assert.equal(chosen(rows["REP-000003"], "p", "cuit"), null, "Sin el dato sellado.");
  assert.equal(chosen(rows["REP-000003"], "o"), null, "Sin respuesta.");
});

test("un paso que sigue a otro que no corrió dice cuál falta", async () => {
  const steps = respuestasSteps({ page: {}, platformPage: {}, width: 1440, env: {}, base: new URL("http://localtest.me:5192"), organization: "Org" });
  assert.deepEqual(Object.keys(steps), respuestasDefinitions.map((step) => step.id.slice("RES-".length)));
  await assert.rejects(steps["02"](), /Revisar las respuestas/u);
  await assert.rejects(steps["03"](), /Revisar las respuestas/u);
  await assert.rejects(steps["04"](), /Del campo a la planilla/u);
  await assert.rejects(steps["05"](), /Del campo a la planilla/u);
});

test("Respuestas no arranca sin el control de WhatsApp, las órdenes del entorno o las sesiones del recorrido", async () => {
  const base = new URL("http://localtest.me:5192");
  const session = { record: () => {}, login: () => {}, signOut: () => {}, owner: "duena@example.test", organization: "Org", operator: "op@example.test" };
  const env = { whatsapp: { begin: () => {} }, command: () => {} };
  await assert.rejects(runRespuestasJourney({ page: {}, platformPage: {}, base, width: 1440, env: {}, ...session }), /control de WhatsApp/u);
  await assert.rejects(runRespuestasJourney({ page: {}, platformPage: {}, base, width: 1440, env: { whatsapp: env.whatsapp }, ...session }), /órdenes del entorno/u);
  await assert.rejects(runRespuestasJourney({ page: {}, platformPage: {}, base, width: 768, env, ...session }), /1440 o a 390/u);
  await assert.rejects(runRespuestasJourney({ page: {}, platformPage: {}, base, width: 1440, env, ...session, operator: "" }), /operador/u);
});

/** Una pestaña de mentira que anota qué se hizo: entrar a /org, esperar la pantalla y pedir la API. */
function recordingPage({ outside = false } = {}) {
  const calls = [];
  const locator = () => ({ or: locator, filter: locator, first: locator, count: async () => (outside ? 1 : 0),
    waitFor: async () => { calls.push("espera la pantalla"); } });
  const page = { goto: async () => { calls.push("entra a /org"); }, getByRole: locator,
    evaluate: async () => { calls.push("pide /api/me"); return { status: 401, body: {} }; } };
  return { page, calls };
}

test("sin `login` (el E2E entra antes), el paso espera la pantalla privada antes de pedir /api/me", async () => {
  // Así cortó RES-01 en el E2E de la verificación de la E15 (2026-12-05): /api/me se pidió antes de que la pestaña recuperara
  // la sesión de empresa y respondió 401.
  const { page, calls } = recordingPage();
  const steps = respuestasSteps({ page, platformPage: {}, width: 1440, env: {}, base: new URL("http://localtest.me:5192"), organization: "Empresa E2E" });
  await assert.rejects(steps["01"](), /La sesión lee \/api\/me/u);
  assert.deepEqual(calls, ["entra a /org", "espera la pantalla", "pide /api/me"]);
  // Afuera y sin cómo volver a entrar, lo dice en vez de seguir sin sesión.
  const outside = recordingPage({ outside: true });
  const again = respuestasSteps({ page: outside.page, platformPage: {}, width: 1440, env: {}, base: new URL("http://localtest.me:5192"), organization: "Empresa E2E" });
  await assert.rejects(again["01"](), /no sabe volver a entrar/u);
  assert.deepEqual(outside.calls, ["entra a /org", "espera la pantalla"]);
});

test("una pregunta sin respuesta se ve en la respuesta como su control vacío, no con «Sin respuesta»", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const field = (label, value) => `<div role="group" aria-labelledby="l-${label}"><span><span id="l-${label}">${label}</span></span>`
      + `<div data-slot="read-only-field"><span>${value}</span></div></div>`;
    // Como RecordValues.tsx y los tableros FRM-Respuesta y M-FRM-Respuesta: el rótulo arriba y el recuadro vacío.
    await page.setContent(`<section>${field("Repuesto", "Bomba de agua")}${field("Observaciones", "")}</section>`);
    await expectEmptyAnswer(page, "Observaciones");
    await assert.rejects(expectEmptyAnswer(page, "Repuesto"), /deja su control vacío/u);
    await page.setContent(`<section>${field("Observaciones", "Sin respuesta")}</section>`);
    await assert.rejects(expectEmptyAnswer(page, "Observaciones"), /dice «Sin respuesta»/u);
  } finally { await browser.close(); }
});

test("«Revisar las respuestas» espera «Sin respuesta» solo en la celda de la planilla y el control vacío en la respuesta", () => {
  const review = respuestasDefinitions.find((step) => step.id === "RES-01").expected;
  assert.match(review, /celda de «Observaciones» dice «Sin respuesta»/u);
  assert.match(review, /deja vacío el control de «Observaciones»/u);
  assert.doesNotMatch(review, /muestra «Sin respuesta»/u);
});

test("«Volver a las respuestas» en la misma pestaña no espera otra búsqueda; en otra pestaña devuelve la que hace", async () => {
  // Así cortó RES-01 en la verificación de la E15 (2026-12-05): la planilla volvió bien con lo que ya tenía, sin buscar otra
  // vez, y el paso esperó 30 s un POST /search que no iba a llegar.
  const form = { id: "f1" };
  const origin = "http://respuestas.localhost";
  const planilla = `${origin}${recordsRoute(form.id)}`;
  const record = `${planilla}/r1`;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    let searchOnLoad = false;
    await page.route(`${origin}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith("/search")) return route.fulfill({ json: { items: [{ displayNumber: "REP-000001" }] } });
      if (pathname === recordsRoute(form.id)) {
        const search = searchOnLoad
          ? `<script>fetch("/api/organization/forms/${form.id}/records/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sortFieldId: "q1" }) });</script>`
          : "";
        return route.fulfill({ contentType: "text/html", body: `<main><h1>Respuestas</h1>${search}</main>` });
      }
      return route.fulfill({ contentType: "text/html", body: `<main><a href="${recordsRoute(form.id)}">Volver a las respuestas</a></main>` });
    });
    await page.goto(record);
    const started = Date.now();
    assert.equal(await backToRecords(page, form), undefined);
    assert.equal(page.url(), planilla);
    assert.ok(Date.now() - started < 10_000, "Vuelve sin esperar una búsqueda que no llega.");

    searchOnLoad = true;
    await page.goto(record);
    const back = await backToRecords(page, form, { search: true });
    assert.equal(back.request.sortFieldId, "q1");
    assert.deepEqual(back.body.items.map((row) => row.displayNumber), ["REP-000001"]);
  } finally { await browser.close(); }
});

test("«Limpiar todo» espera las filas sin filtro y que se vaya el chip, sin esperar otra búsqueda", async () => {
  // Así cortó RES-01 en el E2E de la verificación de la E15 (2026-12-06): «Limpiar todo» volvió a la búsqueda sin filtros del
  // principio, todavía fresca, y la planilla la sacó de la caché sin pedirla otra vez; el paso esperó 30 s un POST /search.
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.setContent(`<main><span>Fallas: Ruido</span><button type="button">Limpiar todo</button><p id="rows">REP-000001</p></main>
      <script>document.querySelector("button").addEventListener("click", () => setTimeout(() => {
        document.querySelector("span").remove(); document.querySelector("#rows").textContent = "REP-000002 REP-000001"; }, 200));</script>`);
    const started = Date.now();
    await clearFilters(page, ["REP-000002", "REP-000001"], { phone: true, chips: ["Fallas: Ruido"] });
    assert.ok(Date.now() - started < 10_000, "Vuelve sin esperar una búsqueda que no llega.");
    assert.deepEqual(requests, [], "La planilla volvió sin pedir nada.");
    // Si el chip queda, lo dice.
    await page.setContent("<main><span>Fallas: Ruido</span><button type=\"button\">Limpiar todo</button><p>REP-000002 REP-000001</p></main>");
    await assert.rejects(clearFilters(page, ["REP-000002", "REP-000001"], { phone: true, chips: ["Fallas: Ruido"] }), /Sin el chip «Fallas: Ruido»/u);
  } finally { await browser.close(); }
});
