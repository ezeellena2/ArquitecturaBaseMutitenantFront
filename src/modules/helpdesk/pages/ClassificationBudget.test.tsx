import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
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
  expect(review()).toBeDisabled();
  await user.type(monthly, "1");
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

  it("no ofrece guardar al revocar el permiso durante la revisión", async () => {
    const { user, put, queryClient } = open();
    await enterBoth(user);
    act(() => { queryClient.setQueryData(currentUserQueryKey, identity(false)); });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Diario" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    expect(put).not.toHaveBeenCalled();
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
    expect(review()).toBeDisabled();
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
    expect(field).toHaveAccessibleDescription("Ingresá un importe menor que 1.000.000.000.000.");
    expect(review()).toBeDisabled();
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
