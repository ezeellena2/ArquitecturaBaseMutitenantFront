import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { platformHelpdeskSettingsPath } from "../paths";

const path = "/api/platform/helpdesk/settings";
const limits = { requestsPerHour: 9, maxCaptures: 3, maxCaptureMegabytes: 4, closedRetentionDays: 90,
  inactiveRetentionDays: 210, confirmationDays: 7, version: 83 };
const videos = { videoMaxBytes: 104857600, videoMaxDurationSeconds: 300, videoGrantsPerHour: 10 };
const size = "Tamaño máximo por video";
const duration = "Duración máxima";
const grants = "Permisos de carga por hora";
const review = () => screen.getByRole("button", { name: "Revisar cambios" });
const me = (permission: string) => ({
  ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
  effectivePermissions: { ...platformOperator.effectivePermissions, platform: [permission] },
});

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function open(video: Partial<typeof videos> & { videoTools?: string } = videos) {
  const current = { ...limits, ...video, dailyIncidentLimit: 23 };
  const put = vi.fn();
  server.use(http.get(path, () => HttpResponse.json(current)), http.put(path, async ({ request }) => {
    const body = await request.json();
    put(body);
    return HttpResponse.json({ ...current, ...body as object, version: 84 });
  }));
  const user = userEvent.setup();
  const view = renderRouteWithProviders(platformHelpdeskSettingsPath, { as: "platform-operator", me: me("platform.settings.manage") });
  async function enter(name: string, value: string) {
    const field = await screen.findByRole("textbox", { name });
    await user.clear(field);
    await user.type(field, value);
    return field;
  }
  return { user, enter, put, queryClient: view.queryClient };
}

it.each([390, 1440])("Videos a %i revisa en MiB y minutos, guarda solo los cambios y usa la versión nueva", async width => {
  const restore = atWidth(width);
  try {
    const { user, enter, put } = open();
    expect(await screen.findByRole("textbox", { name: size })).toHaveValue("100");
    expect(screen.getByRole("textbox", { name: duration })).toHaveValue("5");
    expect(screen.getByRole("textbox", { name: grants })).toHaveValue("10");
    await enter(size, "1");
    await enter(duration, "10");
    await user.click(review());
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("De 100 a 1 MiB")).toBeVisible();
    expect(dialog.getByText("De 5 a 10 minutos")).toBeVisible();
    expect(dialog.queryByText(grants)).toBeNull();
    const save = dialog.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeDisabled();
    await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "  Ajuste  ");
    await user.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(put.mock.calls).toEqual([[{ ...limits, videoMaxBytes: 1048576, videoMaxDurationSeconds: 600, reason: "Ajuste" }]]);
    expect(review()).toBeDisabled();
    await enter(grants, "100");
    await user.click(review());
    const second = within(await screen.findByRole("dialog"));
    expect(second.getByText("De 10 a 100 permisos")).toBeVisible();
    await user.type(second.getByRole("textbox", { name: "Motivo" }), "Ensayo");
    await user.click(second.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(put.mock.calls[1]).toEqual([{ ...limits, version: 84, videoGrantsPerHour: 100, reason: "Ensayo" }]);
  } finally { restore(); }
});

it("Videos rechaza fracciones y topes fuera del rango y retira la revisión al perder gestión", async () => {
  const { user, enter, put, queryClient } = open();
  const first = await enter(size, "101");
  await enter(duration, "1,5");
  await enter(grants, "0");
  await user.click(review());
  expect(await screen.findAllByText("Elegí un número entero entre 1 y 100.")).toHaveLength(2);
  expect(screen.getByText("Elegí un número entero entre 1 y 10.")).toBeVisible();
  expect(first).toHaveFocus();
  await enter(size, "100");
  await enter(duration, "1");
  await enter(grants, "1");
  await user.click(review());
  expect(await screen.findByText("De 5 a 1 minuto")).toBeVisible();
  act(() => { queryClient.setQueryData(currentUserQueryKey, me("platform.helpdesk.read")); });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByRole("textbox", { name: size })).toBeNull();
  expect(put).not.toHaveBeenCalled();
});

it("Videos no inventa valores cuando la versión anterior no los informa", async () => {
  open({});
  expect(await screen.findByRole("textbox", { name: "Pedidos por hora" })).toBeVisible();
  expect(screen.queryByText("Videos")).toBeNull();
  expect(review()).toBeDisabled();
});

it.each([
  ["NotConfigured", /Falta instalar FFmpeg/], ["Missing", /no encuentra FFmpeg y FFprobe/], ["Ready", undefined], [undefined, undefined],
] as const)("avisa si el servidor no puede recibir videos, estado %s", async (videoTools, notice) => {
  open({ ...videos, videoTools });
  await screen.findByRole("textbox", { name: size });
  if (notice) expect(screen.getByText(notice)).toBeVisible();
  else expect(screen.queryByText(/FFmpeg/)).toBeNull();
});
