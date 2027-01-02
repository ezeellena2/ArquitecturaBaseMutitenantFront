import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { platformHelpdeskSettingsPath } from "../paths";

// B8c: un tope que preparó el Asistente entra en la pantalla sin guardar, con el motivo vacío.
const path = "/api/platform/helpdesk/settings";
const current = { requestsPerHour: 10, dailyIncidentLimit: 20, maxCaptures: 5, maxCaptureMegabytes: 5, closedRetentionDays: 90,
  inactiveRetentionDays: 365, confirmationDays: 7, videoMaxBytes: 104857600, videoMaxDurationSeconds: 300, videoGrantsPerHour: 10, version: 83 };
const proposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "helpdesk.settings.edit", version: 1, state: "new", baseVersion: 83,
  target: { id: "settings", label: "Configuración de Soporte", version: 83 }, confirmIn: "screen",
  values: [{ field: "requestsPerHour", value: 20, label: "20", before: "10" }, { field: "videoMaxMegabytes", value: 50, label: "50", before: "100" }] };
const me = { ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
  effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.manage"] } };

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function open(shown: object = proposal, put: () => Response = () => HttpResponse.json({ ...current, requestsPerHour: 20, videoMaxBytes: 52428800, version: 84 })) {
  const calls = { put: [] as unknown[], applied: [] as unknown[] };
  server.use(http.get(path, () => HttpResponse.json(current)),
    http.put(path, async ({ request }) => { calls.put.push(await request.json()); return put(); }),
    http.get("/api/platform/assistant/proposals/p-1", () => HttpResponse.json(shown)),
    http.post("/api/platform/assistant/proposals/p-1/applied", async ({ request }) => {
      calls.applied.push(await request.json());
      return HttpResponse.json({ ...shown, state: "applied" });
    }));
  renderRouteWithProviders(`${platformHelpdeskSettingsPath}?proposal=p-1`, { as: "platform-operator", me });
  return { calls, user: userEvent.setup() };
}

it("carga solo lo propuesto, muestra el antes y el después, y guarda con el motivo de la persona", async () => {
  const { calls, user } = open();
  expect(await screen.findByText("Propuesta del asistente")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Pedidos por hora" })).toHaveValue("20");
  expect(screen.getByRole("textbox", { name: "Tamaño máximo por video" })).toHaveValue("50");
  expect(screen.getByRole("textbox", { name: "Capturas por pedido" })).toHaveValue("5");
  expect(calls.put).toEqual([]);

  await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText("De 100 a 50 MiB")).toBeVisible();
  const reason = dialog.getByRole("textbox", { name: "Motivo" });
  expect(reason).toHaveValue("");
  const save = dialog.getByRole("button", { name: "Guardar cambios" });
  expect(save).toBeDisabled();
  await user.type(reason, "Más pedidos");
  await user.click(save);
  await waitFor(() => expect(calls.applied).toEqual([{ version: 84 }]));
  expect(calls.put).toEqual([expect.objectContaining({ requestsPerHour: 20, videoMaxBytes: 52428800, version: 83, reason: "Más pedidos" })]);
});

it("con una versión vieja avisa el conflicto y no la da por aplicada", async () => {
  const { calls, user } = open(proposal, () => HttpResponse.json({ code: "Request.ConcurrencyConflict", detail: "Cambió." }, { status: 409 }));
  await screen.findByText("Propuesta del asistente");
  await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
  const dialog = within(await screen.findByRole("dialog"));
  await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "Más pedidos");
  await user.click(dialog.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(calls.put).toHaveLength(1));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(calls.applied).toEqual([]);
});

it.each([{ ...proposal, state: "unavailable", unavailableReason: "version", values: [] }, { ...proposal, values: [{ field: "requestsPerHour", value: "veinte" }] }])(
  "no toca la pantalla si la propuesta ya no vale o no se puede mostrar", async shown => {
    const { calls } = open(shown);
    expect(await screen.findByRole("textbox", { name: "Pedidos por hora" })).toHaveValue("10");
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.queryByText("Propuesta del asistente")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Pedidos por hora" })).toHaveValue("10");
    expect(calls.put).toEqual([]);
  });
