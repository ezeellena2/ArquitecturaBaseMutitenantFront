// Consulta real desde Plataforma, sin proveedor externo. El modelo aislado contesta con su texto fijo.
import assert from "node:assert/strict";
import { createAssistantControl } from "./assistant-real-control.mjs";
import { assistantApi, waitAssistantTerminal } from "./assistant-real-ui.mjs";
import { acceptOpenAssistantNotice, assistantNotice } from "./test-e2e-real-ui.mjs";
import { navigationResponses, responsesForAction } from "./test-e2e-real-whatsapp-action.mjs";

const jobs = "/api/platform/scheduled-jobs";
const stuck = "/api/platform/stuck-work";
const id = "rate-limit.counter-cleanup";
const route = "/plataforma/trabajos";
const get = path => response => response.request().method() === "GET" && new URL(response.url()).pathname === path;

async function read(response) {
  assert.equal(response.status(), 200, new URL(response.url()).pathname);
  return response.json();
}

export const jobsJourney = Object.freeze({
  claves: ["10-tareas-de-plataforma", "paneles-trabajos"],
  title: "Trabajos de Plataforma · Consulta",
  definitions: [
    { id: "TR-01", title: "Horarios", expected: "El operador ve el trabajo y su propósito según el servidor." },
    { id: "TR-02", title: "Historial", expected: "La ficha abre el historial del trabajo elegido." },
    { id: "TR-03", title: "Pregunta desde el historial", expected: "El Asistente recibe el trabajo seleccionado. Al cerrar sigue abierto el historial." },
    { id: "TR-04", title: "Aislamiento", expected: "La dueña de la organización no puede consultar ninguna de las cinco rutas de Plataforma." },
    { id: "TR-05", title: "Qué está trabado", expected: "El resumen se vuelve a leer al cambiar de vista." },
    { id: "TR-06", title: "Detalle técnico", expected: "La versión de la copia que respondió se puede consultar sin cambiar el estado de la cola." },
  ],
  manual: [],
  async run({ env, platformPage: page, page: business, width, base, record, operator, owner, login, signOut, organization }) {
    const step = (key, action, target = page) => record("TR-" + key, width, () => target, action);
    const control = createAssistantControl(env.command);
    await control("prepare", { email: operator, access: "platform" });
    await step("01", async () => {
      const [list, work] = await navigationResponses(page, [get(jobs), get(stuck)], () => page.goto(new URL(route, base).href));
      const job = (await read(list)).jobs.find(row => row.id === id);
      assert.ok(job && (await read(work)).observedAtUtc);
      const [detail] = await responsesForAction(page, [get(jobs + "/" + id)],
        () => page.getByRole("button", { name: job.name, exact: true }).click());
      const current = await read(detail);
      assert.equal(current.id, id);
      await page.getByRole("dialog").getByText(current.purpose, { exact: true }).waitFor();
      return "La ficha volvió a leer los datos y mostró qué borra el trabajo.";
    });
    const history = page.getByText("Historial de ejecuciones", { exact: true });
    await step("02", async () => {
      const [response] = await responsesForAction(page, [get(jobs + "/runs")],
        () => page.getByRole("link", { name: "Ver historial", exact: true }).click());
      assert.equal(new URL(response.url()).searchParams.get("jobId"), id);
      assert.equal(new URL(page.url()).searchParams.get("trabajo"), id);
      const runs = await read(response);
      assert.ok(runs.items.every(run => run.jobId === id));
      await history.waitFor();
      return "Historial abierto. Ejecuciones de este trabajo en la primera página, " + runs.items.length + ".";
    });
    const panel = page.getByRole("region", { name: "Asistente", exact: true });
    await step("03", async () => {
      await page.getByRole("button", { name: "Preguntarle al Asistente" }).click();
      const input = panel.getByRole("textbox", { name: "Tu consulta", exact: true });
      await input.or(assistantNotice(page)).first().waitFor();
      await acceptOpenAssistantNotice(page);
      await input.fill("¿Qué borra este trabajo?");
      const [response] = await responsesForAction(page, [
        reply => reply.request().method() === "POST" && /^\/api\/platform\/assistant\/conversations\/[^/]+\/messages$/.test(new URL(reply.url()).pathname),
      ], () => panel.getByRole("button", { name: "Enviar", exact: true }).click());
      assert.equal(response.status(), 200);
      assert.deepEqual(response.request().postDataJSON().context, { screen: "platform.jobs.detail", record: { type: "job", id } });
      await panel.getByText(/Respuesta de prueba con acentos: información útil/).first().waitFor();
      const conversationId = new URL(response.url()).pathname.split("/").at(-2);
      const detail = await waitAssistantTerminal(page, "/api/platform/assistant", conversationId);
      const stored = detail.messages.items.find(message => message.context?.screen === "platform.jobs.detail");
      assert.equal(stored?.context.record?.type, "job");
      assert.equal(stored?.context.record?.id, id);
      assert.equal(detail.messages.items.at(-1).status, "Complete");
      return "La consulta envió solo la pantalla y la clave del trabajo. Contestó el proveedor aislado.";
    });
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await history.waitFor();
    await step("04", async () => {
      await login(owner, "business");
      for (const path of [jobs, jobs + "/" + id, jobs + "/runs?jobId=" + id, stuck, stuck + "/technical"]) {
        const result = await assistantApi(business, { route: path });
        assert.equal(result.status, 403, path);
      }
      return "Las cinco consultas de Plataforma rechazaron a la dueña.";
    }, business);
    await signOut(business, organization);
    await step("05", async () => {
      await page.getByRole("link", { name: "Horarios", exact: true }).click();
      const [response] = await responsesForAction(page, [get(stuck)],
        () => page.getByRole("button", { name: "Qué está trabado", exact: true }).click());
      const work = await read(response);
      assert.ok(work.observedAtUtc && work.functions.length > 0);
      await page.getByRole("link", { name: "Detalle técnico" }).waitFor();
      return "Se consultaron " + work.functions.length + " funciones.";
    });
    await step("06", async () => {
      const [response] = await responsesForAction(page, [get(stuck + "/technical")],
        () => page.getByRole("link", { name: "Detalle técnico" }).click());
      const detail = await read(response);
      await page.getByText(detail.version, { exact: true }).first().waitFor();
      return "Se mostró la versión de la copia que contestó.";
    });
  },
});
