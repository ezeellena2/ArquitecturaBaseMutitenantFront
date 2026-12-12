import assert from "node:assert/strict";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { formsApi, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { act, apiResponse, enableModule, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import { createVisitCategory, libraryApi, platformTemplateApi, putVisitDraft, supervisorName, visitTemplateDraft } from "./test-e2e-real-biblioteca.mjs";

const visible = (locator) => locator.filter({ visible: true }).first();
const role = (scope, kind, name) => visible(scope.getByRole(kind, { name, exact: typeof name === "string" }));
const button = (scope, name) => role(scope, "button", name);
const authoring = "armar-una-plantilla";
const using = "usar-una-plantilla";
const definition = (id, recorrido, title, expected) => Object.freeze({ id: `E22-${id}`, recorrido, title, expected });
const platformRoute = "/plataforma/formularios";
const organizationRoute = "/org/formularios";

export const bibliotecaDefinitions = Object.freeze([
  definition("01", authoring, "Abre la biblioteca", "La biblioteca de Plataforma abre el alta desde Nueva plantilla."),
  definition("02", authoring, "Le pone nombre y categoría", "La plantilla nace como borrador en la categoría elegida."),
  definition("03", authoring, "Arma la plantilla", "Guarda el borrador y conserva el texto escrito y la pregunta de catálogo."),
  definition("04", authoring, "Las reglas de ejemplo", "La aprobación muestra el rol sugerido. El diseño del PDF se abre desde la plantilla."),
  definition("05", authoring, "La base del PDF", "El PDF muestra su sección y su pregunta, con los marcadores propios de cada organización."),
  definition("06", authoring, "La comprobación", "La comprobación marca el texto obligatorio que falta y bloquea publicar hasta completarlo."),
  definition("07", authoring, "Publica con un motivo", "La publicación pide un motivo y publica la primera versión."),
  definition("08", authoring, "Queda la versión nueva", "Publicación conserva la versión y el motivo. En teléfono se consulta sin acciones de edición."),
  definition("09", using, "Empieza un formulario nuevo", "Nuevo formulario permite empezar desde una plantilla."),
  definition("10", using, "Mira la biblioteca", "La organización encuentra la plantilla publicada dentro de su categoría."),
  definition("11", using, "Revisa qué trae", "La ficha muestra las reglas de ejemplo y ofrece usar la plantilla."),
  definition("12", using, "Crea su copia", "Confirma el nombre y prefijo sugerido y llega a un borrador propio."),
  definition("13", using, "El formulario, en borrador", "La pestaña Reglas abre desde el borrador sin publicar el formulario."),
  definition("14", using, "Las reglas llegan sin guardar", "Historial está deshabilitado y el rol sugerido no está asignado."),
  definition("15", using, "Elige el rol", "El Picker identifica el rol sugerido y la dueña puede elegirlo."),
  definition("16", using, "Lo que falta, marcado", "El intento de guardar sin rol muestra qué dato falta. Elegirlo conserva la regla."),
  definition("17", using, "Quedan andando", "La primera revisión aparece en Historial y la sugerencia desaparece."),
]);

export const bibliotecaManualChecks = Object.freeze([
  "La publicación y respuesta de la copia con WhatsApp real se comprueban en la I1 de la Etapa 10.",
]);

export async function runBibliotecaJourney(ctx) {
  const { page, platformPage, width, base, owner, operator, record } = ctx;
  const phone = width === 390;
  const platformViewport = platformPage.viewportSize();
  const name = `Visita a cliente ${width}`;
  const categoryName = `Visitas comerciales ${width}`;
  const copyName = "Visita para el equipo comercial";
  const description = "Dejá constancia de la visita para que pueda revisarla tu equipo.";
  const reason = "Compartir un modelo revisado con las organizaciones";
  const url = (path) => new URL(path, base).href;
  const read = (path, options, status) => cargarWebApi(platformPage, path, options, status);
  const tab = (scope, name) => role(scope, "tab", name);
  let target = platformPage;
  let ownerReady = false;
  let category;
  let template;
  let copy;
  let roleId;
  let templateDraft;
  const templateApi = () => `${platformTemplateApi}/${template.id}`;
  const templateRoute = () => `${platformRoute}/${template.id}`;
  const rulesPath = () => `${formsApi}/${copy.id}/rules`;
  const saveDraft = () => act(platformPage, apiResponse("PUT", `${templateApi()}/draft`),
    () => button(platformPage, "Guardar borrador").click(), { status: 200 });
  const openPublication = async () => {
    const check = await act(platformPage, apiResponse("POST", `${templateApi()}/publication-checks`),
      () => button(platformPage, "Publicar").click(), { status: 200 });
    return { check: await check.json(), dialog: role(platformPage, "dialog", "Publicar") };
  };

  const steps = [
    async () => {
      // Plataforma permite editar en escritorio. En el tramo a 390 se comprueba también su vista de lectura.
      if (phone) await platformPage.setViewportSize({ width: 1440, height: platformViewport.height });
      category = await createVisitCategory(platformPage, categoryName);
      await platformPage.goto(url(platformRoute));
      await role(platformPage, "heading", "Biblioteca de formularios").waitFor();
      return phone ? "Plataforma abre la edición en escritorio; la organización hará sus pasos en teléfono." : "La biblioteca abre el alta desde Nueva plantilla.";
    },
    async () => {
      await button(platformPage, "Nueva plantilla").click();
      const dialog = role(platformPage, "dialog", "Nueva plantilla");
      await role(dialog, "textbox", /^Nombre/u).fill(name);
      await pick(platformPage, dialog, "Categoría", categoryName);
      const response = await act(platformPage, apiResponse("POST", platformTemplateApi),
        () => button(dialog, "Crear plantilla").click(), { status: 201 });
      template = await response.json();
      assert.equal(template.state, "Draft");
      assert.equal(template.category.id, category.id);
      await platformPage.waitForURL(url(templateRoute()));
      return "La nueva plantilla está en borrador dentro de la categoría elegida.";
    },
    async () => {
      templateDraft = visitTemplateDraft(template.draft);
      await putVisitDraft(platformPage, template, { ...templateDraft, description: null, submitLabel: null });
      await platformPage.reload();
      await role(platformPage, "textbox", "Descripción").fill(description);
      await saveDraft();
      const readback = await read(templateApi());
      assert.equal(readback.draft.description, description);
      assert.equal(readback.draft.questions[0].catalogRef, templateDraft.catalogs[0].catalogRef);
      return "El borrador conserva la pregunta de catálogo y la descripción guardada desde la pantalla.";
    },
    async () => {
      await role(platformPage, "heading", "Cuando llega una respuesta").waitFor();
      await button(platformPage, "Editar la regla 1").click();
      assert.equal(await role(platformPage, "textbox", "Rol sugerido").inputValue(), supervisorName);
      await role(platformPage, "link", "Ver el diseño").click();
      await platformPage.waitForURL(url(`${templateRoute()}/pdf`));
      return "La regla de aprobación muestra el rol sugerido y el diseño se abre desde la plantilla.";
    },
    async () => {
      await role(platformPage, "heading", "Diseño del PDF").waitFor();
      assert.equal((await read(templateApi())).draft.pdfDesign.sections[0].fieldIds[0], templateDraft.questions[0].fieldId);
      await role(platformPage, "link", "Volver a la plantilla").click();
      await platformPage.waitForURL(url(templateRoute()));
      return "El diseño del PDF conserva la pregunta y se vuelve a la plantilla sin cambios pendientes.";
    },
    async () => {
      const { check, dialog } = await openPublication();
      assert.equal(check.canPublish, false);
      assert.ok(check.issues.some(({ path }) => path.toLowerCase().includes("submitlabel")));
      await role(dialog, "heading", "Problemas").waitFor();
      assert.equal(await button(dialog, "Publicar versión 1").isDisabled(), true);
      return "La comprobación bloqueó la publicación hasta completar el texto del botón final.";
    },
    async () => {
      await button(role(platformPage, "dialog", "Publicar"), "Cancelar").click();
      await tab(platformPage, "Plantilla").click();
      await role(platformPage, "textbox", /^Texto del botón final/u).fill(templateDraft.submitLabel);
      await saveDraft();
      const { check, dialog } = await openPublication();
      assert.equal(check.canPublish, true);
      await button(dialog, "Publicar versión 1").click();
      await visible(dialog.getByText("Escribí el motivo.", { exact: true })).waitFor();
      await role(dialog, "textbox", /^Motivo/u).fill(reason);
      await act(platformPage, apiResponse("POST", `${templateApi()}/publish`),
        () => button(dialog, "Publicar versión 1").click(), { status: 200 });
      await dialog.waitFor({ state: "hidden" });
      return "El motivo fue obligatorio. La plantilla quedó publicada en su primera versión.";
    },
    async () => {
      const published = await read(templateApi());
      assert.equal(published.state, "Published");
      assert.equal(published.publishedVersion.number, 1);
      const revisions = await read(`${templateApi()}/versions`);
      assert.equal(revisions.items[0].reason, reason);
      if (phone) {
        await platformPage.setViewportSize(platformViewport);
        assert.equal(await button(platformPage, "Guardar borrador").isVisible(), false);
      }
      await tab(platformPage, "Publicación").click();
      await visible(platformPage.getByText(reason, { exact: true })).waitFor();
      return phone ? "El teléfono muestra la publicación y su motivo sin acciones de edición." : "Se ve la versión 1 con su motivo en Publicación.";
    },
    async () => {
      target = page;
      await ctx.login(owner, "business", page);
      ownerReady = true;
      const { tenantId } = await sessionOf(page);
      if (phone) await platformPage.setViewportSize({ width: 1440, height: platformViewport.height });
      await enableModule(platformPage, base, tenantId, formsModuleName, "Recorrer la biblioteca de formularios", operator);
      const roles = await createActionRoles(page, [[supervisorName, ["formapprovals.decide"]]]);
      roleId = roles[supervisorName];
      await page.goto(url(organizationRoute));
      await button(page, "Nuevo formulario").click();
      await role(page, phone ? "link" : "menuitem", "Desde una plantilla").waitFor();
      return "Nuevo formulario ofrece Desde cero o Desde una plantilla.";
    },
    async () => {
      await role(page, phone ? "link" : "menuitem", "Desde una plantilla").click();
      await role(page, "heading", categoryName).waitFor();
      await role(page, "link", name).waitFor();
      return "La plantilla publicada aparece en el grupo de su categoría.";
    },
    async () => {
      await role(page, "link", name).click();
      await role(page, "heading", "Reglas de ejemplo").waitFor();
      await button(page, "Usar esta plantilla").waitFor();
      return "La ficha permite revisar el ejemplo y usarlo para armar una copia.";
    },
    async () => {
      await button(page, "Usar esta plantilla").click();
      const dialog = role(page, "dialog", `Usar «${name}»`);
      const proposed = role(dialog, "textbox", /^Prefijo de numeración/u);
      await proposed.waitFor();
      assert.match(await proposed.inputValue(), /^VIS/u);
      await role(dialog, "textbox", /^Nombre/u).fill(copyName);
      const response = await act(page, apiResponse("POST", `${libraryApi}/${template.id}/use`),
        () => button(dialog, "Crear el formulario").click(), { status: 201 });
      copy = await response.json();
      assert.equal(copy.activeVersion, null);
      assert.equal(copy.name, copyName);
      await page.waitForURL(url(`${organizationRoute}/${copy.id}`));
      return "La copia conserva el prefijo propuesto y llega a la organización en borrador.";
    },
    async () => {
      await tab(page, "Reglas").click();
      await page.waitForURL(url(`${organizationRoute}/${copy.id}/reglas`));
      await button(page, "Guardar reglas").waitFor();
      return "Se accede a las reglas precargadas antes de publicar el formulario.";
    },
    async () => {
      assert.equal(await button(page, "Historial").getAttribute("aria-disabled"), "true");
      const rules = await cargarWebApi(page, rulesPath());
      assert.equal(rules.revision, 0);
      assert.equal(rules.suggestedRules[0].actions[0].roleId ?? null, null);
      await button(page, "Editar la regla 1").click();
      await button(page, /^Rol Sugerido:/u).waitFor();
      return "Hay una sugerencia de rol. Todavía no existe una revisión de las reglas.";
    },
    async () => {
      await button(page, /^Rol Sugerido:/u).click();
      await role(page, "option", /^Supervisor de visitas Sugerido/u).waitFor();
      return "El Picker identifica la opción sugerida sin preseleccionarla.";
    },
    async () => {
      await page.keyboard.press("Escape");
      await button(page, "Guardar reglas").click();
      await visible(page.getByText("Elegí un rol.", { exact: true })).waitFor();
      assert.equal((await cargarWebApi(page, rulesPath())).revision, 0);
      await button(page, /^Rol Sugerido:/u).click();
      await role(page, "option", /^Supervisor de visitas Sugerido/u).click();
      return "Guardar sin rol marcó el dato obligatorio. La dueña eligió el rol de su organización.";
    },
    async () => {
      const response = await act(page, apiResponse("PUT", rulesPath()), () => button(page, "Guardar reglas").click(), { status: 200 });
      const { revision } = await response.json();
      assert.equal(revision, 1);
      const rules = await cargarWebApi(page, rulesPath());
      assert.equal(rules.revision, 1);
      assert.equal(rules.rules[0].actions[0].roleId, roleId);
      assert.equal(rules.suggestedRules ?? null, null);
      await button(page, "Historial").click();
      await button(page, /^Revisión 1(?:$| )/u).waitFor();
      return "La primera revisión quedó guardada con el rol elegido y figura en Historial.";
    },
  ];

  try {
    for (const [index, step] of steps.entries()) await record(bibliotecaDefinitions[index].id, width, () => target, step);
  } finally {
    await platformPage.setViewportSize(platformViewport);
    if (ownerReady) await signOutOwnerFromHome(ctx);
  }
}
