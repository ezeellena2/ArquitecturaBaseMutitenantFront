import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { platformSettingsFixture } from "@/test/mocks/platformSettings";
import { server } from "@/test/mocks/server";
import { assistantStateQueryKey } from "../api/assistant";
import { mountSettings, platformSettings, settingsHandlers } from "./settingsTestSupport";

const operator: MeResponse = { ...platformOperator, moduleCapabilities: [{ key: "assistant", available: true, canConfigure: true, canReadUsage: false }] };
let sent: unknown[] = [];
let sentKeys: Array<string | null> = [];
// La página y las partes de los módulos se cargan aparte: que no lo pague la primera prueba.
beforeAll(async () => {
  await Promise.all([import("@/areas/platform/settings/pages/PlatformSettingsPage"), import("./PlatformAssistantRetentionPart"),
    import("@/modules/whatsapp/settings/components/PlatformWhatsAppSettingsPart")]);
});
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures); await changeCulture("es-AR");
  sent = []; sentKeys = []; settingsHandlers();
  server.use(http.get("/api/platform/settings", () => HttpResponse.json(platformSettingsFixture)),
    http.put("/api/platform/assistant/settings", async ({ request }) => {
      sentKeys.push(request.headers.get("Idempotency-Key"));
      sent.push(await request.json());
      return HttpResponse.json({ version: 21 });
    }));
});
const field = () => within(screen.getByRole("region", { name: "Privacidad y retención" })).getByRole("textbox", { name: "Conversaciones del Inicio" });

// Tablero Config-Plat-Base2 (272): «Conversaciones del Inicio», el cuarto plazo de «Privacidad y retención».
describe("Configuración de Plataforma: las conversaciones del Inicio", { timeout: 15_000 }, () => {
  it("F5 si falla el segundo módulo informa el guardado parcial sin atribuirlo a la configuración general", async () => {
    let attempts = 0;
    server.use(http.put("/api/platform/:module/settings", () => ++attempts === 1
      ? HttpResponse.json({ version: 21 })
      : HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 })));
    const { user } = mountSettings(operator, "/plataforma/configuracion");
    // Primero la página y después el campo, por su etiqueta: buscarlo por rol recorre toda la pantalla en cada intento y, con
    // la máquina cargada, gasta la espera que necesita la carga.
    await screen.findByText("Registro y altas");
    const chats = await screen.findByLabelText("Guardar los mensajes de los chats");
    await waitFor(() => expect(field()).toHaveValue("30"));
    fireEvent.change(field(), { target: { value: "12" } }); fireEvent.blur(field());
    fireEvent.change(chats, { target: { value: "120" } }); fireEvent.blur(chats);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(attempts).toBe(2);
    expect(screen.queryByText(/La configuración general se guardó/)).not.toBeInTheDocument();
    expect(screen.getByText(/Se guardaron algunos cambios/)).toBeVisible();
  });

  it("muestra el plazo del asistente con su (i); axe", async () => {
    const { container } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));
    expect(field()).toHaveAccessibleDescription("De 1 a 30 días. Las conversaciones con el asistente.");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("se guarda sin motivo, con la configuración leída y la clave como está", async () => {
    const { user } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));
    fireEvent.change(field(), { target: { value: "15" } }); fireEvent.blur(field());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const read = platformSettings();
    await waitFor(() => expect(sent).toEqual([{ defaultModelId: read.defaultModelId, allowedModelIds: read.allowedModelIds, effort: read.effort, dailyMessageLimit: read.dailyMessageLimit,
      personalEnabled: read.personalEnabled, monthlyOrganizationBudget: read.monthlyOrganizationBudget, monthlyPersonalBudget: read.monthlyPersonalBudget, retentionDays: 15, keyAction: "keep", version: read.version }]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("guardado, el Inicio vuelve a leer su estado: la (i) del historial y el diálogo de retención dicen el plazo nuevo", async () => {
    const { user, client } = mountSettings(operator, "/plataforma/configuracion");
    const home = assistantStateQueryKey({ access: "platform", tenantId: operator.activeTenantId ?? null, userId: operator.id });
    client.setQueryData(home, { retentionDays: 30 });
    await waitFor(() => expect(field()).toHaveValue("30"));
    fireEvent.change(field(), { target: { value: "7" } }); fireEvent.blur(field());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(client.getQueryState(home)?.isInvalidated).toBe(true));
  });

  it("más de 30 días no se guarda", async () => {
    const { user } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));
    fireEvent.change(field(), { target: { value: "31" } }); fireEvent.blur(field());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Tiene que ser de 1 a 30.")).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("sin el permiso del asistente no aparece", async () => {
    mountSettings({ ...operator, moduleCapabilities: [{ key: "assistant", available: true, canConfigure: false, canReadUsage: false }] }, "/plataforma/configuracion");
    expect(await screen.findByRole("region", { name: "Privacidad y retención" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Conversaciones del Inicio" })).not.toBeInTheDocument();
  });

  it("reenvía sin cambios un monthlyPersonalBudget distinto al por defecto al guardar retención (KAN-49)", async () => {
    const customSettings = { ...platformSettings(), monthlyPersonalBudget: { amount: 120, currency: "USD" } };
    settingsHandlers(undefined, customSettings);
    const { user } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));
    fireEvent.change(field(), { target: { value: "21" } }); fireEvent.blur(field());
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ monthlyPersonalBudget: { amount: 120, currency: "USD" }, retentionDays: 21, keyAction: "keep", version: customSettings.version });
  });

  it("conserva la misma Idempotency-Key ante reintentos de red o 5xx y la renueva tras éxito o cambio de valor (KAN-459)", async () => {
    let attempt = 0;
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => {
      attempt++;
      sentKeys.push(request.headers.get("Idempotency-Key"));
      sent.push(await request.json());
      if (attempt === 1) return HttpResponse.error();
      if (attempt === 2) {
        return HttpResponse.json(
          { type: "about:blank", title: "Error", status: 503, code: "General.Unexpected", traceId: "tr-503" },
          { status: 503, headers: { "Content-Type": "application/problem+json" } },
        );
      }
      if (attempt === 4) {
        return HttpResponse.json(
          { type: "about:blank", title: "Invalid", status: 400, code: "General.Validation", traceId: "tr-400", errors: { retentionDays: ["Fuera de rango."] } },
          { status: 400, headers: { "Content-Type": "application/problem+json" } },
        );
      }
      return HttpResponse.json({ version: 21 + attempt });
    }));

    const { user } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));

    // Intento 1 (falla de red), intento 2 (503) e intento 3 (200 OK) con el mismo valor 15: misma Idempotency-Key.
    fireEvent.change(field(), { target: { value: "15" } }); fireEvent.blur(field());
    const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });
    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(1));
    await waitFor(() => expect(saveButton()).toBeEnabled());

    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(2));
    expect(sentKeys[1]).toBe(sentKeys[0]);
    await waitFor(() => expect(saveButton()).toBeEnabled());

    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(3));
    expect(sentKeys[2]).toBe(sentKeys[0]);
    await waitFor(() => expect(saveButton()).toBeDisabled());

    // Tras el 200 OK, una nueva edición usa otra clave; un 400 definitivo también la rota para el intento siguiente.
    fireEvent.change(field(), { target: { value: "12" } }); fireEvent.blur(field());
    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(4));
    expect(sentKeys[3]).not.toBe(sentKeys[0]);
    expect(await screen.findByText("Fuera de rango.")).toBeInTheDocument();

    fireEvent.change(field(), { target: { value: "10" } }); fireEvent.blur(field());
    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(5));
    expect(sentKeys[4]).not.toBe(sentKeys[3]);
  });

  it("renueva la Idempotency-Key si cambia el valor después de una falla transitoria (KAN-459)", async () => {
    let failNext = true;
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => {
      sentKeys.push(request.headers.get("Idempotency-Key"));
      sent.push(await request.json());
      if (failNext) {
        failNext = false;
        return HttpResponse.error();
      }
      return HttpResponse.json({ version: 22 });
    }));

    const { user } = mountSettings(operator, "/plataforma/configuracion");
    await waitFor(() => expect(field()).toHaveValue("30"));

    fireEvent.change(field(), { target: { value: "14" } }); fireEvent.blur(field());
    const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });
    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(1));
    await waitFor(() => expect(saveButton()).toBeEnabled());

    fireEvent.change(field(), { target: { value: "18" } }); fireEvent.blur(field());
    await user.click(saveButton());
    await waitFor(() => expect(sentKeys).toHaveLength(2));
    expect(sentKeys[1]).not.toBe(sentKeys[0]);
  });
});
