import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { delay, http, HttpResponse, type HttpResponseResolver } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { utcAfterDays } from "@/shared/time/serverClock";
import { asPhone } from "@/test/utils/phone";

const base = "/api/organization/integrations";
const listPath = "/org/configuracion/integraciones";
const newPath = listPath + "/nueva";
const connectPath = listPath + "/conectar";
const secret = "abmi_8cZR6fEs_secret_visible_una_vez";
const integration = {
  id: "bi", name: "BI de ventas", prefix: "8cZR6fEs", last4: "_vez", status: "active",
  expiresAtUtc: "2027-03-08T15:00:00Z", lastUsedAtUtc: null, version: 9, description: null,
  roles: [{ roleId: "company-reader", roleName: "Vende", companyId: "north", companyName: "Delta Norte" }],
  createdAtUtc: "2026-12-08T15:00:00Z", createdBy: { kind: "user", name: "Carolina" }, revokedAtUtc: null,
};
const page = (items: readonly unknown[]) => ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function view(path: string, enabled = true, permitted = true) {
  const me = { ...businessE6Admin, features: enabled ? ["integrations"] : [],
    effectivePermissions: { ...businessE6Admin.effectivePermissions, organization: permitted ? ["integrations.manage"] : [] } };
  return renderRouteWithProviders(path, { as: "business-e6-admin", me });
}

type View = ReturnType<typeof view>;

function createHandlers(issue: HttpResponseResolver) {
  server.use(http.get(base, () => HttpResponse.json(page([integration]))),
    http.get(base + "/companies", () => HttpResponse.json(page([{ id: "north", name: "Delta Norte" }]))),
    http.get(base + "/roles", ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.get("companyId") === "north"
      ? [{ id: "company-reader", name: "Vende" }] : []))),
    http.post(base, issue));
}

async function fillCredential(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByRole("textbox", { name: "Nombre" }), integration.name);
  await user.click(screen.getByRole("button", { name: /^Empresa/ }));
  await user.click(await screen.findByRole("option", { name: "Delta Norte" }));
  await user.click(screen.getByRole("button", { name: /^Roles en la empresa/ }));
  await user.click(await screen.findByRole("option", { name: "Vende" }));
  await user.keyboard("{Escape}");
}

const currentStep = () => within(screen.getByRole("list", { name: "Pasos del alta" })).getAllByRole("listitem").find((item) => item.getAttribute("aria-current") === "step");

function expectSecretNotStored(queryClient: View["queryClient"], router: View["router"]) {
  expect(JSON.stringify(queryClient.getMutationCache().getAll().map((mutation) => mutation.state))).not.toContain(secret);
  expect(JSON.stringify(queryClient.getQueryCache().getAll().map((query) => query.state.data))).not.toContain(secret);
  expect(JSON.stringify(router.state.location)).not.toContain(secret);
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

afterEach(() => { vi.unstubAllGlobals(); });

describe("Integraciones de organización", () => {
  it("copia la receta sin secretos, elige una credencial y separa lectura de clientes de escritura", async () => {
    const user = userEvent.setup();
    const copy = vi.spyOn(navigator.clipboard, "writeText");
    const address = "https://portal.ejemplo.com/mcp";
    const tools = [
      { name: "read_v1", title: "Leer consultas", saves: false, permission: "Ver consultas", example: "¿Qué preguntaron?", description: "Consultas recientes", readsThirdPartyText: true },
      { name: "edit_v1", title: "Editar roles", saves: true, example: "Editá un rol", description: "Guarda cambios" },
      { name: "submit_feedback_v1", title: "Enviar comentarios", saves: true, example: "Enviar un comentario", description: "Envía comentarios a la organización" },
      { name: "other_v1", title: "Otra consulta", saves: false, example: "Ver datos", description: "Datos internos" },
    ];
    let reads = 0;
    server.use(http.get(base, () => HttpResponse.json(page([integration]))),
      http.get(base + "/bi", () => HttpResponse.json(integration)),
      http.get(base + "/tools", ({ request }) => {
        const selected = new URL(request.url).searchParams.get("credentialId") === "bi";
        if (selected) reads++;
        return HttpResponse.json({ address, tools: selected ? tools.map((tool) => ({
          ...tool, visible: tool.name !== "other_v1" && (tool.name !== "edit_v1" || reads === 1),
        })) : tools });
      }));
    const { router } = view(listPath);
    await user.click(await screen.findByRole("link", { name: "Conectar por MCP" }));
    expect(router.state.location.pathname).toBe(connectPath);
    await user.click(await screen.findByRole("button", { name: "Copiar dirección" }));
    expect(copy).toHaveBeenLastCalledWith(address);
    await user.click(screen.getByRole("button", { name: "Copiar configuración" }));
    expect(copy).toHaveBeenLastCalledWith(expect.stringContaining("Bearer TU-SECRETO"));
    await user.click(screen.getByRole("button", { name: /^Programa/ }));
    await user.click(await screen.findByRole("option", { name: "Codex" }));
    await user.click(screen.getByRole("button", { name: "Copiar configuración" }));
    expect(copy).toHaveBeenLastCalledWith(expect.stringContaining('bearer_token_env_var = "MI_ORGANIZACION_MCP"'));
    expect(screen.queryByText(/lee lo que escriben/)).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Credencial/ }));
    await user.click(await screen.findByRole("option", { name: "BI de ventas" }));
    expect(await screen.findByText(/lee lo que escriben/)).toBeVisible();
    expect(screen.getByText("No la ve")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Leer consultas/ }));
    expect(screen.getByText("¿Qué preguntaron?")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Volver a mirar" }));
    await waitFor(() => expect(reads).toBeGreaterThan(1));
    expect(await screen.findByText(/Evitá copiar datos de clientes/)).toBeVisible();
    expect(screen.queryByText(/lee lo que escriben/)).not.toBeInTheDocument();
  });

  it("ofrece crear la primera credencial y no inventa actividad", async () => {
    asPhone();
    server.use(http.get(base, () => HttpResponse.json(page([]))),
      http.get(base + "/tools", () => HttpResponse.json({ address: "/mcp", tools: [] })));
    view(connectPath);
    expect(await screen.findByText("Todavía no hay ninguna credencial")).toBeVisible();
    expect(screen.getByRole("link", { name: "Crear integración" })).toHaveAttribute("href", newPath);
    expect(screen.queryByRole("button", { name: "Volver a mirar" })).toBeNull();
  });

  it("abre la credencial desde la ficha, permite volver y funciona con una versión sin marcas de texto externo", async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    server.use(http.get(base + "/bi", () => HttpResponse.json(integration)),
      http.get(base + "/bi/feedback", () => HttpResponse.json(page([]))),
      http.get(base + "/tools", ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ address: "/mcp", lastUsedAtUtc: "2026-12-26T11:42:00Z", tools: [
          { name: "read_v1", title: "Listar roles", saves: false, example: "Ver roles", visible: true, description: "Roles actuales" },
          { name: "edit_v1", title: "Editar roles", saves: true, example: "Editar un rol", visible: true, description: "Modifica un rol" },
        ] });
      }));
    const { router } = view(listPath + "/bi");
    await user.click(await screen.findByRole("link", { name: "Conectar por MCP" }));
    const search = await screen.findByRole("searchbox", { name: "Buscar herramientas" });
    expect(seen).toEqual(["?credentialId=bi"]);
    expect(screen.queryByText(/lee lo que escriben/)).toBeNull();
    expect(screen.getByRole("button", { name: "Copiar dirección" })).toBeVisible();
    await user.type(search, "edit_v1");
    expect(screen.queryByText("Listar roles")).toBeNull();
    expect(screen.getByText("Editar roles")).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Credencial" }));
    expect(router.state.location.pathname).toBe(listPath + "/bi");
  });

  it.each([[false, true], [true, false]])("protege el catálogo con módulo %s y permiso %s", async (enabled, permitted) => {
    const seen: string[] = [];
    server.use(http.get(base + "/*", ({ request }) => { seen.push(request.url); return HttpResponse.json({}); }));
    view(connectPath + "?credentialId=bi", enabled, permitted);
    if (enabled) expect(await screen.findByText(/No tenés permiso/)).toBeVisible();
    else expect(await screen.findByRole("heading", { name: /No encontramos|No existe|Página no encontrada/i })).toBeVisible();
    expect(seen).toEqual([]);
  });

  it("prueba el secreto solo a pedido, sin sesión, sin guardar ni repetir automáticamente", async () => {
    const user = userEvent.setup();
    createHandlers(() => HttpResponse.json({ ...integration, secret }, { status: 201 }));
    const requests: Request[] = [];
    server.use(http.post("/mcp", async ({ request }) => {
      requests.push(request.clone());
      if (requests.length === 1) return new HttpResponse(null, { status: 401 });
      const tools = requests.length === 2 ? [{ name: "legacy" }] :
        [true, false].map((readOnlyHint) => ({ name: String(readOnlyHint), annotations: { readOnlyHint } }));
      return HttpResponse.text('event: message\ndata: ' + JSON.stringify({ jsonrpc: "2.0", id: 1, result: { tools } }) + '\n\n',
        { headers: { "Content-Type": "text/event-stream" } });
    }));
    const { router, queryClient } = view(newPath);
    await fillCredential(user);
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    const test = await screen.findByRole("button", { name: "Probar la conexión" });
    expect(requests).toHaveLength(0);
    await user.click(test);
    expect(await screen.findByText(/No pude comprobarlo/)).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0].headers.get("Authorization")).toBe("Bearer " + secret);
    expect(requests[0].credentials).toBe("omit");
    expect(requests[0].redirect).toBe("error");
    expect(requests[0].url).not.toContain(secret);
    expect(await requests[0].json()).toMatchObject({ method: "tools/list", params: {} });
    await user.click(screen.getByRole("button", { name: "Probar de nuevo" }));
    expect(await screen.findByText("Anda. Ve 1 herramienta.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Probar de nuevo" }));
    expect(await screen.findByText(/Anda. Ve 2 herramientas/)).toHaveTextContent(/1 consulta.*1 guarda/);
    expectSecretNotStored(queryClient, router);
  });

  it.each([true, false])("entra al listado desde Configuración (teléfono: %s) sin leer las preferencias de organización", async (phone) => {
    if (phone) asPhone();
    let coreReads = 0;
    server.use(http.get("/api/organization/settings", () => { coreReads++; return HttpResponse.json({}); }),
      http.get(base, ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.has("status") ? [] : [integration]))));
    const { router } = view("/org/configuracion");
    await userEvent.setup().click(await screen.findByRole("link", { name: "Integraciones" }));
    expect(router.state.location.pathname).toBe(listPath);
    expect(await screen.findByRole("button", { name: "BI de ventas" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Nueva integración" })).toHaveAttribute("href", newPath);
    expect(coreReads).toBe(0);
  });

  it("filtra por pestaña y nombre, y abre la ficha desde la consulta rápida para volver a la misma lista", async () => {
    const user = userEvent.setup();
    const asked: string[] = [];
    server.use(http.get(base, ({ request }) => { asked.push(new URL(request.url).search); return HttpResponse.json(page([integration])); }),
      http.get(base + "/bi", () => HttpResponse.json(integration)), http.get(base + "/bi/feedback", () => HttpResponse.json(page([]))));
    const { router } = view(listPath);
    await user.click(await screen.findByRole("tab", { name: "Activas" }));
    await user.type(screen.getByRole("searchbox", { name: "Buscar integración" }), "ventas");
    await waitFor(() => expect(asked.at(-1)).toMatch(/search=ventas.*status=active|status=active.*search=ventas/));
    await user.click(await screen.findByRole("button", { name: "BI de ventas" }));
    const quick = within(await screen.findByRole("dialog", { name: "Integración" }));
    expect(await quick.findByText("Vende en Delta Norte")).toBeVisible();
    expect(await axe(document.body)).toHaveNoViolations();
    await user.click(quick.getByRole("link", { name: "Abrir la ficha" }));
    await user.click(await screen.findByRole("link", { name: "Integraciones" }));
    expect(router.state.location.pathname + router.state.location.search).toBe(listPath + "?status=active&search=ventas");
  });

  it("dice qué credencial vence pronto y distingue la dada de baja con el mismo nombre", async () => {
    const soon = { ...integration, expiresAtUtc: utcAfterDays(5) };
    server.use(http.get(base, () => HttpResponse.json(page([soon, { ...integration, id: "old", last4: "77d1", status: "revoked" }]))));
    view(listPath);
    expect(await screen.findByText("Vence pronto")).toBeVisible();
    expect(screen.getByRole("button", { name: "Acciones de BI de ventas · …_vez" })).toBeVisible();
    expect(screen.getByRole("button", { name: "BI de ventas · …77d1" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Acciones de BI de ventas · …77d1" })).not.toBeInTheDocument();
  });

  it("revisa roles por empresa antes de crear, entrega el secreto una vez y lo borra al terminar", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    createHandlers(async ({ request }) => {
      sent.push(await request.json());
      expect(request.headers.get("Idempotency-Key")).toBeTruthy();
      return HttpResponse.json({ ...integration, secret }, { status: 201 });
    });
    const { router, queryClient } = view(newPath);
    await fillCredential(user);
    // El doble clic no saltea la revisión.
    expect(await axe(document.body)).toHaveNoViolations();
    await user.dblClick(screen.getByRole("button", { name: "Revisar" }));
    expect(await screen.findByText("Roles en Delta Norte")).toBeVisible();
    expect(screen.getByRole("group", { name: "Revisión" })).toHaveFocus();
    expect(await axe(document.body)).toHaveNoViolations();
    expect(currentStep()).toHaveTextContent("Revisión");
    expect(sent).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue(integration.name);
    expect(screen.getByRole("button", { name: /^Roles en la empresa/ })).toHaveTextContent("Vende");
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    expect(await screen.findByText(secret, { exact: true })).toBeVisible();
    expect(currentStep()).toHaveTextContent("Entrega");
    expect(screen.getByRole("button", { name: "Copiar" })).toHaveFocus();
    expect(await axe(document.body)).toHaveNoViolations();
    // El segundo clic de un doble clic en «Crear integración» cae en «Listo», que ocupa su lugar.
    fireEvent.click(screen.getByRole("button", { name: "Listo" }), { detail: 2 });
    expect(screen.getByText(secret, { exact: true })).toBeVisible();
    const copy = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Copiar dirección" }));
    expect(copy).toHaveBeenLastCalledWith(expect.stringMatching(/\/mcp$/));
    await user.click(screen.getByRole("button", { name: "Copiar encabezado" }));
    expect(copy).toHaveBeenLastCalledWith("Authorization: Bearer " + secret);
    expect(sent).toEqual([{ name: integration.name, roles: [{ roleId: "company-reader", companyId: "north" }], expiresInDays: 90 }]);
    expectSecretNotStored(queryClient, router);
    await user.click(screen.getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(listPath));
    expect(document.body).not.toHaveTextContent(secret);
    expectSecretNotStored(queryClient, router);
  });

  it("borra el secreto al salir de la entrega por otro lado y no lo recupera al volver", async () => {
    const user = userEvent.setup();
    createHandlers(() => HttpResponse.json({ ...integration, secret }, { status: 201 }));
    const { router } = view(newPath);
    await fillCredential(user);
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    expect(await screen.findByText(secret, { exact: true })).toBeVisible();
    await act(() => router.navigate(listPath));
    await waitFor(() => expect(document.body).not.toHaveTextContent(secret));
    await act(() => router.navigate(-1));
    expect(await screen.findByRole("textbox", { name: "Nombre" })).toHaveValue("");
    expect(document.body).not.toHaveTextContent(secret);
  });

  it("si la persona quiso salir mientras se creaba, muestra el secreto y no «¿Salir sin guardar?»", async () => {
    const user = userEvent.setup();
    createHandlers(async () => { await delay(300); return HttpResponse.json({ ...integration, secret }, { status: 201 }); });
    const { router } = view(newPath);
    await fillCredential(user);
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    act(() => { void router.navigate("/org"); });
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    expect(await screen.findByText(secret, { exact: true })).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(listPath));
  });

  it("conserva en la revisión el nombre de un rol cuyas opciones ya salieron de la caché", async () => {
    const user = userEvent.setup();
    createHandlers(() => HttpResponse.json({}, { status: 500 }));
    const { queryClient } = view(newPath);
    await fillCredential(user);
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey.includes("roles") || queryKey.includes("companies") });
    server.use(http.get(base + "/roles", () => HttpResponse.json(page([{ id: "support", name: "Soporte" }]))));
    await user.click(screen.getByRole("button", { name: /^Roles en la empresa/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    expect(await screen.findByText("Vende, Soporte")).toBeVisible();
    expect(screen.getByText("Roles en Delta Norte")).toBeVisible();
  });

  it("vuelve al nombre si el servidor lo rechaza y conserva lo demás", async () => {
    const user = userEvent.setup();
    createHandlers(() => HttpResponse.json({ status: 409, code: "Integrations.Credential.NameTaken" }, { status: 409 }));
    view(newPath);
    await fillCredential(user);
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    expect(await screen.findByText("Ya hay una integración activa con ese nombre.")).toBeVisible();
    expect(currentStep()).toHaveTextContent("Datos y roles");
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveFocus();
    expect(screen.getByRole("button", { name: /^Roles en la empresa/ })).toHaveTextContent("Vende");
  });

  it("si el secreto ya se entregó en un intento anterior, ofrece ir a la lista en vez de repetir", async () => {
    const user = userEvent.setup();
    createHandlers(() => HttpResponse.json({ status: 409, code: "Integrations.Credential.SecretAlreadyIssued", detail: "El secreto ya se mostró." }, { status: 409 }));
    const { router } = view(newPath);
    await fillCredential(user);
    await user.click(screen.getByRole("button", { name: "Revisar" }));
    await user.click(await screen.findByRole("button", { name: "Crear integración" }));
    expect(await screen.findByText("El secreto ya se mostró.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Ver integraciones" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(listPath));
  });

  it("no pide la credencial si el módulo está apagado", async () => {
    let requests = 0;
    server.use(http.get(base + "/bi", () => { requests++; return HttpResponse.json(integration); }));
    view("/org/configuracion/integraciones/bi", false);
    expect(await screen.findByRole("heading", { name: /No encontramos|No existe|Página no encontrada/i })).toBeVisible();
    expect(requests).toBe(0);
  });

  it("presenta el comentario en texto y conserva la versión original ante un conflicto de edición", async () => {
    const user = userEvent.setup();
    const comment = "Probé <img src=x onerror=alert(1)> y no devolvió filas";
    const sent: unknown[] = [];
    server.use(http.get(base + "/bi", () => HttpResponse.json(integration)),
      http.get(base + "/bi/feedback", () => HttpResponse.json(page([{ id: "comment", kind: "unexpected", tool: "org_users_v1", detail: comment, traceId: null, createdAtUtc: "2026-12-09T15:00:00Z" }]))),
      http.put(base + "/bi", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 });
      }));
    view("/org/configuracion/integraciones/bi");
    await user.click(await screen.findByRole("button", { name: /Resultado inesperado/ }));
    expect(await screen.findByText(comment)).toBeVisible();
    expect(document.body.querySelector("img[src='x']")).toBeNull();
    await user.click(screen.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(await axe(document.body)).toHaveNoViolations();
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Otro nombre");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByRole("button", { name: "Revisar valores actuales" })).toBeVisible();
    expect(name).toHaveValue("Otro nombre");
    expect(sent).toEqual([{ name: "Otro nombre", roles: [{ roleId: "company-reader", companyId: "north" }], version: 9 }]);
  });

  it.each([["la ficha", listPath + "/bi"], ["la lista", listPath]])("rotar y dar de baja enseguida desde %s parte de la versión nueva, sin esperar la relectura", async (_, path) => {
    const user = userEvent.setup();
    let rotated = false;
    const revoked: unknown[] = [];
    const read = (body: () => object) => () => rotated ? new Promise<never>(() => undefined) : HttpResponse.json(body());
    server.use(http.get(base, read(() => page([integration]))), http.get(base + "/bi", read(() => integration)),
      http.get(base + "/bi/feedback", () => HttpResponse.json(page([]))),
      http.post(base + "/bi/rotate", () => { rotated = true; return HttpResponse.json({ ...integration, version: 10, secret }); }),
      http.post(base + "/bi/revoke", async ({ request }) => { revoked.push(await request.json()); return new HttpResponse(null, { status: 204 }); }));
    const { queryClient, router } = view(path);
    const act = async (name: string, confirm = name) => {
      (await screen.findByRole("button", { name: "Acciones de BI de ventas" })).focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("menuitem", { name }));
      await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: confirm }));
    };
    await act("Rotar el secreto", "Rotar secreto");
    expect(await screen.findByRole("button", { name: "Probar la conexión" })).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Listo" }));
    expectSecretNotStored(queryClient, router);
    await act("Dar de baja");
    await waitFor(() => expect(revoked).toEqual([{ version: 10 }]));
  }, 15_000);

  it("rotar con la ficha a medio editar conserva lo escrito y se guarda sin un conflicto falso", async () => {
    const user = userEvent.setup();
    let version = 9;
    const sent: unknown[] = [];
    server.use(http.get(base + "/bi", () => HttpResponse.json({ ...integration, version })), http.get(base + "/bi/feedback", () => HttpResponse.json(page([]))),
      http.post(base + "/bi/rotate", () => { version = 10; return HttpResponse.json({ ...integration, version, secret }); }),
      http.put(base + "/bi", async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ ...integration, name: "BI nuevo", version: 11 }); }));
    view(listPath + "/bi");
    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "BI nuevo");
    screen.getByRole("button", { name: "Acciones de BI de ventas" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Rotar el secreto" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Rotar secreto" }));
    await user.click(await screen.findByRole("button", { name: "Listo" }));
    expect(name).toHaveValue("BI nuevo");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sent).toEqual([expect.objectContaining({ name: "BI nuevo", version: 10 })]));
  }, 15_000);
});
