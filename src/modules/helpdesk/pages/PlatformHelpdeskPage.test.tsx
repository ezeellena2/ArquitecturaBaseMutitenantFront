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
import { platformHelpdeskPath, platformHelpdeskSettingsPath, platformRequestPath } from "../paths";

// Una sola capacidad instalada con dos permisos que no se implican entre sí.
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

const inbox = "/api/platform/helpdesk/requests";
const settings = "/api/platform/helpdesk/settings";
const row = {
  id: "00000000-0000-4000-8000-000000001234", title: "No carga el resumen", type: "Problem",
  status: "Received", receivedAtUtc: "2026-12-26T15:00:00Z", isPrivate: true, deliveryState: "Pending",
  organizationName: "Bosque", organizationId: "00000000-0000-4000-8000-000000000001",
};
const limits = { requestsPerHour: 10, maxCaptures: 5, maxCaptureMegabytes: 5, closedRetentionDays: 90, inactiveRetentionDays: 365, version: 41 };
const operator = (...platform: string[]) => ({
  ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform },
  moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: true, canReadUsage: false }],
});
function renderOperator(route: string, permission = "platform.helpdesk.read", ...others: string[]) {
  const me = operator(permission, ...others);
  return { ...renderRouteWithProviders(route, { as: "platform-operator", me }), user: userEvent.setup() };
}
const older = { ...row, id: "00000000-0000-4000-8000-000000001236", title: "No descarga el informe",
  number: "SOP-1", receivedAtUtc: "2024-12-26T15:00:00Z", deliveryState: "Delivered" };
const fileId = "00000000-0000-4000-8000-000000000003";
function batch(items: typeof row[], nextCursor: string | null = null, total = items.length,
  pending = items.filter(item => item.deliveryState === "Pending").length) {
  return HttpResponse.json({
    requests: { items, nextCursor, hasMore: !!nextCursor, totalCount: Math.min(1000, total), totalCapped: total > 1000 },
    openCount: Math.min(1000, total), openCapped: total > 1000,
    pendingDeliveryCount: Math.min(1000, pending), pendingDeliveryCapped: pending > 1000,
  });
}
function showInbox(items: typeof row[]) {
  server.use(http.get(inbox, () => batch(items)));
}
function showOlderDetail(viewCaptures = true) {
  server.use(http.get(inbox + "/" + older.id, () => HttpResponse.json({
    request: { id: older.id, number: older.number, title: older.title, type: older.type, status: older.status,
      isPrivate: older.isPrivate, createdAtUtc: older.receivedAtUtc, statusChangedAtUtc: older.receivedAtUtc },
    description: "No recibí el informe anterior.", origin: "Web", organizationName: older.organizationName,
    deliveryState: older.deliveryState, jiraLink: "https://jira.example.test/browse/SOP-1",
    captures: [{ fileId, position: 1 }], can: { viewCaptures },
  })));
}

describe("Soporte en Plataforma", () => {
  it.each([
    { width: 390, total: 1000, label: "1.000 pedidos · 1.000 abiertos" },
    { width: 1440, total: 1001, label: "Más de 1.000 pedidos · más de 1.000 abiertos" },
  ])("continúa desde el último pedido sin repetirlo con $total resultados a $width", async ({ width, total, label }) => {
    const restore = atWidth(width);
    const calls: URLSearchParams[] = [];
    const cursor = "grupo+/=";
    server.use(http.get(inbox, ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      return params.has("after") ? batch([row, older], null, total) : batch([row], cursor, total);
    }));
    try {
      const { user, router } = renderOperator(platformHelpdeskPath + "?status=Open&organizationId=" + row.organizationId,
        "platform.helpdesk.read", "platform.tenants.read");
      await screen.findByText(label + " · 1 falta pasarlo a Jira");
      await user.click(screen.getByRole("button", { name: "Ver más" }));
      const next = await screen.findByText(older.title);
      expect(screen.getByText(row.title).compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
      const filters = { status: "Open", organizationId: row.organizationId, sort: "-receivedAt", limit: "10" };
      expect(calls.map(params => Object.fromEntries(params))).toEqual([filters, { ...filters, after: cursor }]);
      expect(router.state.location.search).not.toContain("after");
      if (width === 1440) {
        await user.click(screen.getByRole("button", { name: "Pedido" }));
        await waitFor(() => expect(calls).toHaveLength(3));
        expect(Object.fromEntries(calls[2])).toEqual({ ...filters, sort: "title" });
        expect(screen.queryByText(older.title)).toBeNull();
      }
    } finally { restore(); }
  });

  it("busca y abre un pedido antiguo fuera de la primera tanda sin habilitar el filtro de organizaciones", async () => {
    const requests: URLSearchParams[] = [];
    const organizations = vi.fn(() => HttpResponse.json({ items: [] }));
    server.use(http.get("/api/platform/tenants/paged", organizations), http.get(inbox, ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      return params.get("search") === older.number ? batch([older]) : batch([{ ...row, deliveryState: "Delivered" }], "siguiente", 1200);
    }));
    showOlderDetail(false);
    const { user, router } = renderOperator(platformHelpdeskPath + "?type=Problem&deliveryState=Delivered&organizationId=" + row.organizationId);
    await screen.findByText(row.title);
    await user.type(screen.getByRole("searchbox", { name: "Buscar por título o número" }), older.number);
    expect(screen.queryByText(row.title)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
    await user.click(await screen.findByText(older.title));
    await screen.findByText("No recibí el informe anterior.");
    expect(router.state.location.pathname).toBe(platformRequestPath(older.id));
    expect(screen.queryByRole("button", { name: "Ver captura 1" })).toBeNull();
    expect(Object.fromEntries(requests.at(-1)!)).toEqual({
      type: "Problem", deliveryState: "Delivered", sort: "-receivedAt", search: older.number, limit: "10",
    });
    expect(organizations).not.toHaveBeenCalled();
  });

  it("descarta la tanda en curso y los tres totales cuando se retira el permiso de lectura", async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const read = vi.fn(async () => {
      await pending;
      return batch([older], null, 1002, 1001);
    });
    server.use(http.get(inbox, ({ request }) => new URL(request.url).searchParams.has("after")
      ? read() : batch([row], "más", 1002, 1001)));
    const { user, queryClient } = renderOperator(platformHelpdeskPath);
    try {
      await screen.findByText(/más de 1\.000 faltan pasar a Jira/);
      await user.click(screen.getByRole("button", { name: "Ver más" }));
      await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
      act(() => { queryClient.setQueryData(currentUserQueryKey, operator("platform.settings.manage")); });
      await waitFor(() => expect(screen.queryByText(row.title)).toBeNull());
    } finally { release(); }
    expect(screen.queryByText(/1\.000/)).toBeNull();
    expect(screen.queryByText(older.title)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
  });

  it("SP-08 solicita la captura al abrirla y retira imagen, vínculo y bandeja si se revoca el permiso individual", async () => {
    const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:plataforma");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const read = vi.fn(() => new HttpResponse("captura", { headers: { "Content-Type": "image/jpeg" } }));
    try {
      showInbox([row]);
      showOlderDetail();
      server.use(http.get(inbox + "/" + older.id + "/captures/" + fileId, read));
      const { user, queryClient } = renderOperator(platformRequestPath(older.id));
      const open = await screen.findByRole("button", { name: "Ver captura 1" });
      expect(read).not.toHaveBeenCalled();
      await user.click(open);
      const image = await screen.findByRole("img", { name: "Captura 1" });
      await waitFor(() => expect(image).toHaveAttribute("src", "blob:plataforma"));
      expect(screen.getByRole("link", { name: "Abrir SOP-1" })).toBeVisible();
      act(() => { queryClient.setQueryData(currentUserQueryKey, operator("platform.settings.manage")); });
      await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:plataforma"));
      expect(image).not.toBeInTheDocument();
      expect(screen.queryByText("No recibí el informe anterior.")).toBeNull();
      expect(screen.queryByText(row.title)).toBeNull();
      expect(screen.queryByRole("link", { name: "Abrir SOP-1" })).toBeNull();
      expect(read).toHaveBeenCalledTimes(1);
    } finally {
      create.mockRestore();
      revoke.mockRestore();
    }
  });

  it.each([
    [platformRequestPath(row.id), "platform.settings.manage"],
    [platformHelpdeskSettingsPath, "platform.helpdesk.read"],
  ])("separa los permisos aun por enlace directo a %s", async (route, permission) => {
    const access = vi.fn();
    server.use(http.get("/api/platform/helpdesk/*", () => { access(); return HttpResponse.json({}); }));
    renderOperator(route, permission);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(access).not.toHaveBeenCalled();
  });

  it("SP-05 distingue los pendientes de los frenados sin leer el detalle privado", async () => {
    const read = vi.fn();
    showInbox([row, { ...row, id: "00000000-0000-4000-8000-000000001235", title: "No permite agregar archivos", deliveryState: "Stopped" }]);
    server.use(http.get(inbox + "/:id", () => { read(); return new HttpResponse(null, { status: 404 }); }));
    const { container } = renderOperator(platformHelpdeskPath);
    expect(await screen.findByText(row.title)).toBeVisible();
    expect(screen.getByText("Falta pasarlo a Jira")).toBeVisible();
    expect(screen.getByText("Frenado")).toBeVisible();
    expect(read).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("no muestra datos del panel ni el vínculo si la organización ya cerró", async () => {
    const closed = { ...row, deliveryState: "Delivered", number: "SOP-340", jiraLink: "https://jira.example.test/browse/SOP-340" };
    showInbox([closed]);
    server.use(http.get(inbox + "/" + row.id, () =>
      HttpResponse.json({ status: 404, code: "Helpdesk.Request.NotFound" }, { status: 404 })));
    renderOperator(platformRequestPath(row.id));
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Abrir SOP-340" })).toBeNull();
  });

  it.each([true, false])("SP-08 abre el detalle por pedido, conserva los filtros y solo ofrece el enlace seguro de ese pedido, por enlace directo %s", async direct => {
    const linked = { ...row, deliveryState: "Delivered", number: "SOP-341", jiraLink: "https://jira.example.test/browse/SOP-341" };
    const stale = { ...linked, jiraLink: "https://jira.example.test/browse/ANTERIOR" };
    showInbox(direct ? [] : [stale]);
    const read = vi.fn();
    server.use(http.get(inbox + "/" + row.id, () => {
      read();
      return HttpResponse.json({
        organizationName: "Organización del pedido", deliveryState: linked.deliveryState, jiraLink: linked.jiraLink,
        request: {
          id: row.id, status: row.status, type: row.type, title: row.title, isPrivate: row.isPrivate,
          statusChangedAtUtc: row.receivedAtUtc, createdAtUtc: row.receivedAtUtc, number: linked.number,
        },
        description: "La lista queda en blanco.", origin: "Web", captures: [], can: { viewCaptures: true },
      });
    }));
    const { router, user } = renderOperator((direct ? platformRequestPath(row.id) : platformHelpdeskPath) + "?deliveryState=Delivered");
    if (!direct) await user.click(await screen.findByText(row.title));
    await screen.findByText("La lista queda en blanco.");
    expect(screen.getByText("Organización del pedido")).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir SOP-341" })).toHaveAttribute("href", linked.jiraLink);
    expect(read).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(router.state.location.pathname).toBe(platformHelpdeskPath));
    expect(router.state.location.search).toContain("deliveryState=Delivered");
  });
});

function startSettings() {
  server.use(http.get(settings, () => HttpResponse.json(limits)));
  return renderOperator(platformHelpdeskSettingsPath, "platform.settings.manage");
}
async function changeLimit(user: ReturnType<typeof userEvent.setup>, name: string, value: string) {
  const field = await screen.findByRole("textbox", { name });
  await user.clear(field);
  await user.type(field, value);
  return field;
}
async function submitReason(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
  const review = within(await screen.findByRole("dialog", { name: "¿Guardar estos topes?" }));
  const confirm = review.getByRole("button", { name: "Guardar cambios" });
  expect(confirm).toBeDisabled();
  const reason = review.getByRole("textbox", { name: "Motivo" });
  expect(reason).toHaveAttribute("maxlength", "500");
  await user.type(reason, "Ajuste de prueba");
  await user.click(confirm);
}

describe("Topes de Soporte", () => {
  it("S6 · revisa solo el cambio de incidentes, exige motivo y guarda cero con la versión leída", async () => {
    const current = { ...limits, dailyIncidentLimit: 37 };
    const put = vi.fn();
    server.use(http.get(settings, () => HttpResponse.json(current)),
      http.put(settings, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json({ ...current, dailyIncidentLimit: 0, version: 42 });
      }));
    const { user } = renderOperator(platformHelpdeskSettingsPath, "platform.settings.manage");
    const label = "Incidentes por día";
    expect(await screen.findByRole("textbox", { name: label })).toHaveValue("37");
    const high = await changeLimit(user, label, "2147483648");
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    await waitFor(() => expect(high).toBeInvalid());
    await changeLimit(user, label, "0");
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    const dialog = within(await screen.findByRole("dialog", { name: "¿Guardar estos topes?" }));
    expect(dialog.getByText("De 37 a 0 incidentes")).toBeVisible();
    expect(dialog.queryByText("Pedidos por hora")).toBeNull();
    const save = dialog.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeDisabled();
    await user.type(dialog.getByRole("textbox", { name: "Motivo" }), "  Pausa  ");
    await user.click(save);
    await waitFor(() => expect(put).toHaveBeenCalledExactlyOnceWith({ ...limits, dailyIncidentLimit: 0, reason: "Pausa" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("textbox", { name: label })).toHaveValue("0");
  });

  it("S6 · retira la revisión de incidentes al perder el permiso de configuración", async () => {
    const put = vi.fn(() => HttpResponse.json({}));
    server.use(http.get(settings, () => HttpResponse.json({ ...limits, dailyIncidentLimit: 0 })), http.put(settings, put));
    const { user, queryClient } = renderOperator(platformHelpdeskSettingsPath, "platform.settings.manage");
    await changeLimit(user, "Incidentes por día", "1");
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    expect(await screen.findByText("De 0 a 1 incidente")).toBeVisible();
    act(() => { queryClient.setQueryData(currentUserQueryKey, operator("platform.helpdesk.read")); });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByText("Incidentes por día")).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("S6 · un servidor anterior no ofrece el tope de incidentes", async () => {
    startSettings();
    await screen.findByRole("textbox", { name: "Pedidos por hora" });
    expect(screen.queryByText("Incidentes por día")).toBeNull();
  });

  it("S6 · editar un tope visible no reenvía un límite de incidentes que no se revisó", async () => {
    const put = vi.fn();
    const current = { ...limits, confirmationDays: 12, dailyIncidentLimit: 27,
      videoMaxDurationSeconds: 180, videoMaxBytes: 3145728, videoGrantsPerHour: 13 };
    server.use(http.get(settings, () => HttpResponse.json(current)),
      http.put(settings, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json({ ...current, requestsPerHour: 11, version: 42 });
      }));
    const { user } = renderOperator(platformHelpdeskSettingsPath, "platform.settings.manage");
    await changeLimit(user, "Pedidos por hora", "11");
    await submitReason(user);
    await waitFor(() => expect(put).toHaveBeenCalledOnce());
    expect(put.mock.calls[0][0]).not.toHaveProperty("dailyIncidentLimit");
    expect(put.mock.calls[0][0]).not.toHaveProperty("videoMaxDurationSeconds");
    expect(put.mock.calls[0][0]).not.toHaveProperty("videoMaxBytes");
    expect(put.mock.calls[0][0]).not.toHaveProperty("videoGrantsPerHour");
    expect(put.mock.calls[0][0]).toMatchObject({ requestsPerHour: 11, version: 41, reason: "Ajuste de prueba" });
  });

  it("valida la confirmación de una solución y conserva el plazo al editar otro tope", async () => {
    const data = { ...limits, confirmationDays: 12 };
    const put = vi.fn();
    server.use(http.get(settings, () => HttpResponse.json(data)),
      http.put(settings, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json({ ...data, confirmationDays: 90, version: 42 });
      }));
    const { user } = renderOperator(platformHelpdeskSettingsPath, "platform.settings.manage");
    const label = "Esperar la confirmación";
    expect(await screen.findByRole("textbox", { name: label })).toHaveValue("12");
    for (const value of ["0", "91"]) {
      await changeLimit(user, label, value);
      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      expect(screen.getByRole("textbox", { name: label })).toHaveAttribute("aria-invalid", "true");
    }
    await changeLimit(user, label, "90");
    await submitReason(user);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await changeLimit(user, "Pedidos por hora", "100");
    await submitReason(user);
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(put.mock.calls[1][0]).toEqual({ ...data, requestsPerHour: 100, confirmationDays: 90, version: 42, reason: "Ajuste de prueba" });
  });

  it("envía el cero y al volver a editar usa la versión devuelta al confirmar", async () => {
    const { user } = startSettings();
    const put = vi.fn();
    server.use(http.put(settings, async ({ request }) => {
      const body = await request.json();
      put(body);
      return HttpResponse.json({ ...limits, maxCaptures: 0, requestsPerHour: put.mock.calls.length === 1 ? 10 : 100,
        version: put.mock.calls.length + 41 });
    }));
    expect(await screen.findByRole("button", { name: "Revisar cambios" })).toBeDisabled();
    await changeLimit(user, "Capturas por pedido", "0");
    expect(screen.getByRole("button", { name: "Revisar cambios" })).toBeEnabled();
    await submitReason(user);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Revisar cambios" })).toBeDisabled();
    await changeLimit(user, "Pedidos por hora", "100");
    await submitReason(user);
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    const first = { ...limits, maxCaptures: 0, reason: "Ajuste de prueba" };
    expect(put.mock.calls).toEqual([[first], [{ ...first, version: 42, requestsPerHour: 100 }]]);
  });

  it("valida los extremos y evita que un pedido abierto se borre antes que uno cerrado", async () => {
    const { user, container } = startSettings();
    const low = await changeLimit(user, "Pedidos por hora", "0");
    const high = await changeLimit(user, "Capturas por pedido", "11");
    await changeLimit(user, "Después de cerrado", "365");
    const short = await changeLimit(user, "Sin cambios", "180");
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    await waitFor(() => expect(low).toBeInvalid());
    expect(high).toBeInvalid();
    expect(short).toHaveAccessibleDescription(/igual o mayor/);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("advierte la pérdida al acortar un plazo y conserva el borrador tras un conflicto", async () => {
    const put = vi.fn();
    const { user } = startSettings();
    server.use(http.put(settings, async ({ request }) => {
      put(await request.json());
      return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 });
    }));
    const field = await changeLimit(user, "Sin cambios", "180");
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    expect(await screen.findByText(/No se pueden recuperar/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(put).not.toHaveBeenCalled();
    await submitReason(user);
    expect(await screen.findByRole("button", { name: "Volver a leer" })).toBeVisible();
    expect(field).toHaveValue("180");
    expect(put).toHaveBeenCalledExactlyOnceWith({ ...limits, inactiveRetentionDays: 180, reason: "Ajuste de prueba" });
  });

  it("cancelar la verificación reciente no escribe otra vez ni pierde lo revisado", async () => {
    const { user } = startSettings();
    const put = vi.fn();
    server.use(http.put(settings, () => {
      put();
      return HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired" }, { status: 403 });
    }));
    await changeLimit(user, "Capturas por pedido", "0");
    await submitReason(user);
    const proof = within(await screen.findByRole("dialog", { name: "Confirmá que sos vos" }));
    await user.click(proof.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByRole("textbox", { name: "Motivo" })).toHaveValue("Ajuste de prueba");
    expect(put).toHaveBeenCalledTimes(1);
  });
});
