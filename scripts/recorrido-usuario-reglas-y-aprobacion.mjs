import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createActionRoles } from "./recorrido-usuario-acciones.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { formsApi, signOutOwnerFromHome } from "./recorrido-usuario-formularios.mjs";
import { act, apiResponse, enableModule, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import { recordsRoute } from "./recorrido-usuario-respuestas.mjs";
import { acceptInvitation, decide, makeForm, send, verifyPdf, waitForPendingApproval } from "./test-e2e-real-reglas-y-aprobacion.mjs";

const visible = (locator) => locator.filter({ visible: true }).first();
const button = (scope, name) => visible(scope.getByRole("button", { name, exact: typeof name === "string" }));
/** Una opción del ⋮ de una regla o del de la banda («Acciones de …»). */
const menuItem = async (page, trigger, name) => {
  await button(page, trigger).click();
  await visible(page.getByRole("menuitem", { name, exact: true })).click();
};
const definition = (id, recorrido, title, expected) => Object.freeze({ id: `E21-${id}`, recorrido, title, expected });
const rulesJourney = "armar-las-reglas";
const approvalJourney = "aprobar-o-rechazar";

export const reglasYAprobacionDefinitions = Object.freeze([
  definition("01", rulesJourney, "Las reglas, en palabras", "El formulario publicado tiene una regla de aprobación y otra para avisar al aprobarlo."),
  definition("02", rulesJourney, "Adjunta el PDF y guarda", "Al adjuntar sin generarlo antes, aparece el botón para ordenar las acciones. La revisión nueva conserva primero el PDF y después el aviso con adjunto."),
  definition("03", rulesJourney, "Diseña y previsualiza el comprobante", "El estilo Moderno se guarda aparte y el PDF de ejemplo se devuelve como archivo privado."),
  definition("04", rulesJourney, "Una regla pregunta por algún ítem", "La regla del bloque Productos se lee como una condición sobre un ítem y se guarda sin volver a publicar."),
  definition("05", approvalJourney, "Aprueba desde la campana y conserva una copia fija", "Quien puede decidir abre la tarea desde el aviso, confirma con el número y se genera un PDF cuyos bytes no cambian al releerlo."),
  definition("06", approvalJourney, "Rechaza con un motivo", "La tarea rechazada conserva el motivo y no genera un comprobante."),
  definition("07", approvalJourney, "Corrige en su lugar", "La corregida vuelve a esperar aprobación y conserva número y motivo. La actividad permite abrir la versión previa."),
  definition("08", approvalJourney, "Anula la respuesta corregida", "La confirmación pide motivo y el detalle conserva el estado Anulada sin crear otra respuesta."),
]);

export const reglasYAprobacionManualChecks = Object.freeze([
  "El PDF de una plantilla aprobada en WhatsApp real se valida en la I1 de la Etapa 10.",
]);

export async function runReglasYAprobacionJourney(ctx) {
  const { page, platformPage, width, env, base, owner, operator, record } = ctx;
  let ownerReady = false;
  let participant;
  let target = page;
  let approver;
  let form;
  let authorRoleId;
  let approved;
  let corrected;
  const read = (path, options, status) => cargarWebApi(page, path, options, status);
  const api = () => `${formsApi}/${form.id}`;
  const route = () => `/org/formularios/${form.id}`;
  const full = (id) => new URL(`${recordsRoute(form.id)}/${id}/completa`, base).href;

  const steps = [
    async () => {
      await ctx.login(owner, "business", page);
      ownerReady = true;
      const { tenantId } = await sessionOf(page);
      await enableModule(platformPage, base, tenantId, formsModuleName, "Recorrer reglas y aprobación", operator);
      const roleName = `Supervisión ${randomUUID().slice(0, 6)}`;
      const roles = await createActionRoles(page, [[roleName, ["formapprovals.decide"]]]);
      authorRoleId = roles[roleName];
      participant = await page.context().browser().newContext({ ignoreHTTPSErrors: true, locale: "es-AR", viewport: page.viewportSize() });
      approver = await participant.newPage();
      await acceptInvitation(page, approver, env, authorRoleId);
      form = await makeForm(page, authorRoleId);
      const current = await read(`${api()}/rules`);
      await read(`${api()}/rules`, { method: "PUT", body: { revision: current.revision, rules: [current.rules[0],
        { event: "Approved", conditions: [], actions: [{ kind: "NotifySubmitter", text: "Aprobaron {number}." }] }] } });
      await page.goto(new URL(`${route()}/reglas`, base).href);
      await visible(page.getByText("Pedir aprobación", { exact: true })).waitFor();
      await visible(page.getByText("Avisar a quien la cargó", { exact: true })).waitFor();
      return "Las reglas activas se ven en su propia pestaña.";
    },
    async () => {
      await menuItem(page, "Acciones de la regla 2", "Editar");
      await visible(page.getByRole("checkbox", { name: "Adjuntar el PDF", exact: true })).check();
      await button(page, "Agregar «Armar el PDF» antes").click();
      const saved = await act(page, apiResponse("PUT", `${api()}/rules`), () => button(page, "Guardar reglas").click(), { status: 200 });
      const { revision } = await saved.json();
      const current = await read(`${api()}/rules`);
      assert.equal(current.revision, revision);
      assert.deepEqual(current.rules[1].actions.map(({ kind }) => kind), ["BuildPdf", "NotifySubmitter"]);
      assert.equal(current.rules[1].actions[1].attachPdf, true);
      await menuItem(page, `Acciones de ${form.name}`, "Historial");
      await visible(page.getByRole("button", { name: new RegExp(`^Revisión ${revision}(?:$| )`, "u") })).waitFor();
      return `La revisión ${revision} deja el PDF antes del aviso, y el aviso conserva el adjunto.`;
    },
    async () => {
      await page.goto(new URL(`${route()}/pdf`, base).href);
      await pick(page, page, "Estilo", "Moderno");
      const preview = await act(page, apiResponse("POST", `${api()}/pdf-design/preview`), () => button(page, "Vista previa").click(), { status: 200 });
      assert.match(preview.headers()["content-type"], /^application\/pdf\b/u);
      await page.locator("canvas:visible").waitFor();
      const [download] = await Promise.all([
        page.waitForEvent("download"), button(page, /^(?:Bajar|Descargar) PDF$/u).click(),
      ]);
      assert.equal((await readFile(await download.path())).subarray(0, 5).toString(), "%PDF-");
      await act(page, apiResponse("PUT", `${api()}/pdf-design`), () => button(page, "Guardar diseño").click(), { status: 200 });
      assert.equal((await read(`${api()}/pdf-design`)).design.style, "Modern");
      return "Se previsualizó y guardó un diseño moderno sin republicar el formulario.";
    },
    async () => {
      const clientFieldId = randomUUID();
      const blockForm = await read(formsApi, { method: "POST", key: randomUUID(), body: { name: "Pedido de materiales para supervisión",
        // El pedido de E19 ya reservó PED en esta misma organización.
        prefix: "PMS", audience: "Employees", submitLabel: "Enviar pedido", questions: [
          { type: "Rows", label: "Productos", required: false, clientFieldId, rows: { minRows: 1, maxRows: 3 } },
          { type: "YesNo", label: "¿Urgente?", required: true, rowsOf: clientFieldId },
        ] } }, 201);
      const blockPath = `${formsApi}/${blockForm.id}/rules`;
      const rules = await read(blockPath);
      const urgent = rules.questions.find(({ label }) => label === "¿Urgente?");
      assert.ok(urgent?.rowsOf);
      await read(blockPath, { method: "PUT", body: { revision: rules.revision, rules: [{ event: "Received",
        conditions: [{ fieldId: urgent.fieldId, operator: "in", values: ["true"] }], actions: [{ kind: "NotifyRole", roleId: authorRoleId, text: "Revisá {number}." }] }] } });
      await page.goto(new URL(`/org/formularios/${blockForm.id}/reglas`, base).href);
      await menuItem(page, "Acciones de la regla 1", "Ver detalle");
      await visible(page.getByRole("dialog", { name: "Regla 1", exact: true }).getByText(/Algún ítem de Productos/u)).waitFor();
      return "La condición de urgencia pertenece al ítem de Productos y aparece en el detalle de la regla guardada.";
    },
    async () => {
      target = approver;
      approved = await send(page, form);
      const approvedPath = await decide(approver, form, approved, "Aprobar", async (location) => {
        await approver.goto(new URL("/org", base).href);
        await visible(approver.getByRole(width === 390 ? "link" : "button", { name: /^Avisos(?::|$)/u })).click();
        const notice = visible(approver.getByRole("link", { name: /respuestas? por aprobar en Visita con aprobación/u }));
        const href = new URL(await notice.getAttribute("href") ?? "", base);
        assert.equal(href.origin, location.origin);
        assert.equal(href.pathname, location.pathname);
        assert.equal(href.searchParams.get("vista"), "por-aprobar");
        assert.equal(href.searchParams.get("respuesta"), location.searchParams.get("respuesta"));
        await notice.click();
      });
      await verifyPdf(page, approver, approvedPath);
      target = page;
      await page.goto(full(approved.recordId));
      await visible(page.getByText("Aprobada", { exact: true })).waitFor();
      return `Se aprobó ${approved.displayNumber}. Su PDF es privado y mantiene la copia fija.`;
    },
    async () => {
      target = approver;
      const rejected = await send(page, form);
      const rejectedPath = await decide(approver, form, rejected, "Rechazar");
      const workflow = await read(`${rejectedPath}/workflow`);
      assert.equal(workflow.approval.reason, "Revisar la observación");
      await read(`${rejectedPath}/pdf`, {}, 404);
      target = page;
      await page.goto(full(rejected.recordId));
      await visible(page.getByText("Revisar la observación", { exact: true })).waitFor();
      return `${rejected.displayNumber} se rechazó con motivo y sin generar un PDF.`;
    },
    async () => {
      await page.goto(full(approved.recordId));
      await button(page, "Corregir").click();
      await visible(page.getByRole("textbox", { name: /^Observación/u })).fill("Visita revisada en el recorrido");
      const reason = "Se corrigió la observación de la visita";
      await visible(page.getByRole("textbox", { name: /^Motivo de la corrección/u })).fill(reason);
      const saved = await act(page, apiResponse("POST", `${api()}/records/${approved.recordId}/corrections`),
        () => button(page, "Guardar corrección").click(), { status: 200 });
      corrected = await saved.json();
      assert.equal(corrected.displayNumber, approved.displayNumber);
      assert.notEqual(corrected.recordId, approved.recordId);
      await page.waitForURL((url) => url.pathname.endsWith(`/${corrected.recordId}/completa`));
      const detail = await waitForPendingApproval(page, `${api()}/records/${corrected.recordId}`);
      assert.equal(detail.correctionReason, reason);
      assert.equal(detail.previousRevisionId, approved.recordId);
      return `${corrected.displayNumber} mantiene el número. La revisión anterior conserva su contenido.`;
    },
    async () => {
      await button(page, "Más acciones").click();
      await visible(page.getByRole("menuitem", { name: "Anular", exact: true })).click();
      const dialog = visible(page.getByRole("dialog", { name: `¿Anular ${corrected.displayNumber}?`, exact: true }));
      const reason = "Anulación controlada del recorrido";
      await visible(dialog.getByRole("textbox", { name: /^Motivo/u })).fill(reason);
      const path = `${api()}/records/${corrected.recordId}`;
      await act(page, apiResponse("POST", `${path}/void`), () => button(dialog, "Anular respuesta").click(), { status: 200 });
      const detail = await read(path);
      assert.equal(detail.state, "Voided");
      assert.equal(detail.voided.reason, reason);
      await page.goto(full(corrected.recordId));
      await visible(page.getByText("Anulada", { exact: true })).waitFor();
      return `${corrected.displayNumber} conserva el motivo y queda anulada.`;
    },
  ];

  try {
    for (const [index, step] of steps.entries()) await record(reglasYAprobacionDefinitions[index].id, width, () => target, step);
  } finally {
    await participant?.close();
    if (ownerReady) await signOutOwnerFromHome(ctx);
  }
}
