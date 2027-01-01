import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { helpdeskSettingsQueryKey } from "../api/helpdesk";
import { platformHelpdeskSettingsPath } from "../paths";

const path = "/api/platform/helpdesk/settings";
const data = {
  requestsPerHour: 10, maxCaptures: 5, maxCaptureMegabytes: 5, closedRetentionDays: 90,
  inactiveRetentionDays: 365, confirmationDays: 7, version: 41,
  dailyClassificationBudget: null, monthlyClassificationBudget: null, classificationCurrency: "USD",
};
const identity = (canManage: boolean) => ({
  ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
  effectivePermissions: { ...platformOperator.effectivePermissions, platform: [canManage ? "platform.settings.manage" : "platform.helpdesk.read"] },
});
const money = (amount: number) => ({ amount, currency: "USD" });
const review = () => screen.getByRole("button", { name: "Revisar cambios" });
const open = (read: object = data, denied = false) => {
  const put = vi.fn();
  server.use(http.get(path, () => HttpResponse.json(read)), http.put(path, async ({ request }) => {
    const body = await request.json();
    put(body);
    if (denied) return HttpResponse.json({ code: "Tenancy.Access.Wrong" }, { status: 403 });
    return HttpResponse.json({ ...data, dailyClassificationBudget: money(0), monthlyClassificationBudget: money(1), version: 42 });
  }));
  const view = renderRouteWithProviders(platformHelpdeskSettingsPath, { as: "platform-operator", me: identity(true) });
  return { ...view, user: userEvent.setup(), put };
};
async function enterBoth(user: ReturnType<typeof userEvent.setup>) {
  const daily = await screen.findByRole("textbox", { name: "Diario" });
  await waitFor(() => expect(daily).toBeEnabled());
  expect(daily).toHaveValue("");
  const monthly = screen.getByRole("textbox", { name: "Mensual" });
  expect(monthly).toHaveValue("");
  await user.type(daily, "0");
  expect(review()).toBeEnabled();
  expect(monthly).not.toBeInvalid();
  await user.click(review());
  await waitFor(() => expect(monthly).toHaveFocus());
  expect(monthly).toBeInvalid();
  expect(monthly).toHaveAccessibleDescription("Completá los dos importes. Para pausar, ingresá cero.");
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.type(monthly, "1");
  expect(monthly).not.toBeInvalid();
  await user.click(review());
  return within(await screen.findByRole("dialog", { name: "¿Guardar estos topes?" }));
}

describe("Clasificación con IA a cargo de Plataforma", () => {
  beforeEach(async () => {
    const catalog = referenceDataFixture();
    server.use(http.get("/api/reference-data", () => HttpResponse.json({ ...catalog, currencies: [...catalog.currencies,
      { ...catalog.currencies[0], code: "USD", numericCode: "840", displaySymbol: "USD", name: "Dólar", namePlural: "Dólares" }] })));
    await configureI18n(catalog.cultures);
    await changeCulture("es-AR");
  });

  it.each([390, 1440])("al cambiar solo presupuestos conserva cero, exige motivo y guarda sin reenviar video ni incidentes a %i", async width => {
    const restore = atWidth(width);
    try {
      const { user, put } = open({ ...data, dailyIncidentLimit: 37,
        videoMaxBytes: 3145728, videoMaxDurationSeconds: 180, videoGrantsPerHour: 13 });
      const dialog = await enterBoth(user);
      expect(dialog.getByText("Presupuesto diario")).toBeVisible();
      expect(dialog.getByText("Presupuesto mensual")).toBeVisible();
      const save = dialog.getByRole("button", { name: "Guardar cambios" });
      const reason = dialog.getByRole("textbox", { name: "Motivo" });
      await user.type(reason, "  ");
      expect(save).toBeDisabled();
      expect(put).not.toHaveBeenCalled();
      await user.type(reason, "Prueba de límites");
      await user.click(save);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      // Comparar el cuerpo entero con la lista de campos de escritura, sin copiar la respuesta ampliada.
      const { classificationCurrency: _currency, ...limits } = data;
      expect(put.mock.calls).toEqual([[{ ...limits, dailyClassificationBudget: money(0),
        monthlyClassificationBudget: money(1), reason: "Prueba de límites" }]]);
      expect(review()).toBeDisabled();
    } finally { restore(); }
  });

  it.each([390, 1440])("retira las acciones del pie al releer el permiso y las recupera sin guardar a %i", async width => {
    onTestFinished(atWidth(width));
    const { user, put } = open();
    const field = await screen.findByRole("textbox", { name: "Pedidos por hora" });
    await user.clear(field);
    await user.type(field, "11");
    const reviewButton = review();
    const discardButton = screen.getByRole("button", { name: "Descartar cambios" });
    expect(reviewButton).toBeEnabled();
    expect(discardButton).toBeEnabled();
    expect(screen.queryByRole("dialog")).toBeNull();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    server.use(http.get("/api/me", async () => {
      await pending;
      return HttpResponse.json(identity(true));
    }));
    try {
      fireEvent(document, new Event("visibilitychange"));
      await waitFor(() => expect(reviewButton).not.toBeInTheDocument());
      expect(discardButton).not.toBeInTheDocument();
      expect(put).not.toHaveBeenCalled();
    } finally { release(); }
    expect(await screen.findByRole("button", { name: "Revisar cambios" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Descartar cambios" })).toBeEnabled();
    expect(screen.getByRole("textbox", { name: "Pedidos por hora" })).toHaveValue("11");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("no ofrece guardar al revocar el permiso durante la revisión", async () => {
    const { user, put, queryClient } = open();
    await enterBoth(user);
    act(() => { queryClient.setQueryData(currentUserQueryKey, identity(false)); });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Diario" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([390, 1440])("revalidación al volver a %i: bloquea el clic y descarta el permiso anterior si otra cuenta retira gestión", async width => {
    onTestFinished(atWidth(width));
    const { user, put, queryClient } = open();
    const dialog = await enterBoth(user);
    await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "En revisión");
    const save = dialog.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeEnabled();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const previous = vi.fn(async () => {
      await pending;
      return HttpResponse.json(identity(true));
    });
    server.use(http.get("/api/me", previous));
    try {
      act(() => {
        window.dispatchEvent(new Event("focus"));
        save.click();
      });
      await waitFor(() => expect(previous).toHaveBeenCalledOnce());
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(put).not.toHaveBeenCalled();
      server.use(http.get("/api/me", () => HttpResponse.json(identity(false))));
      fireEvent(document, new Event("visibilitychange"));
      expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    } finally { release(); }
    await waitFor(() => expect(queryClient.getQueryData(helpdeskSettingsQueryKey)).toBeUndefined());
    expect(screen.queryByText("Presupuesto diario")).toBeNull();
    expect(screen.queryByLabelText("Diario")).toBeNull();
    expect(screen.queryByDisplayValue("En revisión")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("revalidación al volver: conserva cambios y motivo si sigue autorizado, sin guardar hasta confirmar", async () => {
    const { user, put } = open();
    const dialog = await enterBoth(user);
    await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "Borrador");
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    server.use(http.get("/api/me", async () => {
      await pending;
      return HttpResponse.json(identity(true));
    }));
    fireEvent(document, new Event("visibilitychange"));
    try {
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(put).not.toHaveBeenCalled();
    } finally { release(); }
    const restored = within(await screen.findByRole("dialog", { name: "¿Guardar estos topes?" }));
    expect(restored.getByRole("textbox", { name: "Motivo" })).toHaveValue("Borrador");
    await user.click(restored.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledOnce());
    expect(put).toHaveBeenCalledWith(expect.objectContaining({
      reason: "Borrador", dailyClassificationBudget: money(0), monthlyClassificationBudget: money(1), version: 41,
    }));
  });

  it("revalidación de lectura: no entrega un 200 de ajustes autorizado antes del retiro", async () => {
    const { queryClient, put } = open();
    const delivered = vi.fn();
    onTestFinished(queryClient.getQueryCache().subscribe(event => {
      if (event.type === "updated" && event.action.type === "success" &&
        event.query.queryKey === helpdeskSettingsQueryKey) delivered();
    }));
    server.use(http.get(path, () => {
      server.use(http.get("/api/me", () => HttpResponse.json(identity(false))));
      return HttpResponse.json(data);
    }));
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(delivered).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Diario")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    { width: 390, label: "Diario", key: "dailyClassificationBudget", other: "Presupuesto mensual", input: "0", amount: 0 },
    { width: 1440, label: "Mensual", key: "monthlyClassificationBudget", other: "Presupuesto diario", input: "15,75", amount: 15.75 },
  ])("edición parcial a $width: usa la moneda de Plataforma, omite el otro presupuesto y conserva la nueva versión", async ({
    width, label, key, other, input, amount,
  }) => {
    const restore = atWidth(width);
    try {
      const saved = { ...data, dailyClassificationBudget: money(2), monthlyClassificationBudget: money(12) };
      const { user, put } = open(saved);
      server.use(http.put(path, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json({ ...saved, [key]: money(amount), version: 41 + put.mock.calls.length });
      }));
      const field = await screen.findByRole("textbox", { name: label });
      await waitFor(() => expect(field).toBeEnabled());
      expect(field).toHaveAccessibleDescription("USD");
      await user.clear(field);
      await user.type(field, input);
      await user.click(review());
      const dialog = within(await screen.findByRole("dialog", { name: "¿Guardar estos topes?" }));
      expect(dialog.getByText(`Presupuesto ${label.toLowerCase()}`)).toBeVisible();
      expect(dialog.queryByText(other)).toBeNull();
      await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "Un período");
      await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      const { classificationCurrency: _currency, dailyClassificationBudget: _day, monthlyClassificationBudget: _month, ...general } = data;
      expect(put.mock.calls).toEqual([[{ ...general, [key]: money(amount), reason: "Un período" }]]);
      expect(screen.getByRole("textbox", { name: "Diario" })).toHaveValue(label === "Diario" ? "0,00" : "2,00");
      expect(screen.getByRole("textbox", { name: "Mensual" })).toHaveValue(label === "Mensual" ? "15,75" : "12,00");
      expect(review()).toBeDisabled();
      const requests = screen.getByRole("textbox", { name: "Pedidos por hora" });
      await user.clear(requests);
      await user.type(requests, "11");
      await user.click(review());
      await user.type(await screen.findByRole("textbox", { name: "Motivo" }), "Solo pedidos");
      await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(put).toHaveBeenCalledTimes(2);
      expect(put.mock.calls[1]).toEqual([{ ...general, requestsPerHour: 11, version: 42, reason: "Solo pedidos" }]);
    } finally { restore(); }
  });

  it("sin permiso de configuración no consulta el presupuesto aunque tenga lectura de Soporte", async () => {
    const read = vi.fn(() => HttpResponse.json(data));
    server.use(http.get(path, read));
    renderRouteWithProviders(platformHelpdeskSettingsPath, { as: "platform-operator", me: identity(false) });
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: "Diario" })).toBeNull();
  });

  it("tras un conflicto conserva el borrador hasta releer los dos importes y la moneda vigente", async () => {
    const { user } = open({ ...data, dailyClassificationBudget: money(2), monthlyClassificationBudget: money(12) });
    const field = await screen.findByRole("textbox", { name: "Diario" });
    await waitFor(() => expect(field).toHaveValue("2,00"));
    const conflict = vi.fn(() => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 }));
    server.use(http.put(path, conflict), http.get(path, () => HttpResponse.json({
      ...data, version: 42, classificationCurrency: "ARS",
      dailyClassificationBudget: { amount: 5, currency: "ARS" }, monthlyClassificationBudget: { amount: 18, currency: "ARS" },
    })));
    await user.clear(field);
    await user.type(field, "3");
    await user.click(review());
    await user.type(await screen.findByRole("textbox", { name: "Motivo" }), "Ajuste diario");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const reload = await screen.findByRole("button", { name: "Volver a leer" });
    expect(field).toHaveValue("3,00");
    expect(field).toHaveAccessibleDescription("USD");
    await user.click(reload);
    const discard = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await user.click(within(discard).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Diario" })).toHaveValue("5,00"));
    const monthly = screen.getByRole("textbox", { name: "Mensual" });
    expect(monthly).toHaveValue("18,00");
    expect(monthly).toHaveAccessibleDescription("ARS");
    expect(review()).toBeDisabled();
    expect(conflict).toHaveBeenCalledOnce();
  });

  it("acepta la respuesta anterior sin ofrecer ni enviar topes nuevos", async () => {
    const { dailyClassificationBudget: _day, monthlyClassificationBudget: _month, classificationCurrency: _currency, ...legacy } = data;
    const { user, put } = open(legacy);
    const field = await screen.findByRole("textbox", { name: "Pedidos por hora" });
    expect(screen.queryByText("Clasificación con IA")).toBeNull();
    await user.clear(field);
    await user.type(field, "11");
    await user.click(review());
    await user.type(await screen.findByRole("textbox", { name: "Motivo" }), "Compatibilidad");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put.mock.calls).toEqual([[{ ...legacy, requestsPerHour: 11, reason: "Compatibilidad" }]]));
  });

  it("no guarda un importe inválido ni modifica el mensual al descartar", async () => {
    const { user, put, container } = open({ ...data, dailyClassificationBudget: money(1), monthlyClassificationBudget: money(1) });
    const field = await screen.findByRole("textbox", { name: "Diario" });
    await waitFor(() => expect(field).toHaveValue("1,00"));
    await user.clear(field);
    await user.type(field, "-1");
    await user.tab();
    expect(field).not.toBeInvalid();
    expect(review()).toBeEnabled();
    await user.click(review());
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription("Ingresá un importe mayor o igual a cero.");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("textbox", { name: "Diario" })).toHaveValue("1,00");
    expect(screen.getByRole("textbox", { name: "Mensual" })).toHaveValue("1,00");
    expect(put).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("explica el máximo de cada presupuesto sin enviar el cambio", async () => {
    const { user, put } = open({ ...data, monthlyClassificationBudget: money(1) });
    const field = await screen.findByRole("textbox", { name: "Diario" });
    await waitFor(() => expect(field).toBeEnabled());
    await user.type(field, "1000000000000");
    await user.tab();
    expect(field).not.toBeInvalid();
    expect(review()).toBeEnabled();
    await user.click(review());
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription("Ingresá un importe menor que 1.000.000.000.000.");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("al revisar con Enter enfoca el importe ilegible y conserva el texto sin guardar", async () => {
    const { user, put } = open({ ...data, monthlyClassificationBudget: money(1) });
    const field = await screen.findByRole("textbox", { name: "Diario" });
    await waitFor(() => expect(field).toBeEnabled());
    await user.type(field, "abc");
    act(() => { review().focus(); });
    await user.keyboard("{Enter}");
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription("Ingresá un monto válido para la moneda elegida.");
    expect(field).toHaveValue("abc");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("un rechazo de autorización no confirma el cambio ni lo reenvía", async () => {
    const { user, put } = open(data, true);
    const dialog = await enterBoth(user);
    await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "Verificación");
    await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(put).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Se guardaron los topes de Soporte.")).toBeNull();
  });
});
