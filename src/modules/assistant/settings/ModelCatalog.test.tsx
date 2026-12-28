import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { AssistantModelPriceResponse, CreateAssistantModelRequest, UpdateAssistantModelRequest, UpdatePlatformAssistantSettingsRequest } from "@/modules/assistant/api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { assistantStateQueryKey } from "../api/assistant";
import { assistantSettingsKey } from "../api/settings";
import { defaultModelPicker, firstModel, mountSettings, platformManager, platformSettings, secondModel, settingsHandlers } from "./settingsTestSupport";
import { pickerName } from "@/test/picker";

beforeAll(async () => { await import("./PlatformAssistantSettingsPage"); });
beforeEach(() => settingsHandlers());
afterEach(() => vi.unstubAllGlobals());
const catalogPath = "/plataforma/asistente/configuracion?tab=catalog";
const limitsPath = "/plataforma/asistente/configuracion?tab=limits"; const allowedPath = "/plataforma/asistente/configuracion?tab=allowed";
describe("catálogo y configuración de plataforma", () => {
  it("muestra buscador, filtro y las columnas del catálogo; el nombre abre el modelo", async () => {
    server.use(http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [firstModel, { ...secondModel, isActive: false }], page: 1, pageSize: 10, totalCount: 2 })));
    const app = mountSettings(platformManager, catalogPath);
    expect(await screen.findByRole("tab", { name: "Catálogo" })).toBeVisible();
    await screen.findByText(secondModel.name);
    expect(screen.getByRole("searchbox", { name: "Buscar por nombre o ID" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Estado: todos" })).toBeVisible();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Nombre", "ID", "Entrada por millón", "Salida por millón", "Estado"]);
    // El estado lleva su punto (verde activo, gris de baja) y «Agregar modelo», su «+».
    expect(within(table).getByText("De baja").parentElement?.querySelector("[data-slot='status-dot']")).toHaveClass("bg-[var(--punto-apagado)]");
    expect(screen.getByRole("button", { name: "Agregar modelo" }).querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(await axe(table.closest("section")!)).toHaveNoViolations();
    await app.user.click(screen.getByRole("button", { name: `Editar ${secondModel.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${secondModel.name}` });
    expect(within(dialog).getByRole("textbox", { name: "ID" })).toHaveValue(secondModel.providerModelId);
    expect(within(dialog).getByRole("button", { name: pickerName("Estado") })).toHaveTextContent("De baja");
  });
  it("busca y filtra en el servidor desde la URL, sin tocar la pestaña ni pedir confirmación para salir", async () => {
    const queries: (string | null)[][] = [];
    server.use(http.get("/api/platform/assistant/models", ({ request }) => {
      const query = new URL(request.url).searchParams; queries.push(["search", "active", "page"].map((key) => query.get(key)));
      const items = [firstModel, { ...secondModel, isActive: false }].filter((model) => (!query.get("search") || model.providerModelId.includes(query.get("search")!)) && (!query.get("active") || String(model.isActive) === query.get("active")));
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length });
    }));
    const app = mountSettings(platformManager, `${catalogPath}&modelos.page=3`);
    await screen.findByText(firstModel.name);
    const status = screen.getByRole("button", { name: "Estado: todos" });
    act(() => status.focus()); await app.user.keyboard("{Enter}");
    await app.user.click(await screen.findByRole("option", { name: "De baja" }));
    await waitFor(() => expect(screen.queryByText(firstModel.name)).not.toBeInTheDocument());
    expect(screen.getByText(secondModel.name)).toBeVisible();
    expect(app.router.state.location.search).toBe("?tab=catalog&modelos.active=false");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "test-a" } });
    expect(await screen.findByText("Sin coincidencias")).toBeVisible();
    expect(queries.at(-1)).toEqual(["test-a", "false", "1"]);
    expect(new URLSearchParams(app.router.state.location.search).get("tab")).toBe("catalog");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(await screen.findByText(firstModel.name)).toBeVisible();
    expect(app.router.state.location.search).toBe("?tab=catalog");
  });
  it("un estado escrito a mano en la dirección no filtra", async () => {
    const queries: URLSearchParams[] = [];
    server.use(http.get("/api/platform/assistant/models", ({ request }) => { queries.push(new URL(request.url).searchParams); return HttpResponse.json({ items: [firstModel], page: 1, pageSize: 10, totalCount: 1 }); }));
    mountSettings(platformManager, `${catalogPath}&modelos.active=quizas`);
    await screen.findByText(firstModel.name);
    expect(queries.every((query) => !query.has("active"))).toBe(true);
  });
  it("distingue el catálogo sin modelos del que no se pudo leer, y se recupera", async () => {
    let fails = true;
    server.use(http.get("/api/platform/assistant/models", () => fails ? HttpResponse.json({ code: "General.Unexpected", status: 500, traceId: "prueba" }, { status: 500 }) : HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0 })));
    const app = mountSettings(platformManager, catalogPath);
    expect(await screen.findByText("No se pudo cargar el catálogo")).toBeVisible();
    expect(screen.queryByText("No hay modelos")).not.toBeInTheDocument();
    fails = false;
    await app.user.click(within(screen.getByRole("table")).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("No hay modelos")).toBeVisible();
    expect(screen.getByText("Agregá el primero para comenzar.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Limpiar filtros" })).not.toBeInTheDocument();
  });
  // Cuatro escrituras y tres GET retenidos forman una sola carrera de versiones; no se divide el recorrido.
  // Página precargada y suite aislada: el caso sigue superando 5 s bajo carga de la puerta paralela.
  it.each([[20, 21, 22, 23, 24, 25], [900, 50, 40, 30, 20, 10]])("GET intercalado conserva escritura propia y adopta lectura nueva sólo al descartar (tokens %j)", async (...tokens) => {
    const [initial, first, second, third, fresh, fourth] = tokens;
    let reads = 0; let releaseFirstGet!: () => void; let releaseSecondPut!: () => void; let releaseLastGet!: () => void;
    const firstGet = new Promise<void>((resolve) => { releaseFirstGet = resolve; });
    const secondPut = new Promise<void>((resolve) => { releaseSecondPut = resolve; });
    const lastGet = new Promise<void>((resolve) => { releaseLastGet = resolve; });
    const bodies: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.get("/api/platform/assistant/settings", async () => {
      const read = ++reads;
      if (read === 2) { await firstGet; return HttpResponse.json({ ...platformSettings(), dailyMessageLimit: 75, version: first }); }
      if (read > 2) { await lastGet; return HttpResponse.json({ ...platformSettings(), dailyMessageLimit: 100, version: fresh }); }
      return HttpResponse.json({ ...platformSettings(), version: initial });
    }), http.put("/api/platform/assistant/settings", async ({ request }) => {
      bodies.push(await request.json() as UpdatePlatformAssistantSettingsRequest); const write = bodies.length;
      if (write === 2) await secondPut;
      return HttpResponse.json({ version: [first, second, third, fourth][write - 1] });
    }));
    const app = mountSettings(platformManager, limitsPath);
    const key = assistantSettingsKey({ access: "platform", tenantId: platformManager.activeTenantId ?? null, userId: platformManager.id });
    try {
      await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(firstModel.name));
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(reads).toBe(2));
      await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "80" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(bodies).toHaveLength(2));
      await act(async () => releaseFirstGet()); await waitFor(() => expect(app.client.getQueryData<{ version: number }>(key)?.version).toBe(first));
      await act(async () => releaseSecondPut()); await waitFor(() => expect(reads).toBe(3));
      await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("80");
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "90" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(bodies).toHaveLength(3));
      expect(bodies[2].version).toBe(second); await waitFor(() => expect(reads).toBe(4));
      await act(async () => releaseLastGet()); await waitFor(() => expect(app.client.getQueryData<{ version: number }>(key)?.version).toBe(fresh));
      expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("90");
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("100");
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "110" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(bodies).toHaveLength(4)); expect(bodies[3].version).toBe(fresh);
    } finally { app.unmount(); releaseFirstGet(); releaseSecondPut(); releaseLastGet(); }
  }, 10_000);
  it("descartes repetidos conservan valor y versión propios mientras el GET sigue retenido", async () => {
    let reads = 0; let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const bodies: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.get("/api/platform/assistant/settings", async () => { reads++; if (reads > 1) await held; return HttpResponse.json(platformSettings()); }),
      http.put("/api/platform/assistant/settings", async ({ request }) => { bodies.push(await request.json() as UpdatePlatformAssistantSettingsRequest); return HttpResponse.json({ version: 20 + bodies.length }); }));
    const app = mountSettings(platformManager, limitsPath);
    try {
      await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(firstModel.name));
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled()); await waitFor(() => expect(reads).toBe(2));
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("75");
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "80" } });
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("75");
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "90" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(bodies).toHaveLength(2));
      expect(bodies[1]).toMatchObject({ version: 21, dailyMessageLimit: 90, keyAction: "keep" });
    } finally { app.unmount(); release?.(); }
  });
  it("dos escrituras replace→keep retienen hasKey confirmado y versión con GET retenido", async () => {
    let reads = 0; let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const bodies: UpdatePlatformAssistantSettingsRequest[] = [];
    server.use(http.get("/api/platform/assistant/settings", async () => { reads++; if (reads > 1) await held; return HttpResponse.json({ ...platformSettings(), hasKey: false, maskedKeySuffix: null }); }),
      http.put("/api/platform/assistant/settings", async ({ request }) => { bodies.push(await request.json() as UpdatePlatformAssistantSettingsRequest); return HttpResponse.json({ version: 20 + bodies.length }); }));
    const app = mountSettings(platformManager);
    try {
      await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(firstModel.name));
      await app.user.click(screen.getByRole("button", { name: "Agregar" }));
      fireEvent.change(await screen.findByRole("textbox", { name: /Clave de la plataforma/ }), { target: { value: "private-double-write-key" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled()); await waitFor(() => expect(reads).toBe(2));
      expect(screen.queryByText("Sin configurar")).not.toBeInTheDocument(); expect(screen.getByRole("button", { name: "Cambiar" })).toBeVisible();
      await app.user.click(screen.getByRole("tab", { name: "Topes" }));
      fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "80" } });
      await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(bodies).toHaveLength(2));
      await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
      expect(bodies[0]).toMatchObject({ version: 20, keyAction: "replace", apiKey: "private-double-write-key" });
      expect(bodies[1]).toMatchObject({ version: 21, keyAction: "keep" }); expect(bodies[1]).not.toHaveProperty("apiKey");
      await app.user.click(screen.getByRole("tab", { name: "General" }));
      expect(screen.queryByText("Sin configurar")).not.toBeInTheDocument(); expect(screen.getByRole("button", { name: "Cambiar" })).toBeVisible();
      await app.user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.queryByText("Sin configurar")).not.toBeInTheDocument();
      expect(JSON.stringify({ queries: app.client.getQueryCache().getAll().map((query) => query.state), mutations: app.client.getMutationCache().getAll().map((mutation) => ({ state: mutation.state, meta: mutation.meta })) })).not.toContain("private-double-write-key");
    } finally { app.unmount(); release?.(); }
  });
  it("modelos permitidos describen tarifas de API con la presentación monetaria central", async () => {
    const app = mountSettings(platformManager, allowedPath);
    await waitFor(() => expect(screen.getByRole("button", { name: pickerName("Modelo por defecto") })).toHaveTextContent(firstModel.name));
    screen.getByRole("button", { name: pickerName("Modelos") }).focus(); await app.user.keyboard("{Enter}");
    const option = await screen.findByRole("option", { name: firstModel.name });
    expect(option).toHaveAccessibleDescription("Entrada USD 0,125 · salida USD 1,00 por millón de tokens");
    await app.user.keyboard("{Escape}");
  });
  it("sin clave muestra Sin configurar y da prioridad al aviso de cambios", async () => {
    settingsHandlers(undefined, { ...platformSettings(), hasKey: false, maskedKeySuffix: null });
    const app = mountSettings(platformManager);
    expect(await screen.findByRole("group", { name: "Clave de la plataforma" })).toHaveTextContent("Sin configurar");
    await app.user.click(screen.getByRole("tab", { name: "Topes" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "75" } });
    // El estado se dice una vez y sin «Cambios sin guardar» (base de la 12): «Sin configurar» sigue hasta guardar una clave.
    await app.user.click(screen.getByRole("tab", { name: "General" }));
    expect(screen.queryByText("Cambios sin guardar")).not.toBeInTheDocument(); expect(screen.getByText("Sin configurar")).toBeVisible();
    await app.user.click(screen.getByRole("button", { name: "Descartar cambios" })); expect(screen.getByText("Sin configurar")).toBeVisible();
  });
  it("el esfuerzo se elige en la pieza, con las flechas, y guarda la elección (262)", async () => {
    let body: UpdatePlatformAssistantSettingsRequest | undefined;
    server.use(http.put("/api/platform/assistant/settings", async ({ request }) => { body = await request.json() as UpdatePlatformAssistantSettingsRequest; return HttpResponse.json({ version: 21 }); }));
    const app = mountSettings(platformManager, allowedPath);
    const effort = await screen.findByRole("button", { name: pickerName("Esfuerzo") });
    expect(effort).toHaveAccessibleName("Esfuerzo Medio");
    act(() => effort.focus()); await app.user.keyboard("{ArrowDown}");
    expect(await screen.findAllByRole("option")).toHaveLength(3);
    await app.user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(effort).toHaveAccessibleName("Esfuerzo Alto"));
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" })); await waitFor(() => expect(body?.effort).toBe("high"));
  });
  it("recupera por ID el modelo guardado fuera de la primera página y conserva la selección al guardar", async () => {
    const settings = platformSettings(); settings.defaultModelId = secondModel.id; settings.allowedModelIds = [secondModel.id]; settingsHandlers(undefined, settings);
    const reads: { page: number; pageSize: number; search: string | null }[] = [];
    let body: UpdatePlatformAssistantSettingsRequest | undefined;
    const firstPage: AssistantModelPriceResponse[] = Array.from({ length: 10 }, (_, index) => ({ ...firstModel, id: `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`, name: `Modelo ${index}` }));
    server.use(http.get("/api/platform/assistant/models", ({ request }) => {
      const query = new URL(request.url).searchParams;
      const page = Number(query.get("page"));
      const pageSize = Number(query.get("pageSize"));
      const search = query.get("search");
      reads.push({ page, pageSize, search });
      if (search === secondModel.id) return HttpResponse.json({ items: [secondModel], page, pageSize, totalCount: 1, hasNext: false });
      return HttpResponse.json({ items: page === 1 ? firstPage : [], page, pageSize, totalCount: 101, hasNext: page === 1 });
    }),
      http.put("/api/platform/assistant/settings", async ({ request }) => { body = await request.json() as UpdatePlatformAssistantSettingsRequest; return HttpResponse.json({ version: 21 }); }));
    const app = mountSettings(platformManager, limitsPath);
    await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(secondModel.name));
    expect(reads).toEqual([
      { page: 1, pageSize: 10, search: null },
      { page: 1, pageSize: 10, search: secondModel.id },
    ]);
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "51" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ defaultModelId: secondModel.id, allowedModelIds: [secondModel.id], effort: "medium", version: 20, dailyMessageLimit: 51, monthlyOrganizationBudget: { amount: 100, currency: "USD" }, keyAction: "keep" });
  });
  it("la selección persistida inactiva queda visible y no se sustituye al guardar", async () => {
    server.use(http.get("/api/platform/assistant/models", () => HttpResponse.json({ items: [{ ...firstModel, isActive: false }, secondModel], page: 1, pageSize: 100, totalCount: 2 })));
    const app = mountSettings(platformManager, limitsPath);
    await waitFor(() => expect(defaultModelPicker()).toHaveTextContent(`${firstModel.name} · No disponible`));
    fireEvent.change(screen.getByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "51" } });
    await app.user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findAllByText("Elegí un modelo activo permitido.")).not.toHaveLength(0);
    expect(app.client.getMutationCache().getAll()).toHaveLength(0);
  });
  it("crea con tarifas0.125/0.123456 intactas tras blur, rechaza7decimales y conserva key en Retry", async () => {
    const wire: Array<{ body: CreateAssistantModelRequest; key: string | null }> = [];
    server.use(http.post("/api/platform/assistant/models", async ({ request }) => { wire.push({ body: await request.json() as CreateAssistantModelRequest, key: request.headers.get("Idempotency-Key") }); return wire.length === 1 ? HttpResponse.error() : HttpResponse.json({ id: "new", version: 1 }); }));
    const app = mountSettings(platformManager, catalogPath);
    const add = await screen.findByRole("button", { name: "Agregar modelo" }); await app.user.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Agregar modelo" });
    // V2G-Editor: un alta va de «Modelo» a «Capacidades» y «Límites» con «Siguiente».
    expect(within(dialog).getByRole("button", { name: "Modelo" })).toHaveAttribute("aria-pressed", "true");
    expect(within(dialog).queryByRole("checkbox", { name: "Texto" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Agregar modelo" })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Nuevo modelo" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "ID" }), { target: { value: "new-model" } });
    const input = within(dialog).getByRole("textbox", { name: "Precio de entrada por millón" });
    const output = within(dialog).getByRole("textbox", { name: "Precio de salida por millón" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "0,125" } }); fireEvent.blur(input); expect(input).toHaveValue("0,125");
    fireEvent.change(output, { target: { value: "0,1234567" } }); fireEvent.blur(output);
    await app.user.click(within(dialog).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(output).toHaveFocus()); expect(output).toBeVisible(); expect(wire).toHaveLength(0);
    fireEvent.change(output, { target: { value: "0,123456" } }); fireEvent.blur(output); expect(output).toHaveValue("0,123456");
    await app.user.click(within(dialog).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Capacidades" })).toHaveFocus());
    expect(within(dialog).getByRole("button", { name: "Capacidades" })).toHaveAttribute("aria-pressed", "true");
    // Sin un esfuerzo no se pasa, y el foco va a la primera casilla de ese grupo.
    await app.user.click(within(dialog).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(within(dialog).getByRole("checkbox", { name: "Bajo" })).toHaveFocus());
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Texto" }));
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Medio" }));
    await app.user.click(within(dialog).getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Contexto (tokens)" })).toBeVisible());
    const cache = within(dialog).getByRole("group", { name: "Caché · por millón de tokens" });
    for (const [name, value] of [["Contexto (tokens)", "200000"], ["Salida máxima (tokens)", "4096"],
      ["Lectura de caché", "0,01"], ["Escritura de 5 minutos", "0,15"], ["Escritura de 1 hora", "0,25"]]) {
      const field = within(name.endsWith("(tokens)") ? dialog : cache).getByRole("textbox", { name });
      fireEvent.change(field, { target: { value } }); fireEvent.blur(field);
    }
    await app.user.click(within(dialog).getByRole("button", { name: "Agregar modelo" }));
    await waitFor(() => expect(app.client.getMutationCache().getAll().at(-1)?.state.status).toBe("error"));
    const mutation = app.client.getMutationCache().getAll().at(-1)!;
    await act(() => mutation.execute(mutation.state.variables));
    expect(wire[1]).toEqual(wire[0]); expect(wire[0].key).toBeTruthy();
    expect(wire[0].body).toMatchObject({ inputPricePerMillion: { amount: 0.125, currency: "USD" }, outputPricePerMillion: { amount: 0.123456, currency: "USD" }, provider: "Anthropic", isActive: true });
    expect(wire[0].body.technical).toMatchObject({ supportsText: true, efforts: ["medium"], maxInputTokens: 200000, maxOutputTokens: 4096, longContext: null,
      cacheReadPricePerMillion: { amount: 0.01, currency: "USD" }, cacheWrite5MinutesPricePerMillion: { amount: 0.15, currency: "USD" }, cacheWrite1HourPricePerMillion: { amount: 0.25, currency: "USD" } });
    expect(wire[0].body).not.toHaveProperty("technicalRevision");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument()); expect(add).toHaveFocus();
  });
  it("editar usa versión de apertura y cerrar abandona Retry; catálogo conserva la precisión de la tarifa", async () => {
    const wire: UpdateAssistantModelRequest[] = [];
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, async ({ request }) => { wire.push(await request.json() as UpdateAssistantModelRequest); return HttpResponse.error(); }));
    const app = mountSettings(platformManager, catalogPath);
    await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` });
    const price = within(dialog).getByRole("textbox", { name: "Precio de entrada por millón" }); expect(price).toHaveValue("0,125");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Editado" } });
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(wire).toHaveLength(1)); expect(wire[0].version).toBe(firstModel.version);
    await waitFor(() => expect(app.client.getMutationCache().getAll().at(-1)?.state.status).toBe("error")); const mutation = app.client.getMutationCache().getAll().at(-1)!;
    await app.user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); }); expect(wire).toHaveLength(1);
    expect(screen.getAllByText("USD 0,125")).not.toHaveLength(0);
  });
  it("cambiar de grupo cancela el Retry del diálogo de modelos con la señal del editor", async () => {
    let requests = 0;
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, () => { requests++; return HttpResponse.error(); }));
    const app = mountSettings(platformManager, catalogPath);
    await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Cambio privado del diálogo" } });
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(app.client.getMutationCache().getAll().at(-1)?.state.status).toBe("error"));
    const mutation = app.client.getMutationCache().getAll().at(-1)!;
    await act(() => app.router.navigate("?tab=general"));
    await act(async () => { await expect(mutation.execute(mutation.state.variables)).rejects.toMatchObject({ name: "AbortError" }); });
    expect(requests).toBe(1);
    expect(app.router.state.location.search).toBe("?tab=general");
    await app.user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  });
  it("editar se apaga sólo sin cambios y anuncia el guardado HTTP pendiente sin duplicarlo", async () => {
    const wire: UpdateAssistantModelRequest[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, async ({ request }) => {
      wire.push(await request.json() as UpdateAssistantModelRequest);
      await gate;
      return HttpResponse.json({ version: 4 });
    }));
    const app = mountSettings(platformManager, catalogPath);
    await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` });
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    const save = within(dialog).getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeDisabled();
    fireEvent.change(name, { target: { value: "Nombre nuevo" } });
    expect(save).toBeEnabled();
    fireEvent.change(name, { target: { value: firstModel.name } });
    expect(save).toBeDisabled();
    fireEvent.change(name, { target: { value: "Nombre nuevo" } });
    await app.user.click(save);
    try {
      await waitFor(() => expect(wire).toHaveLength(1));
      const saving = within(dialog).getByRole("button", { name: "Guardando…" });
      expect(saving).toBeDisabled();
      await app.user.click(saving);
      expect(wire).toHaveLength(1);
      expect(name).toHaveValue("Nombre nuevo");
    } finally {
      await act(async () => { release(); await gate; });
    }
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
  it("un modelo guardado hace releer el estado del Inicio, que nombra los modelos que se pueden elegir", async () => {
    server.use(http.put(`/api/platform/assistant/models/${firstModel.id}`, () => HttpResponse.json({ version: 4 })));
    const app = mountSettings(platformManager, catalogPath);
    const home = assistantStateQueryKey({ access: platformManager.access, tenantId: platformManager.activeTenantId ?? null, userId: platformManager.id });
    app.client.setQueryData(home, { models: [{ id: firstModel.id, name: firstModel.name }] });
    await app.user.click(await screen.findByRole("button", { name: `Editar ${firstModel.name}` }));
    const dialog = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Nombre nuevo" } });
    await app.user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(app.client.getQueryState(home)?.isInvalidated).toBe(true);
  });
  it("la pestaña vive en URL y protege el borrador antes de abandonarlo", async () => {
    const app = mountSettings(platformManager, limitsPath);
    fireEvent.change(await screen.findByRole("textbox", { name: "Consultas por persona por día" }), { target: { value: "77" } });
    await app.user.click(screen.getByRole("tab", { name: "Catálogo" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    expect(app.router.state.location.search).toBe("?tab=limits"); await app.user.click(within(dialog).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(app.router.state.location.search).toBe("?tab=catalog"));
    await app.user.click(screen.getByRole("tab", { name: "Topes" }));
    expect(await screen.findByRole("textbox", { name: "Consultas por persona por día" })).toHaveValue("50");
  });
  it("390: agregar va por las tres partes en la hoja, y cambiar de parte conserva lo cargado", async () => {
    asPhone(); let body: CreateAssistantModelRequest | undefined;
    server.use(http.post("/api/platform/assistant/models", async ({ request }) => { body = await request.json() as CreateAssistantModelRequest; return HttpResponse.json({ id: "new", version: 1 }); }));
    const app = mountSettings(platformManager, catalogPath);
    await app.user.click(await screen.findByRole("button", { name: "Agregar modelo" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar modelo" });
    const part = (name: string) => within(dialog).getByRole("button", { name });
    await app.user.click(part("Siguiente"));
    await waitFor(() => expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveFocus());
    expect(part("Modelo")).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Nombre" }), { target: { value: "Modelo del teléfono" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "ID" }), { target: { value: "phone-model" } });
    for (const name of ["Precio de entrada por millón", "Precio de salida por millón"]) { const field = within(dialog).getByRole("textbox", { name }); await waitFor(() => expect(field).toBeEnabled()); fireEvent.change(field, { target: { value: "1" } }); fireEvent.blur(field); }
    await app.user.click(part("Capacidades"));
    await app.user.click(within(dialog).getByRole("checkbox", { name: "Texto" })); await app.user.click(within(dialog).getByRole("checkbox", { name: "Bajo" }));
    await app.user.click(part("Modelo"));
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Modelo del teléfono");
    await app.user.click(part("Capacidades"));
    expect(within(dialog).getByRole("checkbox", { name: "Texto" })).toBeChecked();
    await app.user.click(part("Límites"));
    for (const [name, value] of [["Contexto (tokens)", "1000"], ["Salida máxima (tokens)", "100"], ["Lectura de caché", "0,1"], ["Escritura de 5 minutos", "0,2"], ["Escritura de 1 hora", "0,3"]]) {
      const field = within(dialog).getByRole("textbox", { name }); fireEvent.change(field, { target: { value } }); fireEvent.blur(field);
    }
    expect(await axe(dialog)).toHaveNoViolations();
    await app.user.click(part("Agregar modelo"));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ name: "Modelo del teléfono", providerModelId: "phone-model", technical: { supportsText: true, efforts: ["low"], maxInputTokens: 1000, maxOutputTokens: 100, longContext: null } });
  }, 15_000);
  it("390: la tarjeta abre una sola hoja de edición, que devuelve el foco al cerrar", async () => {
    asPhone(); const app = mountSettings(platformManager, catalogPath);
    const open = await screen.findByRole("button", { name: `Editar ${firstModel.name}` }); await app.user.click(open);
    const dialog = await screen.findByRole("dialog", { name: `Editar ${firstModel.name}` }); expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(await axe(dialog)).toHaveNoViolations();
    await app.user.click(within(dialog).getByRole("button", { name: "Cancelar" })); await waitFor(() => expect(open).toHaveFocus());
  });
});
