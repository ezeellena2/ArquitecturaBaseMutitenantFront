import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "@/app/routes";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import type { OpenRouterConnectionApi } from "@/shared/openrouter/connection";
import { OpenRouterConnectionProvider } from "@/shared/openrouter/OpenRouterConnection";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { domainPage } from "@/test/mocks/domainPage";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";

const readOnly: MeResponse = {
  ...businessE6Admin, permissions: ["settings.read"],
  effectivePermissions: { ...businessE6Admin.effectivePermissions, organization: ["settings.read"] },
};

beforeAll(async () => { await import("./SettingsPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(
    http.get("/api/organization/settings", () => HttpResponse.json({
      name: businessE6Admin.organizations[0].name,
      defaultCulture: "es-AR", defaultTimeZoneId: "America/Argentina/Buenos_Aires", defaultCurrency: "ARS", version: 12,
    })),
    http.get("/api/organization/settings/domains/paged", () => HttpResponse.json(domainPage([]))),
  );
});

function mount(me: MeResponse = businessE6Admin, scope: OpenRouterConnectionApi["scope"] = "organization") {
  const router = createMemoryRouter(routes, { initialEntries: ["/org/configuracion"] });
  const api: OpenRouterConnectionApi = {
    scope,
    get: vi.fn(async () => ({ version: 0, configured: false, lastTestedAtUtc: null, lastTestSucceeded: null, changedAtUtc: null })),
    test: vi.fn(), save: vi.fn(),
  };
  const { queryClient } = renderWithProviders(
    <OpenRouterConnectionProvider value={api}><RouterProvider router={router} /></OpenRouterConnectionProvider>,
    { as: "business-e6-admin", me },
  );
  return { api, router, queryClient };
}

describe("OpenRouter en Configuración de la organización", () => {
  it("ubica la conexión entre los datos y el dominio y mantiene separados ambos guardados", async () => {
    const { api } = mount();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Agregar clave" }));
    const panel = screen.getByText("Conexión con OpenRouter");
    expect(screen.getByText("Datos de la organización").compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.compareDocumentPosition(screen.getByText("Dominio de correo")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const field = screen.getByLabelText(/Clave de API/);
    expect(field.closest("form")).not.toBe(document.getElementById("settings-editor"));
    await user.type(field, "ejemplo-local");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("button", { name: "Agregar clave" })).toBeEnabled();
    expect(field).not.toBeInTheDocument();
    expect(api.test).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  });

  it("retira la clave al intentar navegar incluso si la persona decide quedarse", async () => {
    const { router } = mount();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Agregar clave" }));
    await user.type(screen.getByLabelText(/Clave de API/), "ejemplo-local");
    await user.click(within(screen.getByRole("navigation", { name: "General" })).getByRole("link", { name: "Inicio" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(router.state.location.pathname).toBe("/org/configuracion");
    await waitFor(() => expect(screen.getByLabelText(/Clave de API/)).toHaveValue(""));
  });

  it("al perder y recuperar el permiso exige otra consulta y descarta la clave", async () => {
    const { api, queryClient } = mount();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Agregar clave" }));
    const field = screen.getByLabelText(/Clave de API/);
    await user.type(field, "ejemplo-local");
    expect(api.get).toHaveBeenCalledTimes(1);
    act(() => { queryClient.setQueryData(currentUserQueryKey, readOnly); });
    await waitFor(() => expect(field).not.toBeInTheDocument());
    expect(api.get).toHaveBeenCalledTimes(1);
    act(() => { queryClient.setQueryData(currentUserQueryKey, businessE6Admin); });
    await user.click(await screen.findByRole("button", { name: "Agregar clave" }));
    expect(screen.getByLabelText(/Clave de API/)).toHaveValue("");
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("rechaza una prueba que termina en otra organización, incluso al regresar a la anterior", async () => {
    const { api, queryClient } = mount();
    const user = userEvent.setup();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    vi.mocked(api.test).mockImplementationOnce(async () => {
      await pending;
      return { success: true, testedAtUtc: "2026-12-31T10:00:00Z", testId: "00000000-0000-4000-8000-000000000111" };
    });
    await user.click(await screen.findByRole("button", { name: "Agregar clave" }));
    await user.type(screen.getByLabelText(/Clave de API/), "ejemplo-local");
    await user.click(screen.getByRole("button", { name: "Probar conexión" }));
    await waitFor(() => expect(api.test).toHaveBeenCalledOnce());
    const other = { ...businessE6Admin.organizations[0], id: "empresa-b" };
    act(() => { queryClient.setQueryData(currentUserQueryKey, {
      ...businessE6Admin, activeTenantId: other.id, organizations: [other],
    }); });
    const signal = vi.mocked(api.test).mock.calls[0][2];
    await waitFor(() => expect(signal.aborted).toBe(true));
    expect(screen.queryByText("Conexión con OpenRouter")).not.toBeInTheDocument();
    act(() => { queryClient.setQueryData(currentUserQueryKey, businessE6Admin); });
    await screen.findByRole("button", { name: "Agregar clave" });
    await act(async () => { finish(); await pending; });
    expect(screen.queryByText("Prueba correcta")).not.toBeInTheDocument();
    expect(api.save).not.toHaveBeenCalled();
  });

  it.each([
    ["solo lectura", readOnly, "organization"],
    ["conexión de Plataforma", businessE6Admin, "platform"],
  ] as const)("no consulta ni muestra la conexión con %s", async (_, me, scope) => {
    const { api } = mount(me, scope);
    expect(await screen.findByText("Dominio de correo")).toBeInTheDocument();
    expect(screen.queryByText("Conexión con OpenRouter")).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
