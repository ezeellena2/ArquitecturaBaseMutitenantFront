import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { createAssistantControl } from "./assistant-real-control.mjs";
import { acceptAssistantNoticeFromHome, assistantApi, assistantHomeRoute, assistantLogin } from "./assistant-real-ui.mjs";
import { askAssistant, startConversation } from "./recorrido-usuario-acciones.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import {
  chatsByTeam, datasetsMessage, datasetsOf, datasetsPrefix, noDatasetsReply, notReportedReply, reportesPhones, reportesSteps, reportMessage, reportsApi,
} from "./recorrido-usuario-reportes.mjs";
import { plainTextBody } from "./test-e2e-real-mail.mjs";

/**
 * E2E real de los reportes del asistente (verificación de la etapa catalogo-y-reportes, KAN-335), a 1440, con el front, la
 * sesión, la base, el correo aislado y el canal de prueba de WhatsApp reales y el modelo falso, que pide el reporte con
 * `[E2E:report]` y dice la lista precargada de datasets con `[E2E:datasets]` (ReportScenario del preparador). En la
 * organización de la preparación E7: la Dueña pide los chats por equipo, ve la tarjeta y descarga el Excel y el CSV (el paso
 * del recorrido); una persona sin `whatsapp.customers` ni `whatsapp.internal` no tiene el dataset en su catálogo ni puede
 * leer el reporte de la Dueña; y la Dueña de otra organización (la orden «reports» del preparador) pide ese reporte por su id
 * y recibe 404. La corrida con un modelo real va a mano.
 */
export const reportesE2ECases = [
  ["REP-01", "La Dueña, con whatsapp.customers y whatsapp.internal, pide un reporte de chats por equipo, ve la tarjeta y descarga el Excel y el CSV"],
  ["REP-02", "Una persona sin esos permisos no tiene los chats de WhatsApp en el catálogo, no le sale el reporte y no lee el de la Dueña"],
  ["REP-03", "El reporte de la organización A, pedido por su id desde la B, da 404"],
];

/** Lo que cada caso necesita que haya corrido antes, en la misma corrida: el reporte de la Dueña. */
export const reportesDependencies = Object.freeze({ "REP-02": ["REP-01"], "REP-03": ["REP-01"] });

export function validateReportesCases(cases) {
  assert.ok(Array.isArray(cases) && cases.length > 0 && cases.every((id) => reportesE2ECases.some(([known]) => known === id))
    && new Set(cases).size === cases.length, "Casos de los reportes inválidos.");
  for (const [index, id] of cases.entries())
    for (const needed of reportesDependencies[id] ?? [])
      assert.ok(cases.slice(0, index).includes(needed), `${id} sigue a ${needed}, en la misma corrida.`);
}

/** El operador de Plataforma que prende WhatsApp (el del asistente real a 1440). */
const operatorEmail = "e2e-a1-operator@example.test";
/** La organización de la preparación E7 (E7Preparation.cs). */
export const reportesE2EOrganization = "Empresa E2E";
/** Los permisos del rol de la persona: usa el asistente y ve usuarios (members@1), sin las bandejas de WhatsApp. */
export const memberPermissions = Object.freeze(["assistant.use", "users.read"]);

/** Los nombres de una corrida: con su marca, así nada choca con otra en la misma base. */
export function reportesNames(tag) {
  assert.match(String(tag ?? ""), /^[a-z0-9]{2,8}$/u, "La marca de la corrida es corta.");
  return { role: `Consulta sin WhatsApp ${tag}`, member: `e2e-rep-persona-${tag}@example.test`, otherOwner: `e2e-rep-duena-b-${tag}@example.test`,
    otherOrganization: `Organización B ${tag}` };
}

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Lo que la IA dijo la última vez, entre las respuestas que empiezan con `prefix` o son `exact`. */
async function lastReply(page, prefix, exact) {
  const replies = page.getByText(new RegExp(`^(?:${prefix.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}.+|${exact.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")})$`, "u"));
  await replies.last().waitFor({ timeout: 60_000 });
  return (await replies.last().textContent()).trim();
}

/** Pregunta qué datasets tiene el turno y devuelve sus claves con versión. */
async function askDatasets(page) {
  await startConversation(page);
  await page.getByRole("textbox", { name: "Tu consulta", exact: true }).fill(datasetsMessage);
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  return datasetsOf(await lastReply(page, datasetsPrefix, noDatasetsReply));
}

/**
 * Invita a la persona con un rol sin las bandejas de WhatsApp y la hace aceptar en otro contexto, con su propia sesión;
 * devuelve su pestaña.
 */
async function inviteMember(page, browser, env, names) {
  const role = await assistantApi(page, { route: "/api/roles", method: "POST", key: randomUUID(),
    body: { name: names.role, description: null, scope: "Organization", companyId: null, permissions: [...memberPermissions] } });
  assert.equal(role.status, 201, `Crear el rol respondió ${role.status}.`);
  const before = new Set(await env.files());
  const invited = await assistantApi(page, { route: "/api/users/invitations", method: "POST", key: randomUUID(),
    body: { email: names.member, roleIds: [role.body], companies: [] } });
  assert.equal(invited.status, 201, `Invitar respondió ${invited.status}.`);
  let link;
  for (const deadline = Date.now() + 60_000; !link && Date.now() < deadline;) {
    link = (await env.messages(names.member, before)).map(({ body }) => plainTextBody(body)?.match(/https:\/\/[^\s]+\/invitacion#[A-Za-z0-9_-]+/u)?.[0]).find(Boolean);
    if (!link) await pause(250);
  }
  assert.ok(link, "La invitación llegó al correo aislado.");
  const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
  const member = await context.newPage();
  member.setDefaultTimeout(30_000);
  await member.goto(link);
  await member.getByRole("button", { name: "Aceptar invitación", exact: true }).click();
  await member.getByRole("heading", { name: /^Te sumaste a /u }).filter({ visible: true }).first().waitFor();
  await member.getByRole("button", { name: "Más tarde", exact: true }).click({ timeout: 5_000 }).catch(() => {});
  await member.waitForURL((current) => current.pathname.startsWith("/org"));
  return { member, context };
}

/** Los pasos del recorrido con el escenario y el teléfono del E2E, y los dos casos de quién no ve el reporte. */
export function reportesE2ESteps({ page, platformPage, browser, env, tag }) {
  const names = reportesNames(tag);
  // La Dueña ya entró (sin `login`, los pasos no vuelven a pedir el ingreso).
  const steps = reportesSteps({ page, platformPage, width: 1440, env, base: baseUrl, owner: env.businessEmail, operator: operatorEmail,
    organization: reportesE2EOrganization }, { scenario: `rep-e2e-${tag}`, customer: reportesPhones.e2e });
  const control = createAssistantControl(env.command);
  const reportId = () => {
    const id = steps.state().reportId;
    assert.ok(id, "Este caso sigue a REP-01, que deja el reporte de la Dueña.");
    return id;
  };
  const opened = [];
  return {
    async close() { for (const context of opened) await context.close(); },
    "REP-01": async () => {
      const result = await steps["01"]();
      // La Dueña sí tiene el dataset de chats en su catálogo.
      await page.goto(new URL(assistantHomeRoute("business", 1440), baseUrl).href);
      const owned = await askDatasets(page);
      assert.ok(owned.includes(chatsByTeam.dataset), `El catálogo de la Dueña tiene ${chatsByTeam.dataset}.`);
      return `${result} Su catálogo: ${owned.join(", ")}.`;
    },
    "REP-02": async () => {
      const id = reportId();
      const { member, context } = await inviteMember(page, browser, env, names);
      opened.push(context);
      await control("prepare", { email: names.member, access: "business" });
      await member.goto(new URL(assistantHomeRoute("business", 1440), baseUrl).href);
      await acceptAssistantNoticeFromHome(member);
      const listed = await askDatasets(member);
      assert.ok(listed.includes("members@1"), "Con users.read, la persona tiene el dataset de miembros.");
      assert.ok(!listed.includes(chatsByTeam.dataset), `Sin las bandejas de WhatsApp, ${chatsByTeam.dataset} no está en su catálogo.`);
      // Si lo pide igual, la herramienta lo rechaza como un dataset que no existe y no queda tarjeta.
      await startConversation(member);
      await askAssistant(member, reportMessage(chatsByTeam.dataset, chatsByTeam.query), notReportedReply);
      assert.equal(await member.getByRole("group", { name: /^Reporte(?:: .+)?$/u }).count(), 0, "No queda tarjeta de reporte.");
      // El reporte de la Dueña es de otra persona: 404, también para descargarlo.
      const read = await assistantApi(member, { route: `${reportsApi}/${id}` });
      assert.deepEqual({ status: read.status, code: read.code }, { status: 404, code: "Assistant.Report.NotFound" }, "El reporte de otra persona no se lee.");
      const exported = await assistantApi(member, { route: `${reportsApi}/${id}/export`, method: "POST", body: { format: "csv" } });
      assert.equal(exported.status, 404, "El reporte de otra persona no se descarga.");
      return `Su catálogo (${listed.join(", ")}) no tiene ${chatsByTeam.dataset}; pedirlo contestó «${notReportedReply}» sin tarjeta, y el reporte de la Dueña dio 404 al leerlo y al descargarlo.`;
    },
    "REP-03": async () => {
      const id = reportId();
      const created = await env.command("reports", { kind: "secondOrganization", email: names.otherOwner, name: names.otherOrganization });
      assert.match(String(created?.tenantId ?? ""), /^[0-9a-f-]{36}$/iu, "El preparador creó la organización B.");
      const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
      opened.push(context);
      const other = await context.newPage();
      other.setDefaultTimeout(30_000);
      await other.goto(new URL("/alive", baseUrl).href);
      await assistantLogin(other, env, baseUrl, names.otherOwner, "business");
      // El asistente prendido en la B, así el 404 es del reporte y no del módulo.
      await control("prepare", { email: names.otherOwner, access: "business" });
      // Sin aceptar el aviso, el back contesta 400 AcceptanceRequired antes de buscar el reporte.
      await other.goto(new URL(assistantHomeRoute("business", 1440), baseUrl).href);
      await acceptAssistantNoticeFromHome(other);
      const me = await assistantApi(other, { route: "/api/me" });
      assert.equal(me.body?.activeTenantId, created.tenantId, "La Dueña de la B está en la B.");
      const read = await assistantApi(other, { route: `${reportsApi}/${id}` });
      assert.deepEqual({ status: read.status, code: read.code }, { status: 404, code: "Assistant.Report.NotFound" }, "El reporte de la A no se lee desde la B.");
      const exported = await assistantApi(other, { route: `${reportsApi}/${id}/export`, method: "POST", body: { format: "xlsx" } });
      assert.equal(exported.status, 404, "El reporte de la A no se descarga desde la B.");
      return "Desde la organización B, leer y descargar el reporte de la A por su id dio 404 Assistant.Report.NotFound.";
    },
  };
}

/** Corre los casos pedidos en la organización de la preparación E7 del entorno aislado, a 1440. */
export async function runReportesRealE2E({ build = false, cases = reportesE2ECases.map(([id]) => id) } = {}) {
  validateReportesCases(cases);
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } });
    let steps;
    try {
      const page = await context.newPage();
      const platformPage = await context.newPage();
      page.setDefaultTimeout(30_000); platformPage.setDefaultTimeout(30_000);
      await page.goto(new URL("/alive", baseUrl).href);
      await assistantLogin(page, env, baseUrl, env.businessEmail, "business");
      await assistantLogin(platformPage, env, baseUrl, operatorEmail, "platform");
      steps = reportesE2ESteps({ page, platformPage, browser, env, tag: Date.now().toString(36).slice(-6) });
      for (const id of cases) {
        const result = await steps[id]();
        process.stdout.write(`CHECK OK ${id} ${result}\n`);
      }
    } finally { await steps?.close(); await context.close(); }
  } finally {
    await browser?.close();
    await env.stop();
  }
}
