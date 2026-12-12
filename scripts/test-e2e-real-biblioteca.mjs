import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { assistantLogin } from "./assistant-real-ui.mjs";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { baseUrl, createEnvironment } from "./recorrido-usuario-entorno.mjs";
import { formsApi, formulariosPhones, publishForm } from "./recorrido-usuario-formularios.mjs";
import { catalogsApi, enableModule, formsModuleName, sessionOf } from "./recorrido-usuario-forms.mjs";

export const platformTemplateApi = "/api/platform/forms/templates";
export const platformCategoryApi = "/api/platform/forms/template-categories";
export const libraryApi = formsApi + "/templates";
export const supervisorName = "Supervisor de visitas";
const operatorEmail = "e2e-a1-operator@example.test";
const siteLabel = "Sucursal de la visita";
const extraField = { key: "barrio", name: "Barrio", value: "Centro" };

export function visitTemplateDraft(draft) {
  const fieldId = randomUUID();
  const catalogRef = randomUUID();
  const extraId = randomUUID();
  return {
    ...draft, format: 1, audience: "Employees", suggestedPrefix: "VIS", submitLabel: "Enviar visita",
    description: "Dejá constancia de una visita y pedí su aprobación.",
    questions: [{ fieldId, type: "Choice", label: siteLabel, required: true, catalogRef }],
    catalogs: [{ catalogRef, name: "Sucursales para visitas", source: "Manual", valueType: "Text",
      fields: [{ id: extraId, key: extraField.key, name: extraField.name, type: "Text", role: "Data", required: true, unique: false }],
      items: [{ code: "NOR", text: "Sucursal norte", fields: { [extraId]: extraField.value } }] }],
    rules: [
      { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleHint: supervisorName }] },
      { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" }] },
    ],
    pdfDesign: { name: "Comprobante de visita", style: "Classic", includeOrganizationHeader: true,
      sections: [{ title: "Datos de la visita", fieldIds: [fieldId] }], includePhotos: false, includeApprover: true, signatures: [] },
  };
}

export function createVisitCategory(platform, name) {
  return cargarWebApi(platform, platformCategoryApi, {
    method: "POST", key: randomUUID(), body: { name, reason: "Categoría para verificar la biblioteca" },
  }, 201);
}

export async function putVisitDraft(platform, template, draft) {
  const { version } = await cargarWebApi(platform, `${platformTemplateApi}/${template.id}/draft`, { method: "PUT",
    body: { draft, categoryId: template.category.id, version: template.version } });
  return { ...template, draft, version };
}

async function publishVisitTemplate(platform, template) {
  const path = `${platformTemplateApi}/${template.id}`;
  const check = await cargarWebApi(platform, `${path}/publication-checks`, { method: "POST" });
  assert.deepEqual(check.issues, []);
  assert.equal(check.canPublish, true);
  assert.equal(check.nextVersionNumber, 1);
  await cargarWebApi(platform, `${path}/publish`, { method: "POST",
    body: { version: template.version, reason: "Publicar el modelo de visita que se verificó" } });
  const published = await cargarWebApi(platform, path);
  assert.equal(published.publishedVersion.number, 1);
  assert.equal(published.state, "Published");
  return published;
}

async function copyTemplate(owner, templateId, name) {
  const path = `${libraryApi}/${templateId}`;
  const proposal = await cargarWebApi(owner, `${path}/use-proposal`);
  const copy = await cargarWebApi(owner, `${path}/use`, { method: "POST", key: randomUUID(), body: { name, prefix: proposal.prefix } }, 201);
  assert.equal(copy.activeVersion, null);
  assert.equal(copy.appOnly ?? false, false);
  return copy;
}

async function checkCatalogAndPdf(owner, draft, copy) {
  const question = copy.questions.find(({ label }) => label === siteLabel);
  assert.ok(question?.catalogId);
  const templateQuestion = draft.questions[0];
  assert.equal(question.fieldId, templateQuestion.fieldId);
  assert.notEqual(question.catalogId, templateQuestion.catalogRef);
  const path = `${catalogsApi}/${question.catalogId}`;
  const catalog = await cargarWebApi(owner, path);
  const field = catalog.fields.find(({ key }) => key === extraField.key);
  assert.equal(field?.name, extraField.name);
  const { items } = await cargarWebApi(owner, `${path}/items`);
  assert.equal(items[0].position, 1);
  assert.equal(items[0].fields[field.id], extraField.value);
  const pdf = await cargarWebApi(owner, `${formsApi}/${copy.id}/pdf-design`);
  assert.equal(pdf.revision, 1);
  assert.deepEqual(pdf.design.sections[0].fieldIds, [question.fieldId]);
}

async function saveSuggestedRules(owner, id) {
  const path = `${formsApi}/${id}/rules`;
  const rules = await cargarWebApi(owner, path);
  assert.equal(rules.revision, 0);
  assert.equal(rules.suggestedRules[0].actions[0].roleHint, supervisorName);
  assert.equal(rules.suggestedRules[0].actions[0].roleId ?? null, null);
  const roles = await createActionRoles(owner, [[supervisorName, ["formapprovals.decide"]]]);
  const saved = await cargarWebApi(owner, path, { method: "PUT", body: { revision: 0, rules: [
    { event: "Received", conditions: [], actions: [{ kind: "RequestApproval", roleId: roles[supervisorName] }] },
    { event: "Approved", conditions: [], actions: [{ kind: "BuildPdf" }] },
  ] } });
  assert.equal(saved.revision, 1);
  assert.equal(saved.suggestedRules ?? null, null);
}

async function prepareOtherOrganization(env, browser, platform, options) {
  const email = `e2e-biblioteca-${randomUUID()}@example.test`;
  const created = await env.command("reports", { kind: "secondOrganization", email, name: "Otra organización de visitas" });
  const other = await browser.newPage(options);
  other.setDefaultTimeout(30_000);
  await other.goto(new URL("/alive", baseUrl).href);
  await assistantLogin(other, env, baseUrl, email, "business");
  assert.equal((await sessionOf(other)).tenantId, created.tenantId);
  await enableModule(platform, baseUrl, created.tenantId, formsModuleName, "Probar copias aisladas", operatorEmail);
  return other;
}

/** Prueba los dos alcances en PostgreSQL y publica el formulario contra el canal de prueba aislado. */
export async function runBibliotecaRealE2E({ build = false } = {}) {
  const env = await createEnvironment({ build });
  let browser;
  try {
    await env.command("platform", { kind: "prepare" });
    browser = await chromium.launch({ headless: true });
    const options = { ignoreHTTPSErrors: true, locale: "es-AR", viewport: { width: 1440, height: 900 } };
    const owner = await browser.newPage(options);
    const platform = await browser.newPage(options);
    for (const page of [owner, platform]) page.setDefaultTimeout(30_000);
    await owner.goto(new URL("/alive", baseUrl).href);
    await assistantLogin(owner, env, baseUrl, env.businessEmail, "business");
    await assistantLogin(platform, env, baseUrl, operatorEmail, "platform");
    const { tenantId } = await sessionOf(owner);
    await enableModule(platform, baseUrl, tenantId, formsModuleName, "Probar el uso de plantillas", operatorEmail);
    await enableModule(platform, baseUrl, tenantId, "WhatsApp", "Probar la publicación en el canal aislado", operatorEmail);
    const channel = await env.whatsapp.begin("e22-biblioteca", formulariosPhones.e2e);
    assert.equal(typeof (await channel("orgNumber", { tenantId })).numberId, "string");

    const category = await createVisitCategory(platform, "Visitas comerciales");
    const created = await cargarWebApi(platform, platformTemplateApi, { method: "POST", key: randomUUID(),
      body: { name: "Visita a cliente", categoryId: category.id } }, 201);
    const draft = visitTemplateDraft(created.draft);
    const template = await publishVisitTemplate(platform, await putVisitDraft(platform, created, draft));
    const platformPath = `${platformTemplateApi}/${template.id}`;
    const libraryPath = `${libraryApi}/${template.id}`;

    const first = await copyTemplate(owner, template.id, "Visita para el equipo comercial");
    assert.equal((await cargarWebApi(platform, platformPath)).usedByCount, 1);
    await checkCatalogAndPdf(owner, draft, first);
    await saveSuggestedRules(owner, first.id);
    await owner.goto(new URL(`/org/formularios/${first.id}`, baseUrl).href);
    await publishForm(owner, first, 1);
    const publishedCopy = await cargarWebApi(owner, `${formsApi}/${first.id}`);
    assert.equal(publishedCopy.activeVersion.number, 1);
    assert.equal(publishedCopy.appOnly ?? false, false);
    process.stdout.write("CHECK OK E22-copia La copia publicó en el canal de prueba con su catálogo, reglas y PDF propios.\n");

    await copyTemplate(owner, template.id, "Visita para administración");
    assert.equal((await cargarWebApi(platform, platformPath)).usedByCount, 1);
    const other = await prepareOtherOrganization(env, browser, platform, options);
    assert.equal((await cargarWebApi(other, libraryPath)).usedIn ?? null, null);
    const otherCopy = await copyTemplate(other, template.id, "Visita privada de la segunda organización");
    assert.deepEqual((await cargarWebApi(other, libraryPath)).usedIn, { id: otherCopy.id, name: otherCopy.name, count: 1 });
    assert.equal((await cargarWebApi(owner, libraryPath)).usedIn.count, 2);
    assert.equal((await cargarWebApi(platform, platformPath)).usedByCount, 2);
    await cargarWebApi(owner, `${formsApi}/${otherCopy.id}`, {}, 404);
    process.stdout.write("CHECK OK E22-uso El total de Plataforma cuenta dos organizaciones y cada una solo ve sus copias.\n");

    const beforeRetire = await cargarWebApi(platform, platformPath);
    await cargarWebApi(platform, `${platformPath}/retire`, { method: "POST",
      body: { version: beforeRetire.version, reason: "Fin de la prueba de retiro de una plantilla" } });
    assert.equal((await cargarWebApi(platform, platformPath)).state, "Retired");
    await cargarWebApi(owner, libraryPath, {}, 404);
    await cargarWebApi(other, `${libraryPath}/use-proposal`, {}, 404);
    const afterRetire = await cargarWebApi(owner, `${formsApi}/${first.id}`);
    assert.deepEqual(afterRetire.activeVersion, publishedCopy.activeVersion);
    assert.equal((await cargarWebApi(owner, `${formsApi}/${first.id}/rules`)).revision, 1);
    process.stdout.write("CHECK OK E22-retiro La plantilla deja de verse y la copia publicada conserva su versión y reglas.\n");
  } finally {
    try { await browser?.close(); }
    finally { await env.stop(); }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runBibliotecaRealE2E({ build: process.argv.includes("--build") });
}
