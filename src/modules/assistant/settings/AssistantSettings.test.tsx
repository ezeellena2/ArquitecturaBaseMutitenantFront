import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { UpdateAssistantModelRequest, UpdateOrganizationAssistantSettingsRequest, UpdatePlatformAssistantSettingsRequest } from "@/modules/assistant/api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { assistantStateQueryKey } from "../api/assistant";
import { assistantSettingsKey } from "../api/settings";
import { businessManager, defaultModelPicker, firstModel, mountSettings, organizationSettings, platformManager, platformSettings, secondModel, settingsHandlers } from "./settingsTestSupport";
import { choose, pickerName } from "@/test/picker";

beforeAll(async () => { await import("./OrganizationAssistantSettingsPage"); await import("./PlatformAssistantSettingsPage"); });
beforeEach(() => { settingsHandlers(); });
afterEach(() => vi.unstubAllGlobals());
const scope = { access: "business" as const, tenantId: businessManager.activeTenantId ?? null, userId: businessManager.id };
const secret = "test-private-key-never-cache";
async function ownKey(app: ReturnType<typeof mountSettings>) {
  await choose(app.user, "Qué clave usa", /^La nuestra/u);
  await typeKey(app, secret);
}
/** F048: la clave se escribe en su diálogo, que guarda junto con lo demás. */
async function typeKey(app: ReturnType<typeof mountSettings>, value: string) {
  await app.user.click(await screen.findByRole("button", { name: /^(Cambiar|Agregar|Reemplazar clave)$/u }));
  fireEvent.change(await screen.findByRole("textbox", { name: /Clave de/u }), { target: { value } });
}
function publicCaches(app: ReturnType<typeof mountSettings>) {
  return JSON.stringify({ queries: app.client.getQueryCache().getAll().map((q) => q.state), mutations: app.client.getMutationCache().getAll().map((m) => ({ state: m.state, meta: m.meta })) });
}
async function savedMutation(app: ReturnType<typeof mountSettings>) {
  await waitFor(() => expect(app.client.getMutationCache().getAll().at(-1)?.state.status).toBe("error"));
  return app.client.getMutationCache().getAll().at(-1)!;
}

describe("E2: el WhatsApp de los empleados", () => {
  it("disponible y apagado: se prende con «Guardar cambios» y queda prendido", async () => {
    settingsHandlers({ ...organizationSettings(), employeeWhatsAppAvailable: true, employeeWhatsAppEnabled: false });
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => {
      sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest);
      settingsHandlers({ ...organizationSettings(), employeeWhatsAppAvailable: true, employeeWhatsAppEnabled: true, version: 11 });
      return HttpResponse.json({ version: 11 });
    }));
    const app = mountSettings();
    const toggle = await screen.findByRole("switch", { name: "Pueden consultar desde su WhatsApp" });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription(/Cada uno lo permite una vez desde su cuenta/u);
    await app.user.click(toggle);
    expect(sent).toEqual([]);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent[0]).toMatchObject({ employeeWhatsAppEnabled: true, version: 10 }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(toggle).toBeChecked();
    expect(await axe(app.container)).toHaveNoViolations();
  });
  it("sin la función no se ve y el guardado no la nombra", async () => {
    settingsHandlers({ ...organizationSettings(), employeeWhatsAppAvailable: false, employeeWhatsAppEnabled: true });
    let body: object | undefined;
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { body = await request.json() as object; return HttpResponse.json({ version: 11 }); }));
    const app = mountSettings();
    await choose(app.user, "Esfuerzo", "Bajo");
    expect(screen.queryByText("WhatsApp de los empleados")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).not.toHaveProperty("employeeWhatsAppEnabled");
  });
});

describe("configuración real de gestión", () => {
  // F046 (V2G-Configuracion): con la clave de la plataforma, los topes y el costo del modelo se leen.
  it("con la clave de la plataforma, el modo y el proveedor van apagados, y los topes y el costo se leen", async () => {
    server.use(http.get("/api/organization/assistant/settings", () => HttpResponse.json({ ...organizationSettings(), allowOwnKey: false })));
    const app = mountSettings();
    const mode = await screen.findByRole("group", { name: "Qué clave usa" });
    expect(mode).toHaveTextContent("La de la plataforma");
    expect(screen.getByText(/no habilitó una clave propia/u)).toBeVisible();
    expect(screen.getByRole("group", { name: "Proveedor" })).toHaveTextContent("Anthropic");
    const limits = screen.getByRole("region", { name: "Topes" });
    expect(limits).toHaveTextContent(/Consultas por persona por día\s*50/u);
    expect(limits).toHaveTextContent(/Tope del mes\s*USD\s*100,00/u);
    expect(limits).toHaveTextContent("Los topes los fija Plataforma.");
    const cost = screen.getByRole("region", { name: "Costo del modelo" });
    expect(cost).toHaveTextContent(/Precio de entrada por millón\s*USD\s*0,125/u);
    expect(cost).toHaveTextContent(/Precio de salida por millón\s*USD\s*1,00/u);
    expect(screen.queryByRole("textbox", { name: "Tope del mes" })).not.toBeInTheDocument();
    expect(await axe(app.container)).toHaveNoViolations();
  });

  it.each([false, true])("cambiar PlatformKey a OwnKey no presta la máscara y conserva keyAction hasta escribir=%s", async (writing) => {
    let current = { ...organizationSettings(), hasKey: true, maskedKeySuffix: "plat" };
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    server.use(http.get("/api/organization/assistant/settings", () => HttpResponse.json(current)),
      http.put("/api/organization/assistant/settings", async ({ request }) => {
        sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest);
        current = { ...current, mode: "OwnKey", version: 11, maskedKeySuffix: "own1" };
        return HttpResponse.json({ version: 11 });
      }));
    const app = mountSettings();
    await choose(app.user, "Qué clave usa", /^La nuestra/u);
    expect(screen.getByRole("group", { name: "Clave de Anthropic" })).toHaveTextContent("Si ya habías cargado una, se vuelve a usar.");
    expect(screen.queryByText(/plat$/)).not.toBeInTheDocument();
    if (writing) await typeKey(app, secret);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent[0]).toMatchObject({ mode: "OwnKey", keyAction: writing ? "replace" : "keep", version: 10 }));
    expect(sent[0]?.apiKey ?? null).toBe(writing ? secret : null);
    expect(await screen.findByText(/own1$/)).toBeVisible();
    expect(publicCaches(app)).not.toContain(secret);
  });
  it.each([businessManager, platformManager])("$access: la clave no es un campo de contraseña ni ofrece autocompletar", async (me) => {
    const app = mountSettings(me, me.access === "platform" ? "/plataforma/asistente/configuracion" : "/org/asistente/configuracion");
    if (me.access === "business") await choose(app.user, "Qué clave usa", /^La nuestra/u);
    await app.user.click(await screen.findByRole("button", { name: me.access === "platform" ? "Cambiar" : "Agregar" }));
    const input = await screen.findByRole("textbox", { name: me.access === "platform" ? /Clave de la plataforma/ : /Clave de Anthropic/ });
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveClass("[-webkit-text-security:disc]");
    expect(input).toHaveAttribute("autocomplete", "off");
    for (const attribute of ["data-1p-ignore", "data-lpignore", "data-bwignore"]) expect(input).toHaveAttribute(attribute, "true");
    expect(input).toHaveAttribute("spellcheck", "false");
  });
  it("guardar una clave no remonta el formulario y conserva sólo el sufijo confirmado", async () => {
    server.use(http.put("/api/organization/assistant/settings", () => HttpResponse.json({ version: 11 })));
    const app = mountSettings();
    await ownKey(app);
    const form = screen.getByRole("form", { name: "Configuración del Asistente", hidden: true });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(screen.getByRole("form", { name: "Configuración del Asistente" })).toBe(form);
    // Guardada, la clave ya no es un campo editable: queda apagada (A11), con la máscara y «Cambiar» adentro.
    expect(screen.queryByRole("textbox", { name: /Clave de Anthropic/ })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Clave de Anthropic" })).toHaveTextContent("•••• ");
    expect(publicCaches(app)).not.toContain(secret);
  });
  it("gestiona sin chat.use; modelos por modo desde CC01, sin State ni catálogo de chat", async () => {
    let stateRequests = 0;
    server.use(http.get("/api/organization/assistant", () => { stateRequests++; return HttpResponse.json({}); }));
    const app = mountSettings();
    (await screen.findByRole("button", { name: pickerName("Modelo") })).focus(); await app.user.keyboard("{Enter}");
    expect(screen.getByRole("option", { name: firstModel.name })).toBeVisible();
    expect(screen.queryByRole("option", { name: secondModel.name })).not.toBeInTheDocument();
    await app.user.keyboard("{Escape}");
    await choose(app.user, "Qué clave usa", /^La nuestra/u);
    screen.getByRole("button", { name: pickerName("Modelo") }).focus(); await app.user.keyboard("{Enter}");
    expect(screen.getByRole("option", { name: secondModel.name })).toBeVisible();
    expect(stateRequests).toBe(0);
    await app.user.keyboard("{Escape}"); await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
  });
  it.each([false, true])("GET confirmado restaura presupuesto canónico sin pisar edición posterior=%s", async (editingAgain) => {
    const initial = { ...organizationSettings(), mode: "OwnKey" as const };
    settingsHandlers(initial);
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    let releaseRead!: () => void;
    const heldRead = new Promise<void>((resolve) => { releaseRead = resolve; });
    server.use(http.get("/api/organization/assistant/settings", async () => {
      if (sent.length) await heldRead;
      return HttpResponse.json({ ...initial, version: sent.length ? 11 : 10 });
    }), http.put("/api/organization/assistant/settings", async ({ request }) => {
      sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest);
      return HttpResponse.json({ version: sent.length === 1 ? 11 : 12 });
    }));
    const app = mountSettings();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00"));
    fireEvent.change(screen.getByRole("textbox", { name: "Tope del mes" }), { target: { value: "" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(sent[0]).toMatchObject({ monthlyBudget: null, version: 10 });
    if (editingAgain) {
      fireEvent.change(screen.getByRole("textbox", { name: "Tope del mes" }), { target: { value: "150" } });
      await typeKey(app, secret);
    }
    await act(async () => { releaseRead(); });
    await waitFor(() => expect(app.client.getQueryData<{ version: number }>(assistantSettingsKey(scope))?.version).toBe(11));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tope del mes", hidden: true })).toHaveValue(editingAgain ? "150" : "100,00"));
    expect(publicCaches(app)).not.toContain(secret);
    if (editingAgain) {
      expect(screen.getByRole("textbox", { name: /Clave de Anthropic/ })).toHaveValue(secret);
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(sent[1]).toMatchObject({ version: 11, monthlyBudget: { amount: 150, currency: "USD" }, keyAction: "replace", apiKey: secret });
    } else {
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00");
      fireEvent.change(screen.getByRole("textbox", { name: "Tope del mes" }), { target: { value: "125" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(sent[1]).toMatchObject({ version: 11, monthlyBudget: { amount: 125, currency: "USD" }, keyAction: "keep" });
    }
  });
  // KAN-134: la relectura confirmada se guarda al llegar a la caché, sin setState en el render; una lectura tardía con la
  // versión que se reemplazó no la borra.
  it("una lectura tardía con la versión reemplazada no olvida lo que confirmó el servidor: descartar vuelve a eso", async () => {
    const initial = { ...organizationSettings(), mode: "OwnKey" as const };
    settingsHandlers(initial);
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    server.use(http.get("/api/organization/assistant/settings", () => HttpResponse.json({ ...initial, version: sent.length ? 11 : 10 })),
      http.put("/api/organization/assistant/settings", async ({ request }) => { sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest); return HttpResponse.json({ version: 11 }); }));
    const app = mountSettings();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00"));
    fireEvent.change(screen.getByRole("textbox", { name: "Tope del mes" }), { target: { value: "" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    // El servidor confirma la v11 con el tope de 100,00, y la pantalla lo muestra.
    await waitFor(() => expect(app.client.getQueryData<{ version: number }>(assistantSettingsKey(scope))?.version).toBe(11));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00"));
    expect(sent[0]).toMatchObject({ monthlyBudget: null, version: 10 });
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "77" } });
    act(() => app.client.setQueryData(assistantSettingsKey(scope), { ...initial, version: 10 }));
    await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("50");
    expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00");
  });
  it("guardada, el Inicio vuelve a leer su estado con el modelo nuevo", async () => {
    const settings = organizationSettings(); settings.platformKeyModels.push(secondModel); settingsHandlers(settings);
    server.use(http.put("/api/organization/assistant/settings", () => HttpResponse.json({ version: 11 })));
    const app = mountSettings();
    const home = assistantStateQueryKey(scope);
    app.client.setQueryData(home, { retentionDays: 30 });
    (await screen.findByRole("button", { name: pickerName("Modelo") })).focus(); await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("option", { name: secondModel.name }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(app.client.getQueryState(home)?.isInvalidated).toBe(true));
  });
  it("PlatformKey omite topes; la versión propia precede un GET ajeno y el siguiente guardado recibe 409", async () => {
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    const settings = organizationSettings(); settings.platformKeyModels.push(secondModel); settingsHandlers(settings);
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest); return sent.length === 1 ? HttpResponse.json({ version: 11 }) : HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 }); }));
    const app = mountSettings();
    (await screen.findByRole("button", { name: pickerName("Modelo") })).focus(); await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("option", { name: secondModel.name }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ version: 10, mode: "PlatformKey", keyAction: "keep", effort: "medium" });
    expect(sent[0]).not.toHaveProperty("dailyMessageLimit"); expect(sent[0]).not.toHaveProperty("monthlyBudget"); expect(sent[0]).not.toHaveProperty("apiKey");
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    act(() => app.client.setQueryData(assistantSettingsKey(scope), { ...settings, version: 12 }));
    screen.getByRole("button", { name: pickerName("Modelo") }).focus(); await app.user.keyboard("{Enter}"); await app.user.click(screen.getByRole("option", { name: firstModel.name }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(sent[1].version).toBe(11);
    await app.user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
    const confirm = await screen.findByRole("dialog"); await app.user.click(within(confirm).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
  });
  it.each(["network", "server"])("la clave sólo cruza HTTP tras %s: Retry nativo conserva cuerpo, versión y clave idempotente", async (failure) => {
    const wire: Array<{ body: UpdateOrganizationAssistantSettingsRequest; key: string | null }> = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { wire.push({ body: await request.json() as UpdateOrganizationAssistantSettingsRequest, key: request.headers.get("Idempotency-Key") }); return wire.length === 1 ? failure === "network" ? HttpResponse.error() : HttpResponse.json({ code: "General.UnexpectedError" }, { status: 503 }) : HttpResponse.json({ version: 11 }); }));
    const app = mountSettings(); await ownKey(app);
    expect(publicCaches(app)).not.toContain(secret);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const mutation = await savedMutation(app);
    expect(mutation.state.variables).toEqual({ id: expect.any(String) }); expect(publicCaches(app)).not.toContain(secret);
    // La clave no se conserva: la pantalla avisa que no se guardó.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Clave de Anthropic" }).parentElement).toHaveTextContent("La clave no se guardó. Volvé a cargarla.");
    act(() => { app.client.setQueryData(["unrelated-list"], { value: true }); app.client.removeQueries({ queryKey: ["unrelated-list"] }); });
    await act(() => mutation.execute(mutation.state.variables));
    expect(wire).toHaveLength(2); expect(wire[1]).toEqual(wire[0]);
    expect(wire[0].body).toMatchObject({ apiKey: secret, keyAction: "replace", version: 10, mode: "OwnKey" });
    expect(wire[0].key).toBeTruthy(); expect(publicCaches(app)).not.toContain(secret);
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); });
    expect(wire).toHaveLength(2);
  });
  it("Request.InProgress espera con envío bloqueado y reutiliza cuerpo privado y key", async () => {
    const wire: Array<{ body: UpdateOrganizationAssistantSettingsRequest; key: string | null }> = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => {
      wire.push({ body: await request.json() as UpdateOrganizationAssistantSettingsRequest, key: request.headers.get("Idempotency-Key") });
      return wire.length === 1 ? HttpResponse.json({ code: "Request.InProgress" }, { status: 409, headers: { "Retry-After": "1" } }) : HttpResponse.json({ version: 11 });
    }));
    const app = mountSettings(); await ownKey(app); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(wire).toHaveLength(1));
    expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled(); expect(publicCaches(app)).not.toContain(secret);
    await waitFor(() => expect(wire).toHaveLength(2)); expect(wire[1]).toEqual(wire[0]); expect(publicCaches(app)).not.toContain(secret);
  });
  it("OwnKey revocado conserva selección y permite elegir PlatformKey explícitamente", async () => {
    const settings = { ...organizationSettings(), mode: "OwnKey" as const, modelId: secondModel.id, allowOwnKey: false, ownKeyModels: [] }; settingsHandlers(settings);
    let body: UpdateOrganizationAssistantSettingsRequest | undefined;
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { body = await request.json() as UpdateOrganizationAssistantSettingsRequest; return HttpResponse.json({ version: 11 }); }));
    const app = mountSettings();
    expect(await screen.findByRole("button", { name: pickerName("Qué clave usa") })).toHaveAccessibleName("Qué clave usa La nuestra");
    expect(screen.getByRole("button", { name: pickerName("Modelo") })).toHaveTextContent("No disponible");
    expect(app.container).not.toHaveTextContent(secondModel.id);
    await app.user.click(screen.getByRole("button", { name: pickerName("Qué clave usa") }));
    expect(screen.getByRole("option", { name: /^La nuestra/u })).toHaveAttribute("aria-disabled", "true");
    await app.user.click(screen.getByRole("option", { name: /^La de la plataforma/u }));
    screen.getByRole("button", { name: pickerName("Modelo") }).focus(); await app.user.keyboard("{Enter}"); await app.user.click(await screen.findByRole("option", { name: firstModel.name }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(body).toBeDefined()); expect(body).toMatchObject({ mode: "PlatformKey", modelId: firstModel.id, keyAction: "keep" });
    expect(body).not.toHaveProperty("dailyMessageLimit"); expect(body).not.toHaveProperty("monthlyBudget");
  });
  it("una política revocada borra también una clave todavía no enviada", async () => {
    const app = mountSettings(); await ownKey(app);
    act(() => app.client.setQueryData(assistantSettingsKey(scope), { ...organizationSettings(), hasAlertRecipient: false }));
    expect(screen.getByRole("textbox", { name: /Clave de Anthropic/ })).toHaveValue(""); expect(publicCaches(app)).not.toContain(secret);
  });
  it("presupuesto opcional inválido no se convierte en null y descartar limpia el borrador del campo", async () => {
    settingsHandlers({ ...organizationSettings(), mode: "OwnKey" });
    let requests = 0; server.use(http.put("/api/organization/assistant/settings", () => { requests++; return HttpResponse.json({ version: 11 }); }));
    const app = mountSettings();
    const budget = await screen.findByRole("textbox", { name: "Tope del mes" });
    await waitFor(() => expect(budget).toBeEnabled());
    fireEvent.change(budget, { target: { value: "0,123" } }); fireEvent.blur(budget);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled());
    expect(requests).toBe(0);
    await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("textbox", { name: "Tope del mes" })).toHaveValue("100,00");
  });
  it("respuesta retenida de otra organización no pisa borrador/versión ni invalida el nuevo scope", async () => {
    let release: (() => void) | undefined; let started = false;
    server.use(http.put("/api/organization/assistant/settings", async () => { started = true; await new Promise<void>((resolve) => { release = resolve; }); return HttpResponse.json({ version: 99 }); }));
    const app = mountSettings(); await ownKey(app); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(started).toBe(true));
    const fresh = { ...organizationSettings(), mode: "OwnKey" as const, version: 30 };
    server.use(http.get("/api/organization/assistant/settings", () => HttpResponse.json(fresh)));
    const invalidate = vi.spyOn(app.client, "invalidateQueries");
    act(() => app.client.setQueryData(currentUserQueryKey, { ...businessManager, activeTenantId: "new-organization" }));
    const daily = await screen.findByRole("textbox", { name: "Consultas por persona por día" }); fireEvent.change(daily, { target: { value: "77" } });
    await act(async () => { release?.(); });
    expect(daily).toHaveValue("77"); expect(invalidate).not.toHaveBeenCalled(); expect(publicCaches(app)).not.toContain(secret);
  });
  it.each(["edit", "discard", "unmount", "cacheclear", "mutationclear", "revoke", "blocked", "leave"] as const)("%s revoca Retry y borra la clave", async (action) => {
    let requests = 0;
    server.use(http.put("/api/organization/assistant/settings", () => { requests++; return HttpResponse.error(); }));
    const app = mountSettings(); await ownKey(app); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const mutation = await savedMutation(app);
    if (action === "edit") fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    if (action === "discard") await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    if (action === "unmount") app.unmount();
    if (action === "cacheclear") act(() => app.client.clear());
    if (action === "mutationclear") act(() => app.client.getMutationCache().clear());
    if (action === "revoke") act(() => app.client.setQueryData(currentUserQueryKey, { ...businessManager, features: [] }));
    if (action === "blocked") { await act(() => app.router.navigate("/cuenta")); expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible(); }
    // «Salir sin guardar» completa la salida y desmonta el editor; el `onOpenChange(false)` que le sigue no la deshace.
    if (action === "leave") {
      await act(() => app.router.navigate("/cuenta"));
      await app.user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Salir sin guardar" }));
      await waitFor(() => expect(screen.queryByRole("form", { name: "Configuración del Asistente" })).not.toBeInTheDocument());
      expect(app.router.state.location.pathname).toBe("/cuenta");
    }
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); });
    expect(requests).toBe(1); expect(publicCaches(app)).not.toContain(secret);
  });
  it.each([200, 503])("salida bloqueada retira respuesta tardía %s y permite otro guardado al quedarse", async (status) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const sent: Array<{ body: UpdateOrganizationAssistantSettingsRequest; key: string | null }> = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => {
      sent.push({ body: await request.json() as UpdateOrganizationAssistantSettingsRequest, key: request.headers.get("Idempotency-Key") });
      if (sent.length > 1) return HttpResponse.json({ version: 12 });
      await held;
      return status === 200 ? HttpResponse.json({ version: 99 }) : HttpResponse.json({ detail: "private-provider-detail" }, { status });
    }));
    const app = mountSettings(); await ownKey(app);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    const invalidate = vi.spyOn(app.client, "invalidateQueries");
    await act(async () => { void app.router.navigate("/cuenta"); release(); });
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    await waitFor(() => expect(app.client.getMutationCache().getAll().at(-1)?.state.status).toBe("error"));
    expect(invalidate).not.toHaveBeenCalled();
    expect(screen.queryByText("private-provider-detail")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Seguir editando" }));
    await typeKey(app, "fresh-private-key");
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1].body).toMatchObject({ version: 10, apiKey: "fresh-private-key" });
    expect(sent[1].key).not.toBe(sent[0].key);
    expect(publicCaches(app)).not.toContain(secret);
    expect(publicCaches(app)).not.toContain("fresh-private-key");
  });
  it("KeyRejected limpia secreto, mantiene error y permite escribir una clave nueva", async () => {
    const requests: UpdateOrganizationAssistantSettingsRequest[] = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { requests.push(await request.json() as UpdateOrganizationAssistantSettingsRequest); return requests.length === 1 ? HttpResponse.json({ code: "Assistant.Settings.KeyRejected" }, { status: 400 }) : HttpResponse.json({ version: 11 }); }));
    const app = mountSettings(); await ownKey(app); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Anthropic rechazó la clave.")).toBeVisible(); expect(screen.getByRole("textbox", { name: /Clave de Anthropic/ })).toHaveValue("");
    expect(publicCaches(app)).not.toContain(secret);
    fireEvent.change(screen.getByRole("textbox", { name: /Clave de Anthropic/ }), { target: { value: "another-private-key" } }); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(requests).toHaveLength(2)); expect(requests[1].apiKey).toBe("another-private-key");
  });
  it.each([
    ["Assistant.Model.NotAllowed", "Modelo", "Elegí un modelo activo permitido."],
    ["Validation.Failed", "Consultas por persona por día", "Tope rechazado por servidor"],
    ["Assistant.Settings.AlertRecipientRequired", "Clave", businessManager.organizations.find((row) => row.id === businessManager.activeTenantId)!.name],
  ])("%s conserva error de campo y revoca el Retry terminal", async (code, label, message) => {
    let calls = 0;
    server.use(http.put("/api/organization/assistant/settings", () => { calls++; return HttpResponse.json({ code, ...(code === "Validation.Failed" ? { errors: { dailyMessageLimit: [message] } } : {}) }, { status: 400 }); }));
    const app = mountSettings(); await ownKey(app); await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const mutation = await savedMutation(app);
    expect(screen.getAllByRole("alert").map((alert) => alert.textContent).join(" ")).toContain(message);
    if (label === "Clave") expect(screen.getByRole("button", { name: "Agregar un correo" })).toBeVisible();
    if (label !== "Clave") expect(label === "Modelo" ? screen.getByRole("button", { name: pickerName(label) }) : screen.getByRole("textbox", { name: label })).toHaveAttribute("aria-invalid", "true");
    expect(publicCaches(app)).not.toContain(secret);
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); }); expect(calls).toBe(1);
  });
  it("sin destinatario bloquea OwnKey y abre Agregar correo sin abandonar el editor", async () => {
    const settings = organizationSettings(); settings.hasAlertRecipient = false; settingsHandlers(settings);
    const app = mountSettings(); await choose(app.user, "Qué clave usa", /^La nuestra/u);
    const addEmail = screen.getByRole("button", { name: "Agregar un correo" });
    expect(screen.getByRole("alert")).toHaveTextContent(businessManager.organizations.find((row) => row.id === businessManager.activeTenantId)!.name);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(app.client.getMutationCache().getAll()).toHaveLength(0);
    await app.user.click(addEmail);
    const dialog = await screen.findByRole("dialog", { name: "Agregar correo" });
    expect(within(dialog).getByRole("textbox", { name: "Correo" })).toBeVisible();
    expect(app.router.state.location.pathname).toBe("/org/asistente/configuracion");
    await app.user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: pickerName("Qué clave usa") })).toHaveAccessibleName("Qué clave usa La nuestra");
    await waitFor(() => expect(addEmail).toHaveFocus());
  });
  it("F047: cada opción dice quién paga y quién fija los topes, y volver a la compartida avisa", async () => {
    settingsHandlers({ ...organizationSettings(), mode: "OwnKey", dailyMessageLimit: 7 });
    const app = mountSettings();
    await app.user.click(await screen.findByRole("button", { name: pickerName("Qué clave usa") }));
    expect(screen.getByRole("option", { name: /^La de la plataforma/u })).toHaveTextContent("Plataforma paga y fija los topes.");
    expect(screen.getByRole("option", { name: /^La nuestra/u })).toHaveTextContent("La organización paga al proveedor y fija sus topes.");
    await app.user.click(screen.getByRole("option", { name: /^La de la plataforma/u }));
    expect(screen.getByText("Al volver a la clave compartida se aplican los topes de Plataforma.")).toBeVisible();
    // Los topes propios ya no rigen: no se muestran como si fueran los de Plataforma.
    const limits = screen.getByRole("region", { name: "Topes" });
    expect(limits).toHaveTextContent("Desde que guardes, rigen los topes de Plataforma."); expect(limits).not.toHaveTextContent("7");
  });
  it("F049: la organización elige el esfuerzo que admite su modelo", async () => {
    const limited = { ...firstModel, technical: { ...firstModel.technical!, efforts: ["low" as const, "medium" as const] } };
    settingsHandlers({ ...organizationSettings(), platformKeyModels: [limited] });
    const sent: UpdateOrganizationAssistantSettingsRequest[] = [];
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => { sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest); return HttpResponse.json({ version: 11 }); }));
    const app = mountSettings();
    await app.user.click(await screen.findByRole("button", { name: pickerName("Esfuerzo") }));
    expect(screen.getByRole("option", { name: /^Alto/u })).toHaveAttribute("aria-disabled", "true");
    await app.user.click(screen.getByRole("option", { name: "Bajo" }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent[0]).toMatchObject({ effort: "low", mode: "PlatformKey", keyAction: "keep" }));
  });
  it("F048: cancelar el diálogo descarta la clave escrita sin guardar nada", async () => {
    settingsHandlers({ ...organizationSettings(), mode: "OwnKey" });
    const app = mountSettings(); await screen.findByRole("group", { name: "Clave de Anthropic" });
    await typeKey(app, secret);
    await app.user.click(within(screen.getByRole("dialog", { name: "Reemplazar clave" })).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    await app.user.click(screen.getByRole("button", { name: "Cambiar" }));
    expect(await screen.findByRole("textbox", { name: /Clave de Anthropic/u })).toHaveValue("");
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Pegá una clave válida.")).toBeVisible();
    expect(app.client.getMutationCache().getAll()).toHaveLength(0);
  });
  it("sin clave guardada, guardar pide la clave y manda todo junto", async () => {
    settingsHandlers(undefined, { ...platformSettings(), hasKey: false, maskedKeySuffix: null });
    const sent: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => { sent.push(await request.json() as UpdatePlatformAssistantSettingsRequest); return HttpResponse.json({ version: 21 }); }));
    const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=limits");
    fireEvent.change(await screen.findByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "60" } });
    await waitFor(() => expect(app.client.isFetching()).toBe(0));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar clave" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Clave de la plataforma/u }), { target: { value: secret } });
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent[0]).toMatchObject({ dailyMessageLimit: 60, keyAction: "replace", apiKey: secret }));
    expect(publicCaches(app)).not.toContain(secret);
  });
  // Una clave escrita y no guardada nunca queda como guardada: al volver a guardar se pide otra vez.
  it.each(["modelo dado de baja", "editar mientras guarda", "rechazo del servidor"] as const)("%s: la clave escrita no se pierde en silencio", async (path) => {
    settingsHandlers({ ...organizationSettings(), mode: "OwnKey" });
    const sent: UpdateOrganizationAssistantSettingsRequest[] = []; let release!: () => void; const held = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.put("/api/organization/assistant/settings", async ({ request }) => {
      sent.push(await request.json() as UpdateOrganizationAssistantSettingsRequest);
      if (sent.length > 1) return HttpResponse.json({ version: 11 });
      if (path === "editar mientras guarda") await held;
      return HttpResponse.json({ code: "Assistant.Model.NotAllowed" }, { status: 400 });
    }));
    const app = mountSettings(); await screen.findByRole("group", { name: "Clave de Anthropic" });
    await typeKey(app, secret);
    if (path === "modelo dado de baja") act(() => app.client.setQueryData(assistantSettingsKey(scope), { ...organizationSettings(), mode: "OwnKey", ownKeyModels: [{ ...firstModel, isActive: false }, secondModel] }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    if (path === "editar mientras guarda") { await waitFor(() => expect(sent).toHaveLength(1)); fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "60" } }); release(); }
    else expect(await screen.findByText("Elegí un modelo activo permitido.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    if (path !== "editar mientras guarda") await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Modelo") })).toHaveFocus());
    expect(await screen.findByText("La clave no se guardó. Volvé a cargarla.")).toBeVisible();
    const before = sent.length;
    await choose(app.user, "Modelo", secondModel.name);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const dialog = await screen.findByRole("dialog", { name: "Reemplazar clave" });
    expect(within(dialog).getByRole("alert")).toHaveTextContent("La clave no se guardó. Volvé a cargarla."); expect(sent).toHaveLength(before);
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Clave de/u }), { target: { value: "otra-clave-de-prueba" } });
    if (before === 0) { sent.push({} as UpdateOrganizationAssistantSettingsRequest); }
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent.at(-1)).toMatchObject({ keyAction: "replace", apiKey: "otra-clave-de-prueba" }));
    expect(publicCaches(app)).not.toContain(secret);
  });
  it("si el modelo elegido no admite el esfuerzo, el error va en el esfuerzo y antes de guardar", async () => {
    const limited = { ...secondModel, technical: { ...secondModel.technical!, efforts: ["low" as const] } };
    settingsHandlers({ ...organizationSettings(), platformKeyModels: [firstModel, limited] });
    const app = mountSettings();
    await choose(app.user, "Modelo", limited.name);
    const effort = screen.getByRole("button", { name: pickerName("Esfuerzo") });
    expect(screen.getByText("El modelo elegido no admite este esfuerzo.")).toBeVisible(); expect(effort).toHaveAttribute("aria-invalid", "true");
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByRole("button", { name: pickerName("Modelo") })).not.toHaveAttribute("aria-invalid", "true");
    expect(app.client.getMutationCache().getAll()).toHaveLength(0);
  });
  it("390: configuración accesible con guardas de gestión independientes", async () => {
    asPhone(); const app = mountSettings(platformManager);
    await screen.findByRole("button", { name: /^Modelo por defecto/u });
    expect(await axe(app.container)).toHaveNoViolations();
  });
  it.each(["off", "forbidden", "unregistered"] as const)("%s no carga ConfigAPI", async (kind) => {
    let calls = 0; server.use(http.get("/api/organization/assistant/settings", () => { calls++; return HttpResponse.json(organizationSettings()); }));
    const me = kind === "off" ? { ...businessManager, features: [] } : kind === "forbidden" ? { ...businessManager, effectivePermissions: { organization: [], platform: [], companies: {} } } : businessManager;
    mountSettings(me, undefined, kind === "unregistered" ? [] : undefined);
    expect(await screen.findByText(kind === "forbidden" ? "No tenés permiso." : "No encontramos esta página")).toBeVisible(); expect(calls).toBe(0);
  });
});

// KAN-134: cada intento de salir (otra ruta o `?tab`) cancela las operaciones del editor, aunque la guarda lo frene. El dueño
// nuevo rige recién al quedarse o al terminar el cambio; mientras tanto no se envía nada.
describe("el editor al intentar salir", () => {
  const platformPath = "/plataforma/asistente/configuracion"; const limitsPath = `${platformPath}?tab=limits`;
  function platformSaves() {
    const bodies: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => { bodies.push(await request.json() as UpdatePlatformAssistantSettingsRequest); return HttpResponse.json({ version: 21 }); }));
    return bodies;
  }
  async function mountPlatform(path = limitsPath) {
    const app = mountSettings(platformManager, path);
    await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(firstModel.name));
    return app;
  }

  // Volver de «Catálogo» a «General», o el enlace del menú a la misma pantalla: cambia `?tab`, pero no la pestaña que se ve.
  it.each([
    { from: `${platformPath}?tab=general`, to: platformPath },
    { from: platformPath, to: `${platformPath}?tab=general` },
  ])("de $from a $to, sin cambiar la pestaña que se ve, sigue guardando", async ({ from, to }) => {
    const bodies = platformSaves();
    const app = await mountPlatform(from);
    await act(() => app.router.navigate(to));
    expect(app.router.state.location.pathname + app.router.state.location.search).toBe(to);
    await app.user.click(screen.getByRole("tab", { name: "Topes" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ dailyMessageLimit: 75, version: 20 });
  });
  it("con «¿Salir sin guardar?» abierto no envía nada, y al seguir editando guarda", async () => {
    const bodies = platformSaves();
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    await act(() => app.router.navigate("/plataforma/mas"));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    fireEvent.submit(screen.getByRole("form", { name: "Topes", hidden: true }));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(app.client.getMutationCache().getAll()).toHaveLength(0); expect(bodies).toHaveLength(0);
    await app.user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ dailyMessageLimit: 75, version: 20 });
  });
  // El router pinta el bloqueo en una transición, después de lo urgente. Fuera de `act`, como en el navegador, entre el clic y
  // «¿Salir sin guardar?» hay un momento en que se puede enviar: el dueño nuevo va en esa misma transición, así sigue cancelado.
  it("un envío entre el clic en un enlace y «¿Salir sin guardar?» no sale", async () => {
    const bodies = platformSaves();
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    const link = screen.getByRole("link", { name: "Plataforma" });
    const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    environment.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
      // Las microtareas pintan lo urgente; la transición del router queda para la próxima tarea.
      for (let step = 0; step < 5; step++) await Promise.resolve();
      expect(screen.queryByRole("dialog", { name: "¿Salir sin guardar?" })).not.toBeInTheDocument();
      screen.getByRole("form", { name: "Topes" }).dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      for (let step = 0; step < 100; step++) await Promise.resolve();
    } finally { environment.IS_REACT_ACT_ENVIRONMENT = true; }
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    expect(app.client.getMutationCache().getAll()).toHaveLength(0); expect(bodies).toHaveLength(0);
  });
  // «Salir sin guardar» sigue la navegación, y mientras se resuelve la ruta que sigue el formulario sigue en pantalla: la
  // salida en curso también cancela. El clic va con `fireEvent`, que no espera a que esa ruta termine de cargar.
  it("después de «Salir sin guardar», mientras carga la ruta siguiente, enviar no manda nada", async () => {
    const bodies = platformSaves();
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    await act(() => app.router.navigate("/plataforma/organizaciones"));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Salir sin guardar" }));
    expect(app.router.state.navigation.state).toBe("loading");
    fireEvent.submit(screen.getByRole("form", { name: "Topes", hidden: true }));
    await waitFor(() => expect(app.router.state.location.pathname).toBe("/plataforma/organizaciones"));
    expect(app.client.getMutationCache().getAll()).toHaveLength(0); expect(bodies).toHaveLength(0);
  });
  it("pasar de una sección a otra no pregunta ni pierde lo escrito, y se guarda todo junto", async () => {
    const bodies = platformSaves();
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    await app.user.click(screen.getByRole("tab", { name: "WhatsApp y retención" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("checkbox", { name: "Las personas pueden usar el asistente" }));
    await app.user.click(screen.getByRole("tab", { name: "General" }));
    expect(app.router.state.location.search).toBe("");
    await app.user.click(screen.getByRole("button", { name: /^Consultas por persona por día\s*75/u }));
    expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("75");
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ dailyMessageLimit: 75, personalEnabled: true, version: 20 });
  });
  it("guardar con un campo inválido de otra sección lleva a ella y le da el foco", async () => {
    const bodies = platformSaves();
    const app = await mountPlatform();
    // Un monto a medio escribir sigue ahí al volver, no se convierte en otro valor.
    fireEvent.change(screen.getByRole("textbox", { name: "Tope del mes por organización" }), { target: { value: "0,123" } });
    await app.user.click(screen.getByRole("tab", { name: "WhatsApp y retención" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Días sin actividad/u }), { target: { value: "20" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(app.router.state.location.search).toBe("?tab=limits"));
    const budget = await screen.findByRole("textbox", { name: "Tope del mes por organización" });
    await waitFor(() => expect(budget).toHaveFocus());
    expect(budget).toHaveValue("0,123"); expect(budget).toHaveAttribute("aria-invalid", "true");
    expect(bodies).toHaveLength(0);
    fireEvent.change(budget, { target: { value: "90" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies[0]).toMatchObject({ monthlyOrganizationBudget: { amount: 90, currency: "USD" }, retentionDays: 20 }));
  });
  it("hacia Funcionamiento sí pregunta antes de descartar", async () => {
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    await app.user.click(screen.getByRole("tab", { name: "Funcionamiento" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await app.user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("75");
  });
  it("resuelve el modelo guardado fuera de la primera página y conserva ambos IDs al guardar", async () => {
    const requests: URLSearchParams[] = [];
    const bodies = platformSaves();
    settingsHandlers(organizationSettings(), { ...platformSettings(), defaultModelId: secondModel.id, allowedModelIds: [firstModel.id, secondModel.id] });
    server.use(http.get("/api/platform/assistant/models", ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const search = params.get("search");
      const page = Number(params.get("page"));
      return HttpResponse.json({ items: search === secondModel.id ? [secondModel] : page === 1 ? [firstModel] : [],
        page, pageSize: 10, totalCount: search ? 1 : 101, hasNext: !search && page === 1 });
    }));
    const app = mountSettings(platformManager, `${platformPath}?tab=allowed`);
    await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Modelo por defecto") })).toHaveTextContent(secondModel.name));
    await app.user.click(screen.getByRole("tab", { name: "Topes" }));
    expect(requests.map((params) => [params.get("page"), params.get("search")])).toEqual([["1", null], ["1", secondModel.id]]);
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "77" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies[0]).toMatchObject({ defaultModelId: secondModel.id, allowedModelIds: [firstModel.id, secondModel.id] }));
  });

  it("«Salir sin guardar» hacia el catálogo deja guardar un modelo y, de vuelta en Topes, la configuración", async () => {
    const bodies = platformSaves(); const models: UpdateAssistantModelRequest[] = [];
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, async ({ request }) => { models.push(await request.json() as UpdateAssistantModelRequest); return HttpResponse.json({ version: 4 }); }));
    const app = await mountPlatform();
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "77" } });
    await app.user.click(screen.getByRole("tab", { name: "Catálogo" }));
    await app.user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(app.router.state.location.search).toBe("?tab=catalog"));
    await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
    const editor = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` });
    fireEvent.change(within(editor).getByRole("textbox", { name: "Nombre" }), { target: { value: "Nombre nuevo" } });
    await app.user.click(within(editor).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(models).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await app.user.click(screen.getByRole("tab", { name: "Topes" }));
    const daily = await screen.findByRole("textbox", { name: "Consultas por persona por día" });
    expect(daily).toHaveValue("50");
    fireEvent.change(daily, { target: { value: "80" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ dailyMessageLimit: 80, version: 20 });
  });

  it("muestra y conserva el proveedor de un modelo de transcripción al editar su precio", async () => {
    const model = { ...firstModel, provider: "OpenAI", name: "Transcripción de audio" };
    const writes: UpdateAssistantModelRequest[] = [];
    const app = await mountPlatform();
    server.use(
      http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [model], page: 1, pageSize: 10, totalCount: 1 })),
      http.put(`/api/platform/assistant/models/${model.id}`, async ({ request }) => { writes.push(await request.json() as UpdateAssistantModelRequest); return HttpResponse.json({ version: 4 }); }),
    );
    await app.user.click(screen.getByRole("tab", { name: "Catálogo" }));
    await app.user.click(await screen.findByRole("button", { name: `Editar ${model.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${model.name}` });
    expect(within(dialog).getByRole("group", { name: "Proveedor" })).toHaveTextContent("OpenAI");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Transcripción de voz" } });
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes[0]).toMatchObject({ provider: "OpenAI", name: "Transcripción de voz" }));
  });

  it("Plataforma muestra Tope del mes de todas las personas junto al de organización, lo valida y lo guarda", async () => {
    const sent: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => {
      sent.push(await request.json() as UpdatePlatformAssistantSettingsRequest);
      return HttpResponse.json({ version: 21 });
    }));
    const app = mountSettings(platformManager, "/plataforma/asistente/configuracion?tab=limits");
    const personalBudget = await screen.findByRole("textbox", { name: "Tope del mes de todas las personas" });
    expect(personalBudget).toHaveValue("50,00");
    // Same "Topes" grid section as organization budget
    const orgBudget = screen.getByRole("textbox", { name: "Tope del mes por organización" });
    expect(orgBudget.closest("section")).toBe(personalBudget.closest("section"));
    fireEvent.change(personalBudget, { target: { value: "0,123" } }); fireEvent.blur(personalBudget);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Ingresá un monto válido en la moneda del servicio.")).toBeVisible();
    expect(sent).toHaveLength(0);
    fireEvent.change(personalBudget, { target: { value: "75" } }); fireEvent.blur(personalBudget);
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ monthlyOrganizationBudget: { amount: 100, currency: "USD" }, monthlyPersonalBudget: { amount: 75, currency: "USD" }, version: 20 });
    expect(await axe(app.container)).toHaveNoViolations();
  });
});
