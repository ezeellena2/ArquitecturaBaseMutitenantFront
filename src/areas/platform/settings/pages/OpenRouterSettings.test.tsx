/** El permiso de Plataforma y su confirmación protegen la conexión, aun con el resto de los módulos apagados. */
import { act, fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { routesForHost } from "@/app/routes";
import { api as client } from "@/shared/api/httpClient";
import { changeCulture, configureI18n } from "@/shared/i18n";
import type { OpenRouterConnectionApi, OpenRouterStatus } from "@/shared/openrouter/connection";
import { OpenRouterConnectionProvider } from "@/shared/openrouter/OpenRouterConnection";
import { mainSiteHost } from "@/tenancy/publicSite";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { platformSettingsFixture } from "@/test/mocks/platformSettings";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";

const manage = { ...platformOperator, features: [], moduleCapabilities: [],
  effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.manage"] } };
const read = { ...manage, effectivePermissions: { ...manage.effectivePermissions, platform: ["platform.settings.read"] } };
const state: OpenRouterStatus = { version: 0, configured: false, lastTestedAtUtc: null, changedAtUtc: null, lastTestSucceeded: null };
const title = "Conexión con OpenRouter";
const at = "2026-12-30T10:30:00Z";
const proof = "00000000-0000-4000-8000-000000000007";
const connection = "/api/platform/settings";
const saved = vi.fn();
const unrelated = vi.fn();

beforeEach(async () => {
  vi.clearAllMocks();
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(
    http.get(connection, () => HttpResponse.json(platformSettingsFixture)),
    http.get(connection + "/integrations/jira", () => HttpResponse.json({ version: 0, configured: false })),
    http.put(connection, () => { unrelated(); return HttpResponse.json({ version: 3 }); }),
    http.post("/api/platform/reauthentication", () => HttpResponse.json({})),
  );
});

function mount(me = manage, enabled = true) {
  const router = createMemoryRouter(routesForHost(mainSiteHost), { initialEntries: ["/plataforma/configuracion"] });
  const get = vi.fn(async () => state);
  const path = connection + "/integrations/openrouter";
  const challenge = () => HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired" }, { status: 403 });
  let attemptKey: string | null = null;
  server.use(
    http.post(path + "/test", ({ request }) => {
      const key = request.headers.get("Idempotency-Key");
      if (!attemptKey) { attemptKey = key; return challenge(); }
      expect(key).toBe(attemptKey);
      return HttpResponse.json({ success: true, testId: proof, testedAtUtc: at });
    }),
    http.put(path, () => challenge(), { once: true }),
    http.put(path, async ({ request }) => {
      saved(await request.json());
      return HttpResponse.json({ configured: true, version: 1, changedAtUtc: at, lastTestedAtUtc: at, lastTestSucceeded: true });
    }),
  );
  const api: OpenRouterConnectionApi = {
    scope: "platform", get,
    test: (body, key, signal) => client.post(path + "/test", body, { headers: { "Idempotency-Key": key }, signal }),
    save: (body, signal) => client.put(path, body, { signal }),
  };
  const page = <RouterProvider router={router} />;
  renderWithProviders(enabled ? <OpenRouterConnectionProvider value={api}>{page}</OpenRouterConnectionProvider> : page,
    { as: "platform-operator", me });
  return { router, get };
}

async function confirm() {
  const dialog = within(await screen.findByRole("dialog", { name: "Confirmá que sos vos" }));
  fireEvent.change(dialog.getByLabelText("Código 1"), { target: { value: "301206" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
}

async function edit() {
  await screen.findByText("Conectá la cuenta de Plataforma");
  const panel = within(screen.getByRole("region", { name: title }));
  fireEvent.click(await panel.findByRole("button", { name: "Configurar conexión" }));
  fireEvent.change(panel.getByLabelText(/Clave de API/), { target: { value: "ejemplo-ficticio" } });
  return panel;
}

it("pide identidad al probar y guardar, sin modificar Jira o la configuración general", async () => {
  mount();
  const panel = await edit();
  fireEvent.click(panel.getByRole("button", { name: "Probar conexión" }));
  await confirm();
  await panel.findByText("Prueba correcta");
  fireEvent.change(panel.getByLabelText(/Motivo/), { target: { value: "Conectar cuenta" } });
  fireEvent.click(panel.getByRole("button", { name: "Revisar y guardar" }));
  expect(saved).not.toHaveBeenCalled();
  await confirm();
  await panel.findByText("Conectada");
  expect(saved).toHaveBeenCalledExactlyOnceWith({ version: 0, testId: proof, reason: "Conectar cuenta" });
  expect(unrelated).not.toHaveBeenCalled();
  expect(screen.getByRole("region", { name: "Conexión con Jira" })).toBeVisible();
});

it("retira la clave apenas se intenta navegar, incluso al optar por seguir editando", async () => {
  const { router } = mount();
  const panel = await edit();
  await act(async () => { await router.navigate("/plataforma"); });
  const dialog = within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" }));
  fireEvent.click(dialog.getByRole("button", { name: "Seguir editando" }));
  expect(panel.getByLabelText(/Clave de API/)).toHaveValue("");
});

it.each([true, false])("omite el bloque y su lectura sin gestión o sin transporte (transporte %s)", async enabled => {
  const { get } = mount(enabled ? read : manage, enabled);
  await screen.findByText(enabled ? "Solo lectura" : "Conexión con Jira");
  expect(screen.queryByText(title)).toBeNull();
  expect(get).not.toHaveBeenCalled();
});
