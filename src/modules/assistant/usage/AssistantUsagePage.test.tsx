import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture } from "@/shared/i18n";
import type { AssistantUsagePageResponse, AssistantUsageRowResponse } from "@/modules/assistant/api/types";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rateLimited, waitForManualRetry } from "@/test/utils/retryAfter";
import { businessManager, mountSettings, platformManager, settingsHandlers } from "../settings/settingsTestSupport";

beforeAll(async () => { await import("./OrganizationAssistantUsagePage"); await import("./PlatformAssistantUsagePage"); });
beforeEach(() => settingsHandlers());
afterEach(async () => { vi.unstubAllGlobals(); await act(async () => { await changeCulture("es-AR"); }); });
const orgPath = "/org/asistente/uso?month=2026-10";
const platPath = "/plataforma/asistente/uso?month=2026-10";
function row(overrides: Partial<AssistantUsageRowResponse> = {}): AssistantUsageRowResponse {
  return { kind: "day", day: "2026-10-07", displayName: "", queries: 212, inputTokens: 2457600000, outputTokens: 10, cacheReadTokens: 5, cacheWriteTokens: 2,
    cost: { amount: 6.1, currency: "USD" }, peopleCount: 8, fundingMode: null, dailyUsage: null, budgetProgress: null, ...overrides };
}
function page(items = [row()], overrides: Partial<AssistantUsagePageResponse> = {}): AssistantUsagePageResponse {
  return { month: "2026-10", cost: { amount: 77.125, currency: "USD" }, budget: { amount: 100, currency: "USD" }, totalQueries: 1284, peopleCount: 9,
    organizationCount: null, budgetProgress: { fraction: 0.77125, status: "WithinLimit" },
    rows: { items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false }, ...overrides };
}
function orgHandler(data = page()) { server.use(http.get("/api/organization/assistant/usage", () => HttpResponse.json(data))); }

describe("Uso Business: contrato agregado sin permiso de chat", () => {
  it("Por día muestra personas del servidor y dinero central, sin pedir State/Settings", async () => {
    let otherReads = 0;
    server.use(http.get("/api/organization/assistant", () => { otherReads++; return HttpResponse.json({}, { status: 501 }); }),
      http.get("/api/organization/assistant/settings", () => { otherReads++; return HttpResponse.json({}, { status: 501 }); }));
    orgHandler(); mountSettings(businessManager, orgPath);
    expect(await screen.findByRole("columnheader", { name: "Personas" })).toBeVisible();
    // V2G-Dia: la banda lleva el mes una sola vez, en su selector y como su rango (205).
    expect(screen.getByRole("heading", { level: 1, name: "Uso del Asistente" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Mes" })).toHaveTextContent("01/10/2026 – 31/10/2026");
    expect(screen.getAllByText("01/10/2026 – 31/10/2026")).toHaveLength(1);
    const day = within(screen.getByRole("table")).getAllByRole("row")[1];
    expect(day).toHaveTextContent("07/10/2026"); expect(within(day).getAllByRole("cell")[2]).toHaveTextContent("8"); expect(day).toHaveTextContent("USD 6,10");
    const summary = screen.getByRole("group", { name: "Resumen de uso" });
    expect(summary).toHaveTextContent("Costo del mesUSD 77,13"); expect(summary).toHaveTextContent("Consultas del mes1.284"); expect(summary).toHaveTextContent("Personas9");
    expect(screen.getByText("Uso del tope mensual").parentElement).toHaveTextContent("USD 77,13 de USD 100,0077,13%");
    const usageTable = screen.getByRole("region", { name: "Uso por día" });
    expect(within(usageTable).getByRole("group", { name: "Uso por día o persona" })).toBeVisible(); expect(within(usageTable).getByRole("table")).toBeVisible();
    expect(screen.queryByText("Aviso de consumo")).not.toBeInTheDocument();
    expect(within(summary).queryByRole("button")).not.toBeInTheDocument();
    expect(otherReads).toBe(0); expect(screen.queryByRole("textbox", { name: "Tu consulta" })).not.toBeInTheDocument();
    expect(await axe(screen.getByRole("main"))).toHaveNoViolations();
  });
  it("en-US conserva dinero y mes del formato central", async () => {
    await changeCulture("en-US"); orgHandler(); mountSettings({ ...businessManager, culture: "en-US" }, orgPath);
    expect(await screen.findByRole("columnheader", { name: "People" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Month" })).toHaveTextContent("10/01/2026 – 10/31/2026");
    expect(screen.getByText(/USD\s6\.10/)).toBeVisible();
  });
  it("sin presupuesto aplicable conserva costo y conteos sin inventar un tope", async () => {
    orgHandler(page(undefined, { budget: null, budgetProgress: null })); mountSettings(businessManager, orgPath);
    const summary = await screen.findByRole("group", { name: "Resumen de uso" });
    expect(summary).toHaveTextContent("Costo del mesUSD 77,13"); expect(summary).toHaveTextContent("Consultas del mes1.284"); expect(summary).toHaveTextContent("Personas9");
    expect(screen.queryByText("Uso del tope mensual")).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
  it("el mes histórico no toma financiación ni cuota de Settings/State actuales", async () => {
    let otherReads = 0;
    server.use(http.get("/api/organization/assistant", () => { otherReads++; return HttpResponse.json({}, { status: 403 }); }),
      http.get("/api/organization/assistant/settings", () => { otherReads++; return HttpResponse.json({}, { status: 403 }); }));
    orgHandler(page([row({ kind: "person", day: null, personId: "person-a", displayName: "Lucía Test", dailyLimit: null, dailyUsage: null })], { month: "2026-09" }));
    mountSettings(businessManager, "/org/asistente/uso?month=2026-09&groupBy=person");
    const person = within(await screen.findByRole("table")).getAllByRole("row")[1];
    expect(within(person).getAllByRole("cell")[1]).toHaveTextContent("—");
    expect(screen.queryByText("Aviso de consumo")).not.toBeInTheDocument();
    expect(otherReads).toBe(0);
  });
  it.each([["NearLimit", 0.1, "Cerca del tope"], ["LimitReached", 0.2, "Llegó al tope"]] as const)("un mes pasado usa status %s incluso si la fracción contradice el umbral, sin avisar en presente", async (status, fraction, text) => {
    orgHandler(page(undefined, { budgetProgress: { fraction, status } })); mountSettings(businessManager, orgPath);
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByRole("progressbar", { name: "Uso del tope mensual" })).toHaveAttribute("value", String(fraction));
    expect(screen.queryByText(/tope mensual\./)).not.toBeInTheDocument(); expect(screen.queryByText("Aviso de consumo")).not.toBeInTheDocument();
  });
  it("fracción superior a1 conserva su texto; null no se convierte en cero", async () => {
    orgHandler(page(undefined, { budgetProgress: { fraction: 1.25, status: "LimitReached" } }));
    const app = mountSettings(businessManager, orgPath);
    expect(await screen.findByText(/125\s?%/)).toBeVisible();
    orgHandler(page(undefined, { budgetProgress: null, budget: null }));
    await act(() => app.client.invalidateQueries({ queryKey: ["assistant"] }));
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
    expect(screen.queryByText(/^0\s?%$/)).not.toBeInTheDocument();
  });
  it("cambiar a Por persona reinicia página y sólo usa dailyUsage publicado", async () => {
    const urls: URL[] = [];
    server.use(http.get("/api/organization/assistant/usage", ({ request }) => {
      const url = new URL(request.url); urls.push(url);
      return HttpResponse.json(url.searchParams.get("groupBy") === "person" ? page([row({ kind: "person", day: null, personId: "person-a", displayName: "Lucía Test", peopleCount: null,
        dailyUsage: { dayUtc: "2026-10-11", resetAtUtc: "2026-10-12T00:00:00Z", scope: "PlatformKey", queries: 7, limit: 50, limitReached: true } })]) : page());
    }));
    const app = mountSettings(businessManager, orgPath + "&page=3");
    await screen.findByRole("columnheader", { name: "Día" });
    await app.user.click(screen.getByRole("button", { name: "Por persona" }));
    expect(await screen.findByText("Lucía Test")).toBeVisible();
    const person = within(screen.getByRole("table")).getAllByRole("row")[1];
    expect(within(person).getAllByRole("cell")[1]).toHaveTextContent("7 de 50 · Llegó al tope");
    expect(urls.at(-1)?.searchParams.get("page")).toBe("1"); expect(urls.at(-1)?.searchParams.get("groupBy")).toBe("person");
    expect(urls.at(-1)?.searchParams.has("userId")).toBe(false);
  });
  it("MonthField cambia el mes y reinicia la página sin límites de historia inventados", async () => {
    const urls: URL[] = [];
    server.use(http.get("/api/organization/assistant/usage", ({ request }) => { const url = new URL(request.url); urls.push(url); return HttpResponse.json(page()); }));
    const app = mountSettings(businessManager, orgPath + "&page=2");
    await screen.findByRole("table");
    await app.user.click(screen.getByRole("combobox", { name: "Mes" }));
    await app.user.click(screen.getByRole("option", { name: "09" }));
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("month")).toBe("2026-09"));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("1");
  });
  it("un mes inválido no alcanza la API", async () => {
    let reads = 0; server.use(http.get("/api/organization/assistant/usage", () => { reads++; return HttpResponse.json(page()); }));
    mountSettings(businessManager, "/org/asistente/uso?month=invalid");
    expect(await screen.findByRole("combobox", { name: "Mes" })).toHaveAttribute("aria-invalid", "true"); expect(reads).toBe(0);
  });
  it("la página fuera de rango usa totalPages publicado, sin calcularlo desde el total", async () => {
    const pages: string[] = [];
    server.use(http.get("/api/organization/assistant/usage", ({ request }) => {
      const requested = new URL(request.url).searchParams.get("page") ?? "1"; pages.push(requested);
      return HttpResponse.json(page(requested === "6" ? [] : [row()], { rows: { items: requested === "6" ? [] : [row()], page: Number(requested), pageSize: 10, totalCount: 10000, totalPages: 3, hasPrevious: true, hasNext: false } }));
    }));
    mountSettings(businessManager, orgPath + "&page=6");
    await waitFor(() => expect(pages).toEqual(["6", "3"]));
    expect(await screen.findByRole("table")).toBeVisible();
  });
  it("al cambiar persona no muestra su resumen ni filas anteriores durante la nueva lectura", async () => {
    let reads = 0;
    let release: (data: AssistantUsagePageResponse) => void = () => {};
    const pending = new Promise<AssistantUsagePageResponse>((resolve) => { release = resolve; });
    const previous = page([row({ kind: "person", personId: "old-person", displayName: "Persona anterior" })]);
    const next = page([row({ kind: "person", personId: "new-person", displayName: "Persona actual" })], { cost: { amount: 2, currency: "USD" } });
    server.use(http.get("/api/organization/assistant/usage", async () => HttpResponse.json(++reads === 1 ? previous : await pending)));
    const app = mountSettings(businessManager, orgPath + "&groupBy=person");
    try {
      await screen.findByText("Persona anterior");
      await act(async () => { app.client.setQueryData(currentUserQueryKey, { ...businessManager, id: "new-actor" }); });
      await waitFor(() => expect(reads).toBe(2));
      expect(screen.queryByText("Persona anterior")).not.toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Resumen de uso" })).not.toBeInTheDocument();
      await act(async () => { release(next); });
      expect(await screen.findByText("Persona actual")).toBeVisible();
    } finally { release(next); }
  });
  it.each(["off", "forbidden"] as const)("%s se resuelve antes de llamar Uso", async (state) => {
    let reads = 0; server.use(http.get("/api/organization/assistant/usage", () => { reads++; return HttpResponse.json(page()); }));
    const me = state === "off" ? { ...businessManager, features: [] } : { ...businessManager, effectivePermissions: { ...businessManager.effectivePermissions, organization: [] } };
    mountSettings(me, orgPath);
    expect(await screen.findByText(state === "off" ? "No encontramos esta página" : "No tenés permiso.")).toBeVisible(); expect(reads).toBe(0);
  });
  it("390px Por persona conserva el mes anterior sin convertir cuota ausente en cero", async () => {
    asPhone(); orgHandler(page([row({ kind: "person", day: null, personId: "person-a", displayName: "Lucía Test", peopleCount: null, dailyUsage: null })], { month: "2026-09" }));
    mountSettings(businessManager, "/org/asistente/uso?month=2026-09&groupBy=person");
    expect(await screen.findByText("Lucía Test")).toBeVisible(); expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("0 de 50")).not.toBeInTheDocument(); expect(await axe(screen.getByRole("main"))).toHaveNoViolations();
  });
  it("rechazo HTTP403 de Uso conserva la pantalla de permiso, nunca mes vacío", async () => {
    server.use(http.get("/api/organization/assistant/usage", () => HttpResponse.json({ code: "Authorization.Forbidden" }, { status: 403 })));
    mountSettings(businessManager, orgPath);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible(); expect(screen.queryByText("Sin uso este mes")).not.toBeInTheDocument();
  });
  it("un mes pasado sin uso no revela conversaciones ni inventa datos, y vuelve al mes en curso", async () => {
    const months: string[] = [];
    server.use(http.get("/api/organization/assistant/usage", ({ request }) => {
      const month = new URL(request.url).searchParams.get("month")!; months.push(month);
      return HttpResponse.json(page([], { month, totalQueries: 0, peopleCount: 0, cost: { amount: 0, currency: "USD" }, budget: null, budgetProgress: null }));
    }));
    const app = mountSettings(businessManager, orgPath);
    expect(await screen.findByText("Sin uso este mes")).toBeVisible(); expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Resumen de uso" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Uso por día o persona" })).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Volver al mes actual" }));
    expect(await screen.findByText("Cuando haya consultas completadas vas a verlas acá.")).toBeVisible();
    expect(months.at(-1)).not.toBe("2026-10"); expect(screen.queryByRole("button", { name: "Volver al mes actual" })).not.toBeInTheDocument();
  });
  it("con consumo solo de cuentas eliminadas, Por persona conserva el resumen y el camino a Por día", async () => {
    orgHandler(page([])); mountSettings(businessManager, orgPath + "&groupBy=person");
    expect(await screen.findByText("No hay personas para mostrar")).toBeVisible();
    expect(screen.getByRole("group", { name: "Resumen de uso" })).toBeVisible(); expect(screen.getByRole("button", { name: "Por día" })).toBeEnabled();
  });
  it("al cambiar de vista, el resumen y el selector quedan mientras llegan las otras filas", async () => {
    let release = () => {}; const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/organization/assistant/usage", async ({ request }) => {
      if (new URL(request.url).searchParams.get("groupBy") !== "person") return HttpResponse.json(page());
      await pending; return HttpResponse.json(page([row({ kind: "person", day: null, personId: "person-a", displayName: "Lucía Test", peopleCount: null })]));
    }));
    const app = mountSettings(businessManager, orgPath);
    try {
      await screen.findByText("07/10/2026");
      await app.user.click(screen.getByRole("button", { name: "Por persona" }));
      await waitFor(() => expect(screen.queryByText("07/10/2026")).not.toBeInTheDocument());
      expect(screen.getByRole("group", { name: "Resumen de uso" })).toBeVisible(); expect(screen.getByRole("button", { name: "Por persona" })).toHaveFocus();
    } finally { release(); }
    expect(await screen.findByText("Lucía Test")).toBeVisible();
  });
  it.each([false, true])("un 429 al abrir el mes espera y solo reintenta a pedido (teléfono: %s)", async (phone) => {
    if (phone) asPhone();
    let reads = 0;
    server.use(http.get("/api/organization/assistant/usage", () => ++reads === 1 ? rateLimited() : HttpResponse.json(page())));
    const retry = await waitForManualRetry(() => { mountSettings(businessManager, orgPath); });
    expect(reads).toBe(1);
    await userEvent.click(retry);
    expect(await screen.findByRole("group", { name: "Resumen de uso" })).toBeVisible();
    expect(reads).toBe(2);
  });
  it("501 muestra error reintentable; una respuesta válida posterior reemplaza el error", async () => {
    let reads = 0;
    server.use(http.get("/api/organization/assistant/usage", () => ++reads === 1 ? HttpResponse.json({ code: "General.Contract.NotImplemented" }, { status: 501 }) : HttpResponse.json(page())));
    const app = mountSettings(businessManager, orgPath);
    expect(await screen.findByText("No pudimos abrir esta pantalla")).toBeVisible(); expect(screen.queryByText("Sin uso este mes")).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Reintentar" })); await screen.findByRole("table"); expect(reads).toBe(2);
  });
});

describe("Tope del mes en curso (F052)", () => {
  const usd = (amount: number) => ({ amount, currency: "USD" });
  // Sin ?month=: la pantalla pide el mes en curso y la respuesta es de ese mes.
  function currentHandler(overrides: Partial<AssistantUsagePageResponse>) {
    let otherReads = 0;
    server.use(http.get("/api/organization/assistant/settings", () => { otherReads++; return HttpResponse.json({}, { status: 500 }); }),
      http.get("/api/organization/assistant/usage", ({ request }) => HttpResponse.json(page(undefined, { month: new URL(request.url).searchParams.get("month")!, ...overrides }))));
    return () => otherReads;
  }
  it.each([
    ["cerca, con la clave de Plataforma", "NearLimit", 0.8, usd(80), "Estás cerca del tope mensual.", "Plataforma", "Soporte de Plataforma"],
    ["en el tope, con clave propia", "LimitReached", 1, null, "Llegaste al tope mensual. Las consultas rápidas siguen disponibles.", "Propia", "Dueños con correo verificado"],
  ] as const)("%s", async (_, status, fraction, platformKeyCost, text, key, recipient) => {
    const otherReads = currentHandler({ cost: usd(fraction * 100), platformKeyCost, budgetProgress: { fraction, status } });
    mountSettings(businessManager, "/org/asistente/uso");
    expect(await screen.findByText(text)).toBeVisible();
    const notice = screen.getByRole("region", { name: "Aviso de consumo" });
    expect(notice).toHaveTextContent(`Clave${key}`); expect(notice).toHaveTextContent(`Destinatario${recipient}`);
    expect(screen.getByRole("table")).toBeVisible(); expect(otherReads()).toBe(0);
    expect(await axe(screen.getByRole("main"))).toHaveNoViolations();
  });
  it("dentro del tope no hay aviso", async () => {
    currentHandler({ platformKeyCost: usd(79.99), budgetProgress: { fraction: 0.7999, status: "WithinLimit" } });
    mountSettings(businessManager, "/org/asistente/uso");
    expect(await screen.findByRole("progressbar", { name: "Uso del tope mensual" })).toBeVisible();
    expect(screen.queryByText("Estás cerca del tope mensual.")).not.toBeInTheDocument(); expect(screen.queryByText("Aviso de consumo")).not.toBeInTheDocument();
  });
  it("si la respuesta no dice qué clave pagó, avisa del tope sin afirmar quién paga", async () => {
    currentHandler({ platformKeyCost: undefined, budgetProgress: { fraction: 0.9, status: "NearLimit" } });
    mountSettings(businessManager, "/org/asistente/uso");
    expect(await screen.findByText("Estás cerca del tope mensual.")).toBeVisible(); expect(screen.queryByText("Aviso de consumo")).not.toBeInTheDocument();
  });
});

describe("Uso Platform y teléfono", () => {
  const reader = { ...platformManager, moduleCapabilities: [{ key: "assistant", available: false, canConfigure: false, canReadUsage: true }],
    effectivePermissions: { ...platformManager.effectivePermissions, platform: ["platform.assistant.read"] } };
  function platformData() {
    const organization = row({ kind: "organization", day: null, organizationId: "organization-a", displayName: "Grupo Prueba", fundingMode: "PlatformKey", peopleCount: null,
      monthlyBudget: { amount: 100, currency: "USD" }, budgetProgress: { fraction: 0.06, status: "WithinLimit" } });
    return page([organization, { ...organization, fundingMode: "OwnKey", cost: { amount: 44.2, currency: "USD" }, monthlyBudget: { amount: 300, currency: "USD" }, budgetProgress: { fraction: 0.2, status: "NearLimit" } },
      row({ kind: "personal", day: null, displayName: "Personas", fundingMode: "PlatformKey", peopleCount: null,
        monthlyBudget: { amount: 50, currency: "USD" }, budgetProgress: { fraction: 0.17, status: "WithinLimit" } }),
      row({ kind: "operator", day: null, displayName: "Operadores", fundingMode: "PlatformKey", peopleCount: null })],
    { platformKeyCost: { amount: 68.2, currency: "USD" }, organizationCount: 1, budgetProgress: null });
  }
  it("read sin chat/config ve dos financiaciones históricas y categorías; el resumen no suma sus costos", async () => {
    server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json(platformData())));
    mountSettings(reader, platPath);
    expect(await screen.findByText("USD 68,20")).toBeVisible(); expect(screen.getAllByText("Grupo Prueba")).toHaveLength(2);
    const personalRow = screen.getByText("Personas").closest("tr")!;
    expect(personalRow).toBeVisible(); expect(personalRow).toHaveTextContent("USD 50,00");
    expect(screen.getByRole("region", { name: "Uso por organización y clave" })).toBeVisible();
    expect(screen.getAllByText("Cerca del tope")).toHaveLength(1);
    expect(screen.getByText("Operadores")).toBeVisible();
    expect(await axe(screen.getByRole("main"))).toHaveNoViolations();
  });
  it("390px conserva lista sin links a conversaciones ni tabla", async () => {
    asPhone(); server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json(platformData())));
    mountSettings(reader, platPath);
    expect(await screen.findByText("USD 68,20")).toBeVisible(); expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByText("Grupo Prueba")).toHaveLength(2); expect(screen.queryByRole("link", { name: /Grupo Prueba/ })).not.toBeInTheDocument();
    // V2G-Consumo: la tercera tarjeta también se ve en el teléfono.
    expect(screen.getByRole("group", { name: "Resumen de uso" })).toHaveTextContent("Organizaciones1");
    expect(await axe(screen.getByRole("main"))).toHaveNoViolations();
  });
  it.each([
    ["Grupo Prueba Plataforma", "La plataforma financia USD 6,10 de esta organización."],
    ["Grupo Prueba Propia", "USD 44,20 con clave propia. Se excluyen del costo de Plataforma."],
    ["Personas Plataforma", "Costo agregado de Personas. El tope corresponde a todo el acceso personal."],
    ["Operadores Plataforma", "Solo totales de operadores. No se exponen usuarios ni conversaciones."],
  ])("la ficha de %s dice quién paga, se abre con el teclado y devuelve el foco", async (name, sentence) => {
    server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json(platformData())));
    const app = mountSettings(reader, platPath);
    const trigger = await screen.findByRole("button", { name });
    act(() => trigger.focus()); await app.user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: name.replace(/ (Plataforma|Propia)$/, "") });
    expect(dialog).toHaveAccessibleDescription(sentence);
    expect(dialog).toHaveTextContent(sentence); expect(await axe(dialog)).toHaveNoViolations();
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument()); expect(trigger).toHaveFocus();
  });
  it("390px: la ficha se abre desde la tarjeta", async () => {
    asPhone(); server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json(platformData())));
    const app = mountSettings(reader, platPath);
    await app.user.click(await screen.findByRole("button", { name: "Grupo Prueba Propia" }));
    const dialog = await screen.findByRole("dialog", { name: "Grupo Prueba" });
    expect(dialog).toHaveTextContent("con clave propia"); expect(within(dialog).getByRole("progressbar")).toHaveAttribute("value", "0.2");
  });
  it.each([
    ["solo uso", reader, true],
    ["uso y configuración", { ...reader, moduleCapabilities: [{ ...reader.moduleCapabilities[0], canConfigure: true }] }, false],
    ["uso y chat, aunque el módulo no esté disponible", { ...reader, effectivePermissions: { ...reader.effectivePermissions, platform: ["platform.assistant.read", "platform.assistant.use"] } }, false],
  ] as const)("F068, %s", async (_, me, shown) => {
    server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json(platformData())));
    mountSettings(me as typeof reader, platPath);
    await screen.findByText("USD 68,20");
    expect(screen.queryAllByText("Solo consulta de uso. Sin chat ni configuración.")).toHaveLength(shown ? 1 : 0);
  });
  it("costo de plataforma ausente queda sin dato y no toma el costo combinado", async () => {
    server.use(http.get("/api/platform/assistant/usage", () => HttpResponse.json({ ...platformData(), platformKeyCost: null })));
    mountSettings(reader, platPath);
    const summary = await screen.findByRole("group", { name: "Resumen de uso" });
    expect(within(summary).getByText("—")).toBeVisible(); expect(within(summary).queryByText("USD 77,13")).not.toBeInTheDocument();
  });
});
