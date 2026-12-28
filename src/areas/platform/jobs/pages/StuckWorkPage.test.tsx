/// La vista respeta el orden y los totales del servidor y solo consulta mientras hay una acción.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator, platformOperatorReader } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { stuckWorkFixture, upToDateWorkFixture } from "@/test/mocks/platformJobFixtures";
import { platformJobsHandlers } from "@/test/mocks/platformJobs";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const path = "/plataforma/trabajos/trabados";
const technical = "/plataforma/trabajos/tecnico";
const api = "/api/platform/stuck-work";
const operator = { as: "platform-operator" } as const;

beforeAll(async () => { await Promise.all([import("./StuckWorkPage"), import("./TechnicalWorkPage")]); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(...platformJobsHandlers());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Qué está trabado", () => {
  it("respeta el orden de atención, el tope y los dos filtros", async () => {
    const user = userEvent.setup();
    const { container } = renderRouteWithProviders(path, operator);
    await screen.findByText("Solo lo que requiere atención");
    const crumbs = screen.getByRole("navigation", { name: "Migas de pan" });
    expect(crumbs).toHaveTextContent("Qué está trabado");
    expect(within(crumbs).getByRole("link", { name: "Trabajos" })).toHaveAttribute("href", "/plataforma/trabajos");
    const names = screen.getAllByRole("button", { name: /^(Archivos|Correos y mensajes|Difusiones)$/ });
    expect(names.map(button => button.textContent)).toEqual(["Difusiones", "Correos y mensajes", "Archivos"]);
    expect(screen.getByText(/más de 1.000 envíos/i)).toBeVisible();
    expect(screen.queryByText("Cuentas y bajas")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Ver todas" }));
    expect(await screen.findByText("Cuentas y bajas")).toBeVisible();
    await choose(user, "Todas", "Requieren atención");
    expect(screen.queryByText("Cuentas y bajas")).toBeNull();
    await choose(user, "Requieren atención", "Todas");
    expect(await screen.findByText("Cuentas y bajas")).toBeVisible();
  });

  it.each([false, true])("aplica el tope por separado a personas y organizaciones en la lista y la ficha (%s)", async exceeded => {
    const user = userEvent.setup();
    const functions = stuckWorkFixture.functions.map(row => {
      if (row.key === "whatsapp.broadcasts") return { ...row, people: 1000, peopleLimitReached: exceeded };
      if (row.key === "files") return { ...row, items: 1000, unit: "archivos", limitReached: true,
        organizations: 1000, organizationsLimitReached: exceeded };
      return row;
    });
    server.use(http.get(api, () => HttpResponse.json({ ...stuckWorkFixture, functions })));
    renderRouteWithProviders(path, operator);
    expect(await screen.findByText("1 difusión")).toBeVisible();
    expect(screen.getByText("más de 1.000 archivos")).toBeVisible();
    const files = within(screen.getByRole("row", { name: /más de 1\.000 archivos/ }));
    expect(files.getByText(exceeded ? "más de 1.000 organizaciones" : "1.000 organizaciones")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Difusiones" }));
    const detail = within(await screen.findByRole("dialog"));
    expect(await detail.findByText("1 difusión")).toBeVisible();
    expect(detail.getByText(exceeded ? "más de 1.000 personas" : "1.000 personas")).toBeVisible();
  });

  it("busca también lo que incluye una función fuera del filtro y lo restaura al borrar", async () => {
    const user = userEvent.setup();
    const healthy = upToDateWorkFixture.functions.find(row => row.key === "deliveries")!;
    const other = stuckWorkFixture.functions.filter(row => row.key !== healthy.key);
    server.use(http.get(api, () => HttpResponse.json({ ...stuckWorkFixture, attention: 2, functions: [...other, healthy] })));
    renderRouteWithProviders(path, operator);
    await screen.findByText("Difusiones");
    expect(screen.queryByText(healthy.name)).toBeNull();
    const search = screen.getByRole("searchbox");
    await user.type(search, "codigo");
    expect(await screen.findByText(healthy.name)).toBeVisible();
    expect(screen.queryByText("Difusiones")).toBeNull();
    await user.type(search, "zzz");
    expect(await screen.findByRole("button", { name: "Limpiar filtros" })).toBeVisible();
    await user.clear(search);
    expect(await screen.findByText("Difusiones")).toBeVisible();
    expect(screen.queryByText(healthy.name)).toBeNull();
  });

  it("abre con teclado, relee los datos de la ficha y devuelve el foco al cerrar", async () => {
    const user = userEvent.setup();
    renderRouteWithProviders(path, operator);
    const trigger = await screen.findByRole("button", { name: "Archivos" });
    const measurement = "Revisamos los pedidos de borrado que siguen pendientes.";
    const functions = stuckWorkFixture.functions.map(row => ({ ...row, measurement }));
    server.use(http.get(api, () => HttpResponse.json({ ...stuckWorkFixture, functions })));
    trigger.focus();
    await user.keyboard("{Enter}");
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText(measurement)).toBeVisible();
    expect(dialog.queryByText("Ver por organización")).toBeNull();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("abre la ficha enlazada en el teléfono y lleva a los horarios de la función", async () => {
    asPhone();
    const { container } = renderRouteWithProviders(path + "?funcion=deliveries", operator);
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByRole("link", { name: "Limpieza de envíos viejos" }))
      .toHaveAttribute("href", "/plataforma/trabajos?trabajo=messaging.outbox-retention");
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();
  });

  it("si todo está al día muestra todas las funciones y explica la ventana", async () => {
    server.use(...platformJobsHandlers({ upToDate: true }));
    renderRouteWithProviders(path, operator);
    expect(await screen.findByText("No encontramos nada frenado")).toBeVisible();
    expect(screen.getByText("Miramos lo que tenía que pasar en los últimos 30 días.")).toBeVisible();
    expect(screen.getByText("Cuentas y bajas")).toBeVisible();
    expect(screen.queryByText("Ver todas")).toBeNull();
  });

  it("sin medición no anuncia que esté todo al día aunque no haya alertas", async () => {
    const functions = upToDateWorkFixture.functions.map(row => row.key === "accounts" ? { ...row, state: "noData" } : row);
    server.use(http.get(api, () => HttpResponse.json({ ...upToDateWorkFixture, functions })));
    renderRouteWithProviders(path, operator);
    expect(await screen.findByText("Sin datos")).toBeVisible();
    expect(screen.queryByText("No encontramos nada frenado")).toBeNull();
  });

  it("una actualización fallida retira el resultado anterior y permite reintentar", async () => {
    const user = userEvent.setup();
    server.use(...platformJobsHandlers({ upToDate: true }));
    renderRouteWithProviders(path, operator);
    await screen.findByText("No encontramos nada frenado");
    server.use(http.get(api, () => new HttpResponse(null, { status: 503 })));
    await user.click(screen.getByRole("button", { name: "Actualizar" }));
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByText("No encontramos nada frenado")).toBeNull();
    expect(screen.queryByText("Al día")).toBeNull();
    server.use(...platformJobsHandlers());
    await user.click(retry);
    await screen.findByText("Difusiones");
  });

  it.each([path, technical])("al consultar %s deja el aviso de más de treinta días al pie de la tabla", async url => {
    renderRouteWithProviders(url, operator);
    const older = await screen.findByText("Hay 1 pedido más viejo sin resolver");
    const footer = url === path ? screen.getByRole("link", { name: "Detalle técnico" })
      : screen.getByText("El motivo de cada falla está en los registros del servidor.");
    expect(footer.compareDocumentPosition(older)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("distingue los pedidos viejos, las colas apagadas y las que nadie escucha en esta copia", async () => {
    const user = userEvent.setup();
    const { container } = renderRouteWithProviders(path, operator);
    await user.click(await screen.findByRole("link", { name: "Detalle técnico" }));
    expect(await screen.findByText("files.delete-stored-files")).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Detalle técnico");
    expect(screen.getByText("Hay 1 pedido más viejo sin resolver")).toBeVisible();
    expect(screen.getByText("Apagada")).toBeVisible();
    expect(screen.getByText("Sin escucha")).toBeVisible();
    expect(screen.getByText("Sin medición")).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir Hangfire" })).toHaveAttribute("href", "/ops/hangfire");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin Auditoría no ofrece Hangfire y al perder Trabajos retira el diagnóstico", async () => {
    const me = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.jobs.read"] } };
    const { queryClient } = renderRouteWithProviders(technical, { ...operator, me });
    await screen.findByText("files.delete-stored-files");
    expect(screen.queryByText("Abrir Hangfire")).toBeNull();
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, platformOperatorReader); });
    await screen.findByText("No tenés permiso.");
    expect(screen.queryByText("files.delete-stored-files")).toBeNull();
  });

  it("no deja consultas periódicas tras veinte idas y vueltas al detalle técnico", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const calls: string[] = [];
    const record = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      if (url.pathname.startsWith(api) || url.pathname === "/api/platform/scheduled-jobs") calls.push(url.pathname);
    };
    server.events.on("request:start", record);
    try {
      const { router, queryClient } = renderRouteWithProviders(path, operator);
      await screen.findByText("Difusiones");
      for (let i = 0; i < 20; i++) {
        await act(() => router.navigate(technical));
        await screen.findByText("files.delete-stored-files");
        await act(() => router.navigate(path));
        await screen.findByText("Difusiones");
      }
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(calls.filter(url => url === api + "/technical").length).toBeGreaterThanOrEqual(20);
      const before = calls.length;
      await act(() => vi.advanceTimersByTimeAsync(600_000));
      expect(calls).toHaveLength(before);
    } finally {
      server.events.removeListener("request:start", record);
    }
  }, 30_000);
});
