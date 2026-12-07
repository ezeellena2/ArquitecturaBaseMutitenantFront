import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { reportesDefinitions, reportesPhones } from "./recorrido-usuario-reportes.mjs";
import {
  memberPermissions, reportesDependencies, reportesE2ECases, reportesE2EOrganization, reportesE2ESteps, reportesNames, runReportesRealE2E,
  validateReportesCases,
} from "./test-e2e-real-reportes.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const back = path.resolve(root, "..", "ArquitecturaBaseMutitenant");

test("el E2E de los reportes son los tres casos de la verificación, el primero el paso del recorrido", () => {
  assert.deepEqual(reportesE2ECases.map(([id]) => id), [...reportesDefinitions.map((step) => step.id), "REP-02", "REP-03"]);
  const titles = reportesE2ECases.map(([, title]) => title).join(" ");
  // La sección de la verificación: con los dos permisos, pide chats por equipo, ve la tarjeta y descarga; sin ellos no lo ve en
  // el catálogo; el de la organización A pedido desde la B da 404.
  for (const text of ["whatsapp.customers y whatsapp.internal", "chats por equipo", "ve la tarjeta", "el Excel y el CSV", "sin esos permisos",
    "en el catálogo", "organización A", "desde la B, da 404"])
    assert.ok(titles.includes(text), text);
  const steps = reportesE2ESteps({ page: {}, platformPage: {}, browser: {}, env: { command: async () => ({}) }, tag: "ab12" });
  assert.deepEqual(Object.keys(steps).filter((key) => key.startsWith("REP-")), reportesE2ECases.map(([id]) => id));
  assert.equal(reportesE2EOrganization, "Empresa E2E");
  assert.notEqual(reportesPhones.e2e, reportesPhones[1440]);
});

test("la persona del caso 02 usa el asistente y ve usuarios, sin las bandejas de WhatsApp", () => {
  assert.deepEqual([...memberPermissions], ["assistant.use", "users.read"]);
  assert.ok(!memberPermissions.some((permission) => permission.startsWith("whatsapp.")));
});

test("los correos de la corrida son sintéticos y la Dueña de la B pasa el filtro del preparador", () => {
  const names = reportesNames("ab12cd");
  assert.match(names.member, /@example\.test$/u);
  const command = readFileSync(path.join(back, "tools", "ArquitecturaBaseMultitenant.RealE2ESetup", "ReportsCommand.cs"), "utf8");
  const pattern = command.match(/GeneratedRegex\(@"([^"]+)"\)/u)?.[1];
  assert.ok(pattern, "El preparador filtra los correos de la orden «reports».");
  assert.match(names.otherOwner, new RegExp(pattern, "u"));
  assert.ok(names.otherOrganization.length <= 60);
  assert.throws(() => reportesNames("NO VALE"), /marca/u);
});

test("cada caso corre después del que deja el reporte de la Dueña", () => {
  validateReportesCases(reportesE2ECases.map(([id]) => id));
  validateReportesCases(["REP-01"]);
  validateReportesCases(["REP-01", "REP-03"]);
  for (const cases of [[], ["REP-04"], ["REP-01", "REP-01"], ["REP-02"], ["REP-03", "REP-01"]])
    assert.throws(() => validateReportesCases(cases), undefined, JSON.stringify(cases));
  for (const [id, needs] of Object.entries(reportesDependencies))
    for (const needed of needs) assert.ok(reportesE2ECases.findIndex(([known]) => known === needed) < reportesE2ECases.findIndex(([known]) => known === id), id);
});

test("un caso que sigue al primero sin que haya corrido dice cuál falta", async () => {
  const steps = reportesE2ESteps({ page: {}, platformPage: {}, browser: {}, env: { command: async () => ({}) }, tag: "ab12" });
  await assert.rejects(steps["REP-02"](), /REP-01/u);
  await assert.rejects(steps["REP-03"](), /REP-01/u);
});

test("casos inválidos no levantan el entorno, y el E2E entero lo engancha", async () => {
  await assert.rejects(runReportesRealE2E({ cases: ["REP-02"] }), /REP-01/u);
  await assert.rejects(runReportesRealE2E({ cases: [] }), /inválidos/u);
  const main = readFileSync(path.join(root, "scripts", "test-e2e-real.test.mjs"), "utf8");
  assert.ok(main.includes('import { runReportesRealE2E } from "./test-e2e-real-reportes.mjs";'));
  assert.ok(main.includes("await runReportesRealE2E({ build: false });"));
});

// Sin el aviso aceptado, el back contesta 400 Assistant.Notice.AcceptanceRequired antes de buscar el reporte (no revela si
// existe): quien lee un reporte por la API, la persona del 02 o la Dueña de la B, acepta el aviso antes, o el 404 nunca llega.
test("quien lee el reporte por su id acepta antes el aviso del asistente", () => {
  const source = readFileSync(path.join(root, "scripts", "test-e2e-real-reportes.mjs"), "utf8");
  for (const [id, who] of [["REP-02", "member"], ["REP-03", "other"]]) {
    const start = source.indexOf(`"${id}": async () => {`);
    assert.ok(start >= 0, id);
    const block = source.slice(start, source.indexOf("\n    },\n", start));
    const accepted = block.indexOf(`await acceptAssistantNoticeFromHome(${who});`);
    const read = block.indexOf(`assistantApi(${who}, { route: \`\${reportsApi}/\${id}\` })`);
    assert.ok(read > 0, `${id} lee el reporte por su id.`);
    assert.ok(accepted > 0 && accepted < read, `${id} acepta el aviso antes de leer el reporte.`);
  }
});
