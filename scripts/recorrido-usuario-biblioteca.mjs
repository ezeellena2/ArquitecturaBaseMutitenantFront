import assert from "node:assert/strict";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { pickerButton } from "./e2e-pieza.mjs";
import { closeQuestion, fieldName, formsApi, questionPanel, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { act, apiResponse, enableModule, formsModuleName, pick, sessionOf, toggleMany } from "./recorrido-usuario-forms.mjs";
import { createVisitCategory, libraryApi, platformTemplateApi, supervisorName } from "./test-e2e-real-biblioteca.mjs";
import { renewRecentAuthentication } from "./platform-factor-real.mjs";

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
  definition("03", authoring, "Arma la plantilla", "En «Catálogos» agrega un catálogo escrito a mano con su opción. En «Plantilla» escribe la descripción y el prefijo sugerido y agrega la pregunta que elige de ese catálogo. «Guardar borrador» conserva todo."),
  definition("04", authoring, "Las reglas de ejemplo", "Arma la regla que pide aprobación con el rol sugerido y la que arma el PDF al aprobarla. Guardadas, la aprobación muestra el rol sugerido y el diseño del PDF se abre desde la plantilla."),
  definition("05", authoring, "La base del PDF", "Arma el PDF con su nombre, una sección con la pregunta y quién la aprobó. La vista previa los muestra con los marcadores propios de cada organización y el borrador los guarda."),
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
  // La plantilla que se arma por la pantalla: la misma «Visita a cliente» del E2E real (visitTemplateDraft), sin el campo extra.
  const visit = { prefix: "VIS", submitLabel: "Enviar visita", question: "Sucursal de visita", catalog: "Sucursales para visitas",
    option: { text: "Sucursal norte", code: "NOR" }, pdf: "Comprobante de visita", section: "Datos de la visita" };
  const url = (path) => new URL(path, base).href;
  const read = (path, options, status) => cargarWebApi(platformPage, path, options, status);
  const tab = (scope, name) => role(scope, "tab", name);
  let target = platformPage;
  let ownerReady = false;
  let category;
  let template;
  let copy;
  let roleId;
  let question;
  const templateApi = () => `${platformTemplateApi}/${template.id}`;
  const templateRoute = () => `${platformRoute}/${template.id}`;
  const rulesPath = () => `${formsApi}/${copy.id}/rules`;
  const box = (scope, label) => role(scope, "textbox", fieldName(label));
  const rulesSection = () => role(platformPage, "region", "Cuando llega una respuesta");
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
      // La categoría se crea por la API, sin el diálogo de «Confirmá que sos vos»: en una pasada larga la prueba reciente venció.
      await renewRecentAuthentication(platformPage, operator);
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
      await tab(platformPage, "Catálogos").click();
      await button(platformPage, "Agregar catálogo").click();
      await box(platformPage, "Nombre").fill(visit.catalog);
      await button(platformPage, "Agregar opción").click();
      await box(platformPage, "Texto").fill(visit.option.text);
      await box(platformPage, "Código").fill(visit.option.code);
      await button(platformPage, "Volver a la plantilla").click();
      await role(platformPage, "link", visit.catalog).waitFor();
      await tab(platformPage, "Plantilla").click();
      await box(platformPage, "Prefijo sugerido").fill(visit.prefix);
      await box(platformPage, "Descripción").fill(description);
      await button(role(platformPage, "region", "Preguntas"), "Agregar pregunta").click();
      const editor = questionPanel(platformPage);
      await box(editor, "Pregunta").fill(visit.question);
      await pick(platformPage, editor, "Tipo de respuesta", "Elegir de un catálogo");
      await pick(platformPage, editor, "Catálogo", visit.catalog);
      const required = role(editor, "checkbox", "Obligatoria");
      if (!await required.isChecked()) await required.click();
      await closeQuestion(platformPage);
      await saveDraft();
      const { draft } = await read(templateApi());
      assert.equal(draft.description, description);
      assert.equal(draft.suggestedPrefix, visit.prefix);
      assert.equal(draft.submitLabel ?? null, null);
      const [catalog] = draft.catalogs;
      assert.equal(catalog.name, visit.catalog);
      assert.equal(catalog.source, "Manual");
      assert.deepEqual(catalog.items.map(({ code, text }) => ({ code, text })), [visit.option]);
      [question] = draft.questions;
      assert.equal(question.label, visit.question);
      assert.equal(question.required, true);
      assert.equal(question.catalogRef, catalog.catalogRef);
      return "El borrador guardó el catálogo con su opción y la pregunta que elige de ese catálogo, con la descripción y el prefijo.";
    },
    async () => {
      const rules = rulesSection();
      await role(rules, "heading", "Cuando llega una respuesta").waitFor();
      await button(rules, "Agregar regla").click();
      await button(rules, "Agregar acción").click();
      assert.match(await pickerButton(rules, "Acción 1").innerText(), /Pedir aprobación/u);
      await box(rules, "Rol sugerido").fill(supervisorName);
      await button(rules, "Agregar regla").click();
      await pick(platformPage, rules, "Cuándo", "Al aprobarla");
      await button(rules, "Agregar acción").click();
      await pick(platformPage, rules, "Acción 1", "Armar el PDF");
      await saveDraft();
      const { draft } = await read(templateApi());
      assert.deepEqual(draft.rules.map(({ event, actions }) => ({ event, actions: actions.map(({ kind, roleHint }) => ({ kind, roleHint: roleHint ?? null })) })), [
        { event: "Received", actions: [{ kind: "RequestApproval", roleHint: supervisorName }] },
        { event: "Approved", actions: [{ kind: "BuildPdf", roleHint: null }] },
      ]);
      await button(rules, "Editar la regla 1").click();
      assert.equal(await box(rules, "Rol sugerido").inputValue(), supervisorName);
      await role(platformPage, "link", "Ver el diseño").click();
      await platformPage.waitForURL(url(`${templateRoute()}/pdf`));
      return "La regla de aprobación guardada muestra el rol sugerido, la del PDF va al aprobarla y el diseño se abre desde la plantilla.";
    },
    async () => {
      await role(platformPage, "heading", "Diseño del PDF").waitFor();
      await box(platformPage, "Nombre del PDF").fill(visit.pdf);
      await button(platformPage, "Agregar sección").click();
      await box(platformPage, "Nombre de la sección 1").fill(visit.section);
      await toggleMany(platformPage, platformPage, "Preguntas", visit.question);
      const approver = role(platformPage, "checkbox", "Quién la aprobó y cuándo");
      if (!await approver.isChecked()) await approver.click();
      await button(platformPage, "Vista previa").click();
      const preview = role(platformPage, "article", "Vista previa del PDF");
      for (const text of [visit.pdf, visit.section, visit.question, "Logo", "Nombre de la organización"])
        await visible(preview.getByText(text, { exact: true })).waitFor();
      await saveDraft();
      const { pdfDesign } = (await read(templateApi())).draft;
      assert.equal(pdfDesign.name, visit.pdf);
      assert.equal(pdfDesign.includeApprover, true);
      assert.deepEqual(pdfDesign.sections.map(({ title, fieldIds }) => ({ title, fieldIds })), [{ title: visit.section, fieldIds: [question.fieldId] }]);
      await role(platformPage, "link", "Volver a la plantilla").click();
      await platformPage.waitForURL(url(templateRoute()));
      return "El PDF guardó su sección con la pregunta y la vista previa muestra el logo y el nombre de cada organización.";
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
      await role(platformPage, "textbox", /^Texto del botón final/u).fill(visit.submitLabel);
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
      await button(page, name).waitFor();
      await visible(page.getByText(categoryName, { exact: true })).waitFor();
      return "La plantilla publicada aparece en la lista con su categoría.";
    },
    async () => {
      await button(page, name).click();
      await role(role(page, "dialog", "La plantilla"), "link", "Ver plantilla").click();
      await tab(page, "Reglas").click();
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
      // La plantilla, que también tiene «Reglas», sigue a la vista hasta que carga la copia.
      await role(page, "heading", copyName).waitFor();
      return "La copia conserva el prefijo propuesto y llega a la organización en borrador.";
    },
    async () => {
      await tab(page, "Reglas").click();
      await page.waitForURL(url(`${organizationRoute}/${copy.id}/reglas`));
      await button(page, "Guardar reglas").waitFor();
      return "Se accede a las reglas precargadas antes de publicar el formulario.";
    },
    async () => {
      await button(page, `Acciones de ${copyName}`).click();
      const history = role(page, "menuitem", "Historial");
      await history.waitFor();
      assert.equal(await history.getAttribute("aria-disabled"), "true");
      await page.keyboard.press("Escape");
      // En el teléfono, el primer Escape cierra el motivo de la opción apagada y el segundo, la hoja.
      if (width === 390 && await history.isVisible()) await page.keyboard.press("Escape");
      await history.waitFor({ state: "hidden" });
      const rules = await cargarWebApi(page, rulesPath());
      assert.equal(rules.revision, 0);
      assert.equal(rules.suggestedRules[0].actions[0].roleId ?? null, null);
      await button(page, "Acciones de la regla 1").click();
      await role(page, "menuitem", "Editar").click();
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
      await button(page, `Acciones de ${copyName}`).click();
      await role(page, "menuitem", "Historial").click();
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
