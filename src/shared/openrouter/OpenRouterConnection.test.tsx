/** Prueba y guardado son operaciones distintas. Una clave de entrada nunca vuelve a la caché o al guardado. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { ReauthenticationCancelled } from "@/shared/api/recentAuthentication";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { OpenRouterConnectionApi, OpenRouterStatus, OpenRouterTestResult } from "./connection";
import { OpenRouterConnection, OpenRouterConnectionProvider } from "./OpenRouterConnection";

const empty: OpenRouterStatus = { configured: false, version: 0, changedAtUtc: null, lastTestedAtUtc: null, lastTestSucceeded: null };
const testedAtUtc = "2026-12-30T13:45:00Z";
const accepted = { success: true, testedAtUtc, testId: "00000000-0000-4000-8000-000000000801" };
const ready = { configured: true, version: 10, changedAtUtc: testedAtUtc, lastTestedAtUtc: testedAtUtc, lastTestSucceeded: true };
const sample = "solo-prueba-local";
const reason = "Prueba del acceso";
const click = async (name: string) => fireEvent.click(await screen.findByRole("button", { name }));
const write = (name: RegExp, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });

function setup(status = empty) {
  const get = vi.fn<OpenRouterConnectionApi["get"]>().mockResolvedValue(status);
  const test = vi.fn<OpenRouterConnectionApi["test"]>().mockResolvedValue(accepted);
  const save = vi.fn<OpenRouterConnectionApi["save"]>().mockResolvedValue(ready);
  const api: OpenRouterConnectionApi = { scope: "platform", get, test, save };
  const onDirty = vi.fn();
  const ref = { current: null as ((mode?: "discard") => void) | null };
  const panel = (value = api, sessionKey = "sesion") => <OpenRouterConnectionProvider value={value}>
    <OpenRouterConnection scope="platform" sessionKey={sessionKey} onDirty={onDirty} ref={ref} />
  </OpenRouterConnectionProvider>;
  const page = renderWithProviders(panel(), { as: "platform-operator" });
  return { ...page, api, get, test, save, panel, onDirty, ref };
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

async function submit() {
  await click("Configurar conexión");
  write(/Clave de API/, sample);
  await click("Probar conexión");
}

it("guarda con el comprobante y la versión probada sin conservar datos de entrada en las cachés", async () => {
  const { queryClient, test, save, onDirty } = setup();
  await submit();
  await screen.findByText("Prueba correcta");
  expect(test).toHaveBeenCalledWith({ version: 0, apiKey: sample }, expect.any(String), expect.any(AbortSignal));
  await click("Revisar y guardar");
  expect(save).not.toHaveBeenCalled();
  write(/Motivo/, reason);
  await click("Revisar y guardar");
  await screen.findByText("Conectada");
  expect(save).toHaveBeenCalledWith({ version: 0, reason, testId: accepted.testId }, expect.any(AbortSignal));
  await waitFor(() => expect(onDirty).toHaveBeenLastCalledWith(false));
  const cache = JSON.stringify([...queryClient.getQueryCache().getAll(), ...queryClient.getMutationCache().getAll()].map(entry => entry.state));
  for (const value of [sample, reason, accepted.testId]) expect(cache).not.toContain(value);
});

it("rechaza una rotación sin perder el acceso actual y relee la versión al probar la vigente", async () => {
  const { get, test, save } = setup(ready);
  test.mockResolvedValueOnce({ ...accepted, success: false, testId: null });
  await click("Renovar clave");
  write(/Nueva clave de API/, sample);
  write(/Motivo/, reason);
  await click("Probar nueva clave");
  await screen.findByText(/La conexión anterior sigue vigente/);
  await click("Cancelar");
  get.mockResolvedValue({ ...ready, version: 11 });
  test.mockResolvedValue({ ...accepted, testId: null });
  await click("Probar conexión");
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  expect(test.mock.calls[1]?.[0]).toEqual({ version: 10 });
  await click("Renovar clave");
  write(/Nueva clave de API/, sample);
  write(/Motivo/, reason);
  await click("Probar nueva clave");
  await screen.findByText("Revisar acceso");
  expect(test.mock.calls[2]?.[0].version).toBe(11);
  expect(save).not.toHaveBeenCalled();
});

it("vence el comprobante al recibir un conflicto y exige otra prueba sobre la versión actual", async () => {
  const { save, get } = setup();
  save.mockRejectedValueOnce(new ApiError(409, { detail: sample }));
  await submit();
  await screen.findByText("Prueba correcta");
  write(/Motivo/, reason);
  await click("Revisar y guardar");
  await screen.findByText("Volvé a probar");
  expect(screen.queryByText(sample)).toBeNull();
  get.mockResolvedValue(ready);
  await click("Volver a leer");
  await screen.findByText("Conectada");
  expect(screen.queryByRole("button", { name: "Revisar y guardar" })).toBeNull();
});

it.each(["permiso", "sesión", "descarte", "ámbito"])("descarta resultados en vuelo al cambiar %s", async change => {
  const { ref, rerender, panel, api, test, queryClient } = setup();
  let release!: (value: OpenRouterTestResult) => void;
  test.mockReturnValue(new Promise(resolve => { release = resolve; }));
  await submit();
  await waitFor(() => expect(test).toHaveBeenCalledTimes(1));
  const pending = test.mock.calls[0]![2];
  expect((screen.getByLabelText(/Clave de API/) as HTMLInputElement).value).toBe("");
  if (change === "permiso") act(() => queryClient.setQueryData(currentUserQueryKey,
    { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: [] } }));
  if (change === "sesión") rerender(panel(api, "otra"));
  if (change === "ámbito") rerender(panel({ ...api, scope: "organization" }));
  if (change === "descarte") act(() => ref.current?.());
  await waitFor(() => expect(pending.aborted).toBe(true));
  await act(async () => release(accepted));
  expect(screen.queryByText("Prueba correcta")).toBeNull();
  expect(screen.queryByLabelText(/Motivo/)).toBeNull();
});

it("cancelar la confirmación de identidad no guarda ni repite la clave", async () => {
  const { test, save } = setup();
  test.mockRejectedValueOnce(new ReauthenticationCancelled());
  await submit();
  const region = within(await screen.findByRole("region", { name: "Conexión con OpenRouter" }));
  await waitFor(() => expect(region.getByRole("button", { name: "Probar conexión" })).toBeEnabled());
  expect(test).toHaveBeenCalledTimes(1);
  expect(region.getByLabelText(/Clave de API/)).toHaveValue("");
  expect(save).not.toHaveBeenCalled();
});

it("al descartar una renovación elimina también el motivo y la prueba anterior", async () => {
  const { ref, onDirty } = setup(ready);
  await click("Renovar clave");
  write(/Nueva clave de API/, sample);
  write(/Motivo/, reason);
  await click("Probar nueva clave");
  await screen.findByText("Prueba correcta");
  act(() => ref.current?.("discard"));
  await screen.findByText("Conectada");
  expect(onDirty).toHaveBeenLastCalledWith(false);
  await click("Renovar clave");
  expect(screen.getByLabelText(/Motivo/)).toHaveValue("");
  expect(screen.getByLabelText(/Nueva clave de API/)).toHaveValue("");
});

it("otra versión mientras se edita retira la prueba y recién permite reintentar con la lectura nueva", async () => {
  const { get, queryClient, test } = setup();
  await submit();
  await screen.findByText("Prueba correcta");
  get.mockResolvedValue(ready);
  await act(async () => { await queryClient.invalidateQueries({ queryKey: ["openRouter"] }); });
  await click("Volver a leer");
  await click("Renovar clave");
  write(/Nueva clave de API/, sample);
  write(/Motivo/, reason);
  await click("Probar nueva clave");
  await screen.findByText("Prueba correcta");
  expect(test.mock.calls.map(call => call[0].version)).toEqual([0, ready.version]);
});

it("conserva la espera sin divulgar la clave repetida en un error del transporte", async () => {
  const { test, queryClient } = setup();
  test.mockRejectedValue(new ApiError(429, { detail: sample, errors: { apiKey: [sample] }, retryAfter: 9 }));
  await submit();
  await screen.findByRole("alert");
  const cached = queryClient.getMutationCache().getAll().find(entry => entry.state.status === "error")?.state.error;
  expect(cached).toMatchObject({ status: 429, problem: { retryAfter: 9 } });
  expect(JSON.stringify(cached)).not.toContain(sample);
});
