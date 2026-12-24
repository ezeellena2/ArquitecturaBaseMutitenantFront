import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { platformSettingsFixture } from "@/test/mocks/platformSettings";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { platformSettingsKey } from "../api/platformSettings";

const section = "Vigencia máxima de la cola de salida";
const labels = [
  "Respuestas automáticas del bot",
  "Mensajes de chat y plantillas",
  "Difusiones",
  "Avisos de cuenta y alertas",
  "Avisos legales obligatorios de baja o cierre",
] as const;
const [bot, chat, broadcasts, notices, legal] = labels;
const route = "/plataforma/configuracion";
const endpoint = "/api/platform/settings";

beforeAll(async () => { await import("./PlatformSettingsPage"); });
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get(endpoint, () => HttpResponse.json(platformSettingsFixture)));
});

function period(label: string) {
  return within(screen.getByRole("region", { name: section })).getByRole("textbox", { name: label });
}

function edit(label: string, value: string) {
  const field = period(label);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
}

async function confirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  const dialog = await screen.findByRole("dialog", { name: "¿Guardar la configuración?" });
  fireEvent.change(within(dialog).getByRole("textbox", { name: "Motivo" }), { target: { value: "Reducimos la demora máxima." } });
  await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
}

describe("Vigencia máxima de la cola de salida (KAN-475)", { timeout: 15_000 }, () => {
  it("muestra las cinco vigencias y sus unidades y ayudas en el teléfono; axe", async () => {
    const restore = asPhone();
    try {
      const { container } = renderRouteWithProviders(route, { as: "platform-operator" });
      const group = await screen.findByRole("region", { name: section });
      expect(within(group).getAllByRole("textbox")).toHaveLength(5);
      labels.forEach((label, index) => expect(period(label)).toHaveValue(["15", "24", "24", "24", "72"][index]));
      expect(within(group).getByText("minutos")).toBeVisible();
      expect(within(group).getAllByText("horas")).toHaveLength(4);
      expect(period(chat)).toHaveAccessibleDescription("De 1 a 72 horas. Si la ventana de 24 horas de Meta cierra antes, el mensaje vence con la ventana.");
      expect(period(broadcasts)).toHaveAccessibleDescription("De 1 a 72 horas, contadas desde la hora programada de salida.");
      expect(group).toHaveAccessibleDescription(/Los códigos de ingreso, las invitaciones y los formularios por WhatsApp tienen su propio vencimiento/);
      expect(await axe(container)).toHaveNoViolations();
      edit(bot, "10");
      await userEvent.setup().click(screen.getByRole("button", { name: "Guardar cambios" }));
      const dialog = await screen.findByRole("dialog", { name: "¿Guardar la configuración?" });
      expect(dialog).toHaveAccessibleDescription(/Vigencia máxima de la cola de salida.*Estos cambios valen para todo el servicio\..*Cambia cuánto espera la cola de salida antes de descartar un mensaje.*Lo que ya salió no cambia/);
    } finally { restore(); }
  });

  it("repite las cinco vigencias, la versión y el motivo después de confirmar la identidad", async () => {
    const requests: unknown[] = [];
    server.use(
      http.put(endpoint, async ({ request }) => {
        requests.push(await request.json());
        if (requests.length === 1) return HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired" }, { status: 403 });
        return HttpResponse.json({ version: requests.length });
      }),
      http.post("/api/platform/reauthentication", () => HttpResponse.json({
        verifiedAtUtc: "2026-12-09T18:00:00Z", recentUntilUtc: "2026-12-09T18:10:00Z",
      })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders(route, { as: "platform-operator" });
    await screen.findByRole("region", { name: section });

    [bot, chat, broadcasts, notices, legal].forEach((label, index) => edit(label, ["10", "36", "48", "60", "96"][index]));
    await confirm(user);
    const proof = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
    expect(screen.getAllByRole("dialog")).toEqual([proof]);
    fireEvent.change(within(proof).getByRole("textbox", { name: "Código 1" }), { target: { value: "123456" } });
    await user.click(within(proof).getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("Guardamos la configuración.")).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual(requests[0]);
    expect(requests[0]).toMatchObject({
      version: 1,
      reason: "Reducimos la demora máxima.",
      outboxValidity: { botAutoReplyMinutes: 10, chatAndTemplatesHours: 36, broadcastsHours: 48,
        accountNoticesAndAlertsHours: 60, mandatoryLegalNoticesHours: 96 },
    });

    fireEvent.change(screen.getByRole("textbox", { name: "Nombre del remitente" }), { target: { value: "Equipo Delta" } });
    await confirm(user);
    await waitFor(() => expect(requests[2]).toMatchObject({ senderName: "Equipo Delta", version: 2 }));
    expect(requests[2]).not.toHaveProperty("outboxValidity");
    expect(period(bot)).toHaveValue("10");
  });

  it("marca bajo cada campo los límites incumplidos y el error anidado del servidor", async () => {
    let calls = 0;
    server.use(http.put(endpoint, () => {
      calls++;
      return HttpResponse.json({ code: "Validation.Failed", detail: "Revisá la configuración.",
        errors: { "outboxValidity.chatAndTemplatesHours": ["Revisá la vigencia del chat."] } }, { status: 400 });
    }));
    const user = userEvent.setup();
    renderRouteWithProviders(route, { as: "platform-operator" });
    await screen.findByRole("region", { name: section });
    edit(bot, "0");
    edit(legal, "12");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Tiene que ser de 1 a 60.")).toBeVisible();
    expect(screen.getByText("Tiene que ser de 24 a 168.")).toBeVisible();
    expect(period(legal)).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls).toBe(0);

    edit(bot, "10");
    edit(legal, "96");
    await confirm(user);
    expect(await screen.findByText("Revisá la vigencia del chat.")).toBeVisible();
    expect(period(chat)).toHaveAttribute("aria-invalid", "true");
    expect(period(bot)).toHaveValue("10");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls).toBe(1);
  });

  it.each([["teléfono", true], ["escritorio", false]] as const)("%s: el conflicto de vigencia conserva lo escrito", async (_, phone) => {
    const restore = phone ? asPhone() : undefined;
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    try {
      server.use(http.put(endpoint, () => HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 })));
      const user = userEvent.setup();
      renderRouteWithProviders(route, { as: "platform-operator" });
      await screen.findByRole("region", { name: section });
      edit(bot, "30");
      expect(scroll).not.toHaveBeenCalled();
      await confirm(user);
      const message = await screen.findByText("Otra persona cambió esto mientras lo editabas.");
      expect(message).toBeVisible();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      if (phone) {
        expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "center" });
        expect(scroll.mock.contexts).toEqual([message.closest('[role="alert"]')]);
      } else {
        expect(scroll).not.toHaveBeenCalled();
      }
      await user.click(screen.getByRole("button", { name: "Seguir editando" }));
      expect(period(bot)).toHaveValue("30");
    } finally {
      scroll.mockRestore();
      restore?.();
    }
  });

  it("al descartar también recupera la vigencia cuando el borrador no es un número", async () => {
    const user = userEvent.setup();
    renderRouteWithProviders(route, { as: "platform-operator" });
    await screen.findByRole("region", { name: section });
    edit(bot, "Inválido");
    expect(period(bot)).toHaveAttribute("aria-invalid", "true");
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(period(bot)).toHaveValue("15");
    expect(period(bot)).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });

  it("muestra las vigencias en solo lectura con settings.read", async () => {
    const me = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.read"] } };
    renderRouteWithProviders(route, { as: "platform-operator", me });
    await screen.findByRole("region", { name: section });
    for (const label of labels) expect(period(label)).toBeDisabled();
    expect(period(legal)).toHaveValue("72");
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("un GET anterior muestra los valores de arranque sin enviarlos ni convertirlos en un borrador nuevo", async () => {
    const requests: unknown[] = [];
    server.use(http.get(endpoint, () => HttpResponse.json({ ...platformSettingsFixture, outboxValidity: undefined })),
      http.put(endpoint, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json({ version: 2 });
      }));
    const user = userEvent.setup();
    const { queryClient } = renderRouteWithProviders(route, { as: "platform-operator" });
    await screen.findByRole("region", { name: section });
    expect(period(bot)).toBeDisabled();
    expect(period(bot)).toHaveValue("15");

    await act(async () => {
      queryClient.setQueryData(platformSettingsKey, { ...platformSettingsFixture,
        outboxValidity: { ...platformSettingsFixture.outboxValidity, botAutoReplyMinutes: 25 } });
    });
    expect(period(bot)).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Nombre del remitente" }), { target: { value: "Equipo Delta" } });
    await confirm(user);
    expect(await screen.findByText("Guardamos la configuración.")).toBeVisible();
    expect(requests[0]).toMatchObject({ senderName: "Equipo Delta" });
    expect(requests[0]).not.toHaveProperty("outboxValidity");
  });
});
