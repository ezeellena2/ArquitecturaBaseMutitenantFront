import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { cicloDeVidaPhones } from "./recorrido-usuario-ciclo-de-vida.mjs";
import { datosPersonasPhones } from "./recorrido-usuario-datos-personas.mjs";
import { formulariosPhones } from "./recorrido-usuario-formularios.mjs";
import {
  chatsByTeam, chatsByTeamColumns, checkDownload, datasetsMessage, datasetsOf, datasetsPrefix, noDatasetsReply, notReportedReply, reportedReply,
  reportesDefinitions, reportesManualChecks, reportesPhones, reportesSteps, reportIdOf, reportMarker, reportMessage, runReportesJourney, totalOf,
} from "./recorrido-usuario-reportes.mjs";
import { respuestasPhones } from "./recorrido-usuario-respuestas.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const back = path.resolve(root, "..", "ArquitecturaBaseMutitenant");
const assistant = JSON.parse(readFileSync(path.join(root, "src", "modules", "assistant", "locales", "es", "assistant.json"), "utf8"));
const id = "0192f3a4-5b6c-7d8e-9f01-23456789abcd";

test("los reportes tienen el paso de la verificación, en el acceso Empresa, y el proveedor real va a mano", () => {
  assert.deepEqual(reportesDefinitions.map((step) => step.id), ["REP-01"]);
  const [step] = reportesDefinitions;
  assert.equal(step.title, "Reportes · Pedir un reporte y descargarlo");
  for (const text of ["chats de WhatsApp por equipo", "«Excel»", "«CSV»", "«N de M filas»", reportedReply])
    assert.ok(step.expected.includes(text), text);
  assert.equal(reportesManualChecks.length, 1);
  assert.match(reportesManualChecks[0], /^Proveedor real .*visto bueno.*sin suites del back.*cuatro reportes/u);
});

test("los textos que espera el paso son los de la tarjeta y los del modelo falso del preparador", () => {
  const card = assistant.reportCard;
  assert.equal(card.name, "Reporte");
  assert.equal(card.downloadXlsx, "Descargar Excel");
  assert.equal(card.downloadCsv, "Descargar CSV");
  assert.equal(card.total_other, "{{total}} filas");
  assert.equal(card.partial_other, "{{shown}} de {{total}} filas");
  const scenario = readFileSync(path.join(back, "tools", "ArquitecturaBaseMultitenant.RealE2ESetup", "ReportScenario.cs"), "utf8");
  for (const [name, value] of [["ReportMarker", reportMarker], ["Reported", reportedReply], ["NotReported", notReportedReply],
    ["DatasetsPrefix", datasetsPrefix], ["NoDatasets", noDatasetsReply], ["DatasetsMarker", datasetsMessage.split(" ")[0]]])
    assert.ok(scenario.includes(`internal const string ${name} = "${value}";`), name);
  const columns = readFileSync(path.join(back, "src", "ArquitecturaBaseMultitenant.Application", "Modules", "WhatsApp", "Resources", "WhatsAppTexts.resx"), "utf8");
  for (const [key, label] of [["team", chatsByTeamColumns[0]], ["count", chatsByTeamColumns[1]]])
    assert.match(columns, new RegExp(`name="Report\\.whatsapp_chats@1\\.Column\\.${key}"[^>]*>\\s*<value>${label}</value>`, "u"), key);
});

test("el escenario del reporte lleva el dataset con su versión y la consulta, y nada más", () => {
  const message = reportMessage(chatsByTeam.dataset, chatsByTeam.query);
  assert.ok(message.startsWith(`${reportMarker} `));
  assert.deepEqual(JSON.parse(message.slice(reportMarker.length + 1)),
    { dataset: "whatsapp_chats@1", query: { groupBy: [{ dimension: "team" }], metrics: [{ key: "count" }] } });
  assert.throws(() => reportMessage("whatsapp_chats", chatsByTeam.query), /versión/u);
  assert.throws(() => reportMessage("whatsapp_chats@1", []), /objeto/u);
  assert.throws(() => reportMessage("whatsapp_chats@1", { rows: 5 }), /filtros/u);
});

test("la lista de datasets que dice el modelo falso se lee con sus claves", () => {
  assert.deepEqual(datasetsOf(`${datasetsPrefix}members@1, whatsapp_chats@1`), ["members@1", "whatsapp_chats@1"]);
  assert.deepEqual(datasetsOf(noDatasetsReply), []);
  assert.throws(() => datasetsOf(reportedReply), /lista de datasets/u);
  assert.match(datasetsMessage, /^\[E2E:datasets\] /u);
});

test("el id del reporte sale de su lectura, y no de la descarga ni de otra ruta", () => {
  assert.equal(reportIdOf(`https://localtest.me:5174/api/organization/assistant/reports/${id}`), id);
  assert.equal(reportIdOf(`https://localtest.me:5174/api/organization/assistant/reports/${id}/export`), null);
  assert.equal(reportIdOf("https://localtest.me:5174/api/organization/assistant/reports/no-es-un-id"), null);
  assert.equal(reportIdOf(`https://localtest.me:5174/api/organization/assistant/proposals/${id}`), null);
});

test("el total de filas se lee como número, con el separador de miles de es-AR", () => {
  assert.equal(totalOf("1 fila"), 1);
  assert.equal(totalOf("7 de 128 filas"), 128);
  assert.equal(totalOf("10.000 filas"), 10_000);
  assert.throws(() => totalOf("Cargando el reporte…"), /cuántas filas/u);
});

test("una descarga se llama como su dataset y su fecha, el Excel es un paquete y el CSV lleva BOM y «;»", () => {
  checkDownload("xlsx", "whatsapp_chats-2026-12-07.xlsx", Buffer.from([0x50, 0x4b, 3, 4]));
  const csv = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("Equipo;Cantidad\r\n;1\r\n", "utf8")]);
  checkDownload("csv", "whatsapp_chats-2026-12-07.csv", csv);
  assert.throws(() => checkDownload("xlsx", "reporte.xlsx", Buffer.from([0x50, 0x4b])), /dataset y su fecha/u);
  assert.throws(() => checkDownload("xlsx", "whatsapp_chats-2026-12-07.xlsx", Buffer.from("Equipo")), /paquete/u);
  assert.throws(() => checkDownload("csv", "whatsapp_chats-2026-12-07.csv", Buffer.from("Equipo;Cantidad\r\n")), /BOM/u);
  assert.throws(() => checkDownload("csv", "whatsapp_chats-2026-12-07.csv", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("Equipo,Cantidad\r\n")])), /«;»/u);
  assert.throws(() => checkDownload("pdf", "whatsapp_chats-2026-12-07.pdf", Buffer.alloc(0)), /Excel o CSV/u);
});

test("los teléfonos de los reportes son de la fixture y no los usa otra etapa", () => {
  const others = [cicloDeVidaPhones, datosPersonasPhones, formulariosPhones, respuestasPhones].flatMap((phones) => Object.values(phones));
  for (const phone of Object.values(reportesPhones)) {
    assert.match(phone, /^\+54911345678\d{2}$/u);
    assert.ok(!others.includes(phone), phone);
  }
  assert.equal(new Set(Object.values(reportesPhones)).size, 3);
});

test("el paso tiene su función y la corrida exige el contexto del recorrido", async () => {
  const steps = reportesSteps({ page: {}, platformPage: {}, width: 1440, env: { command: async () => ({}) }, base: new URL("https://localtest.me:5174"), organization: "Org" });
  assert.equal(typeof steps["01"], "function");
  assert.deepEqual(steps.state(), { tenantId: null, reportId: null, total: null });
  await assert.rejects(runReportesJourney({}), /pestaña de la organización/u);
  await assert.rejects(runReportesJourney({ page: {}, platformPage: {}, base: new URL("https://localtest.me:5174"), env: {} }), /control de WhatsApp/u);
  await assert.rejects(runReportesJourney({ page: {}, platformPage: {}, base: new URL("https://localtest.me:5174"), width: 800,
    env: { whatsapp: { begin() {} }, command() {} } }), /1440 o a 390/u);
});
