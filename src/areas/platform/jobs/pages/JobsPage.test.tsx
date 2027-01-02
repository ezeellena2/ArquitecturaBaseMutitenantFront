/// Las vistas respetan los permisos y abren cada ficha con una lectura nueva.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { currentAssistantContextOverride } from "@/shared/assistant-context/assistantContextState";
import { JobState } from "@/shared/platform/JobState";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator, platformOperatorReader } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { scheduledJobsFixture } from "@/test/mocks/platformJobFixtures";
import { platformJobsHandlers } from "@/test/mocks/platformJobs";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders, renderWithProviders } from "@/test/utils/renderWithProviders";

const path = "/plataforma/trabajos";
const counter = "Limpieza de límites de uso";
const templates = "Revisión de plantillas de WhatsApp";
const baseline = { as: "platform-operator" } as const;

beforeAll(async () => { await import("./JobsPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(...platformJobsHandlers());
});
afterEach(() => vi.unstubAllGlobals());

describe("Horarios de Plataforma", () => {
  it("usa el mismo vocabulario para las funciones, las corridas y los estados de otra versión", async () => {
    renderWithProviders(<>
      <JobState state="upToDate" /><JobState state="requested" />
      <JobState state="retrying" /><JobState state="review" />
    </>, baseline);
    expect(await screen.findByText("Al día")).toBeVisible();
    for (const label of ["Pedida", "Reintentando", "A revisar"]) expect(screen.getByText(label)).toBeVisible();
  });

  it("lee los resultados, filtra la atención del servidor y busca sin tildes", async () => {
    const user = userEvent.setup();
    const { container, router } = renderRouteWithProviders(path, baseline);
    await screen.findByText("4 trabajos y 3 funciones requieren atención");
    for (const label of ["Completada", "En curso", "Parcial", "Omitida", "Demorada", "Falló", "Sin datos"]) {
      expect(screen.getByText(label)).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "Horarios" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Correr ahora")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await choose(user, "Resultado: todos", "Requieren atención");
    expect(screen.queryByText("Completada")).toBeNull();
    expect(screen.getByText(templates)).toBeVisible();
    await user.type(screen.getByRole("searchbox"), "limites");
    await waitFor(() => expect(router.state.location.search).toContain("search=limites"));
    expect(screen.queryByText(templates)).toBeNull();
    await user.click(screen.getByText(counter));
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText("Falló en 1 organización. En las demás borró más de 1.000 contadores.")).toBeVisible();
    expect(dialog.queryByText(/Cantidad procesada|destino/)).toBeNull();
    expect(dialog.getByText("2 veces a medias en 30 días")).toBeVisible();
    expect(dialog.queryByText(/fallas? en 30 días/)).toBeNull();
    const context = { screen: "platform.jobs.detail", record: { type: "job", id: "rate-limit.counter-cleanup" } };
    expect(currentAssistantContextOverride()).toEqual(context);
    await user.click(dialog.getByRole("link", { name: "Ver historial" }));
    await screen.findByText("Historial de ejecuciones");
    expect(currentAssistantContextOverride()).toEqual(context);
    expect(router.state.location.search).toBe("?trabajo=rate-limit.counter-cleanup");
    await user.click(screen.getByRole("link", { name: "Horarios" }));
    await screen.findByText(counter);
    expect(currentAssistantContextOverride()).toBeUndefined();
    expect(screen.getByRole("searchbox")).toHaveValue("limites");
    expect(router.state.location.search).toContain("estado=attention");
    await waitFor(() => expect(screen.getByRole("button", { name: counter })).toHaveFocus());
  });

  it("muestra de a diez los horarios y las funciones, y al filtrar vuelve a la primera página", async () => {
    const user = userEvent.setup();
    const [job] = scheduledJobsFixture.jobs;
    const many = Array.from({ length: 15 }, (_, index) => ({ ...job, id: `job-${index + 1}`, name: `Tarea ${String(index + 1).padStart(2, "0")}` }));
    server.use(http.get("/api/platform/scheduled-jobs", () => HttpResponse.json({ ...scheduledJobsFixture, jobs: many })));
    const { router } = renderRouteWithProviders(path, baseline);
    await screen.findByText("Tarea 01");
    expect(screen.getByText("1–10 de 15")).toBeVisible();
    expect(screen.queryByText("Tarea 11")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("Tarea 15")).toBeVisible();
    expect(screen.queryByText("Tarea 01")).toBeNull();
    expect(router.state.location.search).toContain("page=2");
    await user.type(screen.getByRole("searchbox"), "01");
    expect(await screen.findByText("Tarea 01")).toBeVisible();
    expect(router.state.location.search).not.toContain("page=");
  });

  it("separa las fallas de las ejecuciones parciales, aunque la última haya salido bien", async () => {
    const user = userEvent.setup();
    const job = scheduledJobsFixture.jobs.find(row => row.state === "completed")!;
    server.use(http.get("/api/platform/scheduled-jobs/" + job.id, () => HttpResponse.json({
      ...job, failuresLast30Days: 2, partialLast30Days: 1, work: null,
    })));
    renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByRole("button", { name: job.name }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText("1 vez a medias en 30 días")).toBeVisible();
    expect(dialog.getByText("2 fallas en 30 días")).toBeVisible();
  });

  it.each([true, false])("explica la demora antes de la ejecución anterior, con turno previsto %s", async scheduled => {
    const user = userEvent.setup();
    const job = scheduledJobsFixture.jobs.find(row => row.state === "late")!;
    const reasonText = scheduled ? "Tenía que correr a las 00:40 y no corrió." : "El trabajo no tiene un próximo turno.";
    server.use(http.get("/api/platform/scheduled-jobs/" + job.id, () => HttpResponse.json({
      ...job, reasonText, nextRunAtUtc: scheduled ? job.nextRunAtUtc : null, work: null,
    })));
    renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByRole("button", { name: job.name }));
    const dialog = within(await screen.findByRole("dialog"));
    const reason = await dialog.findByText(reasonText);
    expect(reason.compareDocumentPosition(dialog.getByText("Ejecución anterior"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(dialog.getByText("Ejecución 469")).toBeVisible();
    expect(dialog.queryByText(/0 (fallas|veces a medias)/)).toBeNull();
  });

  it("cuenta los trabajos sin datos hasta que se conocen los resultados", async () => {
    const unknown = scheduledJobsFixture.jobs.find(row => row.state === "noData")!;
    const jobs = Array.from({ length: 14 }, (_, i) => ({ ...unknown, id: "job-" + i, name: "Trabajo " + i }));
    server.use(...platformJobsHandlers({ upToDate: true }));
    server.use(http.get("/api/platform/scheduled-jobs", () => HttpResponse.json({
      ...scheduledJobsFixture, jobs, attention: 0, firstPriority: null,
    }), { once: true }));
    renderRouteWithProviders(path, baseline);
    expect(await screen.findByText("14 trabajos sin datos todavía")).toBeVisible();
    expect(screen.queryByText("Nada requiere atención")).toBeNull();
    await userEvent.setup().click(screen.getByRole("button", { name: "Actualizar" }));
    expect(await screen.findByText("Nada requiere atención")).toBeVisible();
  });

  it("muestra el texto del trabajo cuando no había nada para revisar", async () => {
    const user = userEvent.setup();
    const job = scheduledJobsFixture.jobs.find(row => row.id === "files.safety-net")!;
    const lastRun = { ...job.lastRun, outcome: "completed", reason: null, reasonText: null,
      affected: 0, unit: "archivos", resultText: "No encontró nada para borrar." };
    server.use(http.get("/api/platform/scheduled-jobs/" + job.id, () => HttpResponse.json({
      ...job, state: "completed", lastRun, work: null, needsAttention: false,
    })));
    renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByRole("button", { name: job.name }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText("No encontró nada para borrar.")).toBeVisible();
    expect(dialog.queryByText(/0 archivos|Cantidad procesada/)).toBeNull();
  });

  it("identifica el trabajo confirmado en las migas del historial y lo retira al volver", async () => {
    const user = userEvent.setup();
    renderRouteWithProviders(path + "?trabajo=whatsapp.template-sync", baseline);
    await screen.findByText("Historial de ejecuciones");
    const crumbs = screen.getByRole("navigation", { name: "Migas de pan" });
    expect(crumbs).toHaveTextContent(templates);
    await user.click(within(crumbs).getByRole("link", { name: "Trabajos" }));
    await screen.findByText(counter);
    expect(screen.getByRole("navigation", { name: "Migas de pan" })).not.toHaveTextContent(templates);
  });

  it("muestra la fecha conocida por el calendario sin inventar un número para una versión anterior", async () => {
    const user = userEvent.setup();
    const lastExecutionAtUtc = "2026-12-23T15:30:00Z";
    const row = { ...scheduledJobsFixture.jobs.find(item => item.state === "noData")!, lastExecutionAtUtc };
    server.use(
      http.get("/api/platform/scheduled-jobs", () => HttpResponse.json({ ...scheduledJobsFixture, jobs: [row], attention: 0, firstPriority: null })),
      http.get("/api/platform/scheduled-jobs/" + row.id, () => HttpResponse.json({ ...row, work: null })),
    );
    const { container } = renderRouteWithProviders(path, baseline);
    const button = await screen.findByRole("button", { name: row.name });
    expect(container.querySelector('time[datetime="' + lastExecutionAtUtc + '"]')).toBeVisible();
    await user.click(button);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("Sin datos");
    expect(dialog.querySelector('time[datetime="' + lastExecutionAtUtc + '"]')).toBeVisible();
    expect(within(dialog).queryByText(/Ejecución [0-9]/)).toBeNull();
    expect(within(dialog).getByText("No hay datos de esta ejecución.")).toBeVisible();
  });

  it("busca por propósito sin abrir las fichas y distingue una búsqueda sin resultados", async () => {
    const read = vi.fn(() => HttpResponse.error());
    server.use(http.get("/api/platform/scheduled-jobs/:id", read));
    const user = userEvent.setup();
    renderRouteWithProviders(path, baseline);
    const search = await screen.findByRole("searchbox");
    await user.type(search, "sin confirmar");
    await waitFor(() => expect(screen.queryByText(counter)).toBeNull());
    await user.clear(search);
    await user.type(search, "contadores");
    await screen.findByText(counter);
    expect(screen.queryByText(templates)).toBeNull();
    expect(read).not.toHaveBeenCalled();
    await user.type(search, "X");
    await screen.findByText("Sin coincidencias");
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await screen.findByText(templates);
  });

  it.each([false, true])("relee la ficha, muestra la zona de la cuenta y distingue la falta de datos (teléfono %s)", async phone => {
    if (phone) asPhone();
    const user = userEvent.setup();
    const read = vi.fn();
    server.use(http.get("/api/platform/scheduled-jobs/notifications.read-cleanup", () => {
      read();
      return HttpResponse.json({ ...scheduledJobsFixture.jobs.find(job => job.id === "notifications.read-cleanup"),
        purpose: "Propósito actualizado " + read.mock.calls.length, work: null });
    }));
    renderRouteWithProviders(path, baseline);
    const job = await screen.findByText("Limpieza de avisos leídos");
    expect(screen.getByText("26/12/2026, 22:05")).toBeVisible();
    for (const n of [1, 2]) {
      await user.click(job);
      const dialog = within(await screen.findByRole("dialog"));
      await dialog.findByText("Propósito actualizado " + n);
      expect(dialog.getByText("Sin datos")).toBeVisible();
      expect(dialog.getByText(/Todos los días a las 22:05/)).toBeVisible();
      expect(dialog.queryByText("Ver qué está trabado")).toBeNull();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("distingue las cuentas derivadas, incluso cero, de un traspaso parcial y pagina por trabajo", async () => {
    const user = userEvent.setup();
    renderRouteWithProviders(path + "?trabajo=whatsapp.template-sync", baseline);
    await user.click(await screen.findByRole("button", { name: "Página siguiente" }));
    await screen.findByRole("button", { name: "Ejecución 470" });
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Página anterior" }));
    for (const [number, state, note] of [
      ["487", "Omitida", "Las claves de esta copia no coinciden con las que usa el servicio. Pasó 3 cuentas a la cola."],
      ["486", "Omitida", "El proceso de WhatsApp está apagado en esta copia. No había cuentas para pasar a la cola."],
      ["484", "Parcial", "No pudo pasar 1 cuenta a la cola. Pasó 2 cuentas a la cola."],
    ]) {
      await user.click(screen.getByRole("button", { name: "Ejecución " + number }));
      const dialog = within(await screen.findByRole("dialog"));
      await dialog.findByText(note);
      expect(dialog.getByText(state)).toBeVisible();
      expect(dialog.queryByText(/traspaso fallido|Derivadas a otra copia/)).toBeNull();
      await user.keyboard("{Escape}");
    }
  });

  it.each([false, true])("conserva el tope de traspasos de la versión anterior sin frase de resultado (%s)", async exceeded => {
    const user = userEvent.setup();
    const job = scheduledJobsFixture.jobs.find(item => item.name === templates)!;
    const lastRun = { ...job.lastRun!, number: 484, outcome: "partial", reason: "handOverFailed", reasonText: null, resultText: undefined,
      affected: 0, unit: "cuentas", limitReached: false, failedScopes: 1000, failedScopesLimitReached: exceeded };
    const run = { ...lastRun, jobId: job.id, jobName: job.name, origin: "scheduled" };
    server.use(
      http.get("/api/platform/scheduled-jobs/" + job.id, () => HttpResponse.json({ ...job, state: "partial", lastRun, work: null })),
      http.get("/api/platform/scheduled-jobs/runs", () => HttpResponse.json({ items: [run], nextCursor: null, hasMore: false })),
    );
    renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByRole("button", { name: templates }));
    const expected = exceeded ? "más de 1.000 traspasos fallidos" : "1.000 traspasos fallidos";
    const jobDetail = within(await screen.findByRole("dialog"));
    expect(await jobDetail.findByText("0 cuentas")).toBeVisible();
    expect(jobDetail.getByText(expected)).toBeVisible();
    await user.click(jobDetail.getByRole("link", { name: "Ver historial" }));
    await user.click(await screen.findByRole("button", { name: "Ejecución 484" }));
    const runDetail = within(await screen.findByRole("dialog"));
    expect(await runDetail.findByText("0 cuentas")).toBeVisible();
    expect(runDetail.getByText(expected)).toBeVisible();
  });

  it("al quitar el permiso no conserva la ficha abierta ni lee el historial con Auditoría sola", async () => {
    const user = userEvent.setup();
    const view = renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByText(counter));
    await screen.findByText(/Falló en 1 organización/);
    await act(async () => { view.queryClient.setQueryData(currentUserQueryKey, platformOperatorReader); });
    await screen.findByText("No tenés permiso.");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(counter)).toBeNull();
    expect(currentAssistantContextOverride()).toBeUndefined();
    view.unmount();
    const read = vi.fn(() => HttpResponse.error());
    server.use(http.get("/api/platform/scheduled-jobs/*", read), http.get("/api/platform/scheduled-jobs", read));
    renderRouteWithProviders(path + "?trabajo=rate-limit.counter-cleanup", {
      ...baseline, me: { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.audit.read"] } },
    });
    await screen.findByText("No tenés permiso.");
    expect(read).not.toHaveBeenCalled();
  });

  it("no lee corridas de un trabajo que ya no está instalado", async () => {
    const read = vi.fn(() => HttpResponse.error());
    server.use(http.get("/api/platform/scheduled-jobs/runs", read));
    renderRouteWithProviders(path + "?trabajo=modulo.quitado", baseline);
    await screen.findByText("Este trabajo no está instalado.");
    expect(currentAssistantContextOverride()).toEqual({ screen: "platform.jobs", record: null });
    expect(read).not.toHaveBeenCalled();
  });

  it("permite reintentar y cambiar de vista con el teclado", async () => {
    const user = userEvent.setup();
    server.use(http.get("/api/platform/scheduled-jobs", () => HttpResponse.json({}, { status: 503 }), { once: true }));
    const { router } = renderRouteWithProviders(path, baseline);
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await screen.findByText(counter);
    screen.getByRole("button", { name: "Qué está trabado" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe(path + "/trabados"));
  });
});
