import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { catalogsQueryRoot } from "../api/catalogs";
import type { FormCatalogRow } from "../api/types";
import { formsMember, formsOwner, formsReader, mountForms, withoutFields } from "../test/support";

const listPath = "/org/formularios/catalogos";
/** Una opción de la pieza con su descripción debajo: su texto empieza por el nombre. */
const startsWith = (label: string) => expect.stringMatching(new RegExp(`^${label}`));
const ownerWithForms = formsMember(["formcatalogs.read", "formcatalogs.manage", "forms.read"]);
const row = (id: string, name: string, extra: Partial<FormCatalogRow> = {}): FormCatalogRow =>
  ({ id, name, source: "Manual", valueType: "Text", optionsCount: 4, isActive: true, usable: true, usedByCount: null, ...extra });
// Tablero FRM-Catalogos-14: los catálogos con `usedByCount` cuando quien mira tiene `forms.read`, o `null` sin ese permiso.
const catalogs: FormCatalogRow[] = [
  row("c-clientes", "Clientes", { source: "Contacts", optionsCount: null, usedByCount: 1 }),
  row("c-depositos", "Depósitos", { isActive: false, usedByCount: 0 }),
  row("c-motivos", "Motivos de visita", { usedByCount: 1 }),
  row("c-productos", "Productos", { optionsCount: 10, usedByCount: 2 }),
  row("c-proveedores", "Proveedores", { optionsCount: 1097, usedByCount: 1 }),
  row("c-recargo", "Recargo por zona", { valueType: "DecimalNumber", optionsCount: 6, usedByCount: 0 }),
  row("c-responsables", "Responsables de obra", { source: "Members", optionsCount: null, usable: false, unusableReason: "RoleMissing", usedByCount: 0 }),
  row("c-supervisores", "Supervisores", { source: "Members", optionsCount: 7, usedByCount: 1 }),
];
const catalogsWithoutFormsRead: FormCatalogRow[] = catalogs.map((item) => ({ ...item, usedByCount: null }));
const paged = (items: FormCatalogRow[], totalCount = items.length) =>
  ({ items, page: 1, pageSize: 10, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / 10)), hasPrevious: false, hasNext: totalCount > 10 });

const counts = vi.fn((_url: URL) => HttpResponse.json({ all: 7, active: 6 }));
let requests: URL[] = [];
function serve(items: (url: URL) => FormCatalogRow[] | Response = () => catalogs) {
  requests = [];
  server.use(
    http.get("/api/organization/forms/catalogs", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      const result = items(url);
      return result instanceof Response ? result : HttpResponse.json(paged(result));
    }),
    http.get("/api/organization/forms/catalogs/filter-counts", ({ request }) => counts(new URL(request.url))),
  );
}

beforeAll(async () => { await import("./CatalogsPage"); await import("./CatalogEditorPage"); });
beforeEach(() => {
  counts.mockClear();
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

const catalogsUrl = "/api/organization/forms/catalogs";
const sede = row("c-sedes", "Sedes");
const deletionUrl = catalogsUrl + "/c-sedes/deletion";
const allowed = { canDelete: true, version: 8, ownOptionCount: 4 };

function serveDeletion(items = [sede]) {
  serve(() => items);
  server.use(
    http.get(catalogsUrl + "/c-sedes", () => HttpResponse.json({ ...items[0], version: 8, canManage: true })),
    http.get(deletionUrl, () => HttpResponse.json(allowed)),
  );
}

async function rowCells(name: string) {
  const row = (await screen.findByRole("button", { name })).closest("tr")!;
  return within(row).getAllByRole("cell").map((cell) => cell.textContent);
}

async function openActions(user: ReturnType<typeof mountForms>["user"], name = "Sedes") {
  (await screen.findByRole("button", { name: "Acciones de " + name })).focus();
  await user.keyboard("{Enter}");
  return screen.findByRole("menuitem", { name: "Borrar catálogo" });
}

async function confirmDeletion(user: ReturnType<typeof mountForms>["user"]) {
  await user.click(await openActions(user));
  await screen.findByText(/4 opciones propias/);
  await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
}

describe("Borrado seguro de catálogos", () => {
  it.each([false, true])("distingue homónimos en fila, menú y confirmación (teléfono %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      serveDeletion([{ ...sede, description: "Zona norte" }, row("otra", "Sedes", { description: "Zona sur" })]);
      const { user } = mountForms(formsOwner, listPath);
      const label = "Sedes · Zona norte";
      expect(await screen.findByRole("button", { name: label })).toBeVisible();
      expect(screen.getByRole("button", { name: "Sedes · Zona sur" })).toBeVisible();
      const item = await openActions(user, label);
      // El menú repite el nombre completo arriba de sus opciones.
      expect((await screen.findAllByText(label, { ignore: "button *" })).length).toBeGreaterThan(0);
      await user.click(item);
      await screen.findByText(/4 opciones propias/);
      expect(screen.getByRole("dialog", { name: /Sedes · Zona norte/ })).toBeVisible();
    } finally { restore?.(); }
  });

  it("si cambió la descripción que distinguía el catálogo, no permite confirmar", async () => {
    serveDeletion([{ ...sede, description: "Norte" }, row("otra", "Sedes", { description: "Sur" })]);
    server.use(http.get(catalogsUrl + "/c-sedes", () => HttpResponse.json({ ...sede, description: "Sur", version: 8, canManage: true })));
    const { user } = mountForms(formsOwner, listPath);
    await user.click(await openActions(user, "Sedes · Norte"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAccessibleDescription(/El catálogo cambió/));
  });

  it("una invalidación mientras se confirma no reemplaza la revisión vista", async () => {
    serveDeletion();
    const removed = vi.fn();
    const { user, client } = mountForms(formsOwner, listPath);
    await user.click(await openActions(user));
    await screen.findByText(/4 opciones propias/);
    server.use(
      http.get(catalogsUrl + "/c-sedes", () => HttpResponse.json({ ...sede, version: 9, canManage: true })),
      http.get(deletionUrl, () => HttpResponse.json({ ...allowed, version: 9 })),
      http.delete(deletionUrl, ({ request }) => {
        removed(new URL(request.url).searchParams.get("version"));
        return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 });
      }),
    );
    await client.invalidateQueries({ queryKey: catalogsQueryRoot });
    await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAccessibleDescription(/El catálogo cambió/));
    expect(removed).toHaveBeenCalledExactlyOnceWith("8");
  });

  it("si tampoco la descripción distingue los homónimos, remite al editor", async () => {
    serveDeletion([sede, row("otra", "Sedes")]);
    const { user } = mountForms(formsOwner, listPath);
    (await screen.findAllByRole("button", { name: "Acciones de Sedes" }))[0]!.focus();
    await user.keyboard("{Enter}");
    const remove = await screen.findByRole("menuitem", { name: "Borrar catálogo" });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(remove).toHaveAccessibleDescription(/abrí el catálogo/i);
    expect(screen.getByRole("menuitem", { name: "Editar catálogo" })).not.toHaveAttribute("aria-disabled");
  });

  it.each(["GET", "DELETE"])("relee permisos y pantalla ante el 403 de %s, sin repetir la operación", async (method) => {
    serveDeletion();
    const check = vi.fn();
    const remove = vi.fn();
    const denied = () => HttpResponse.json({ code: "Authorization.Forbidden" }, { status: 403 });
    server.use(
      http.get(deletionUrl, () => { check(); return method === "GET" ? denied() : HttpResponse.json(allowed); }),
      http.delete(deletionUrl, () => { remove(); return denied(); }),
    );
    const { user } = mountForms(formsOwner, listPath);
    const item = await openActions(user);
    server.use(meHandlerFor(formsReader));
    await user.click(item);
    if (method === "DELETE") {
      await screen.findByText(/4 opciones propias/);
      await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
    }
    await waitFor(() => expect(requests).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Acciones de Sedes" })).not.toBeInTheDocument();
    expect(check).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(method === "GET" ? 0 : 1);
  });

  it("invalida al llegar el 204 tardío sin anunciar el nombre tras perder el permiso", async () => {
    serveDeletion();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    server.use(http.delete(deletionUrl, async () => { await pending; return new HttpResponse(null, { status: 204 }); }));
    const { user, client } = mountForms(formsOwner, listPath);
    await confirmDeletion(user);
    await screen.findByRole("button", { name: /Borrando/ });
    server.use(meHandlerFor(formsReader));
    await client.invalidateQueries({ queryKey: currentUserQueryKey });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    finish();
    await waitFor(() => expect(requests).toHaveLength(2));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(screen.queryByText(/Se borró el catálogo «Sedes»/)).not.toBeInTheDocument();
  });

  it.each(["vecina", "otra elección", "sin coincidencias", "teléfono"])("recupera el foco tras la recarga lenta (%s)", async (scenario) => {
    const restore = scenario === "teléfono" ? asPhone() : undefined;
    const next = row("otra", "Salas");
    const remaining = scenario === "sin coincidencias" ? [] : [next];
    serveDeletion([sede, ...remaining]);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    server.use(http.delete(deletionUrl, () => {
      server.use(http.get(catalogsUrl, async () => { await pending; return HttpResponse.json(paged(remaining)); }));
      return new HttpResponse(null, { status: 204 });
    }));
    try {
      const { user } = mountForms(formsOwner, remaining.length ? listPath : listPath + "?search=Sedes");
      await confirmDeletion(user);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      const move = scenario === "otra elección";
      const search = () => screen.getByRole("searchbox", { name: "Buscar por nombre" });
      if (move) await user.click(search());
      finish();
      await waitFor(() => expect(screen.queryByRole("button", { name: "Sedes" })).not.toBeInTheDocument());
      await waitFor(() => expect(move || !remaining.length ? search() : screen.getByRole("button", { name: "Salas" })).toHaveFocus());
    } finally { restore?.(); }
  });

  it("anuncia el resultado demorado y explica el bloqueo en el botón", async () => {
    serveDeletion();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    server.use(http.get(deletionUrl, async () => {
      await pending;
      return HttpResponse.json({ ...allowed, canDelete: false, reason: "Used" });
    }));
    const { user } = mountForms(formsOwner, listPath);
    await user.click(await openActions(user));
    const dialog = within(await screen.findByRole("dialog"));
    const status = dialog.getByRole("status");
    expect(status).toHaveTextContent(/Comprobando/);
    finish();
    await waitFor(() => expect(status).toHaveTextContent(/ya se usó/));
    const button = dialog.getByRole("button", { name: "Borrar catálogo" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(/ya se usó/);
  });
});

describe("Catálogos", () => {
  it.each([false, true])("confirma la revisión vigente y las opciones propias antes de borrar (teléfono %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      serve(() => [row("c-sedes", "Sedes")]);
      const path = "/api/organization/forms/catalogs/c-sedes";
      const deleted = vi.fn();
      server.use(
        http.get(path, () => HttpResponse.json({ ...row("c-sedes", "Sedes"), version: 8, canManage: true })),
        http.get(path + "/deletion", () => HttpResponse.json({ canDelete: true, version: 8, ownOptionCount: 5, reason: null })),
        http.delete(path + "/deletion", ({ request }) => {
          deleted(new URL(request.url).searchParams.get("version"));
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user } = mountForms(formsOwner, listPath);
      const open = async () => {
        const trigger = await screen.findByRole("button", { name: "Acciones de Sedes" });
        trigger.focus();
        await user.keyboard("{Enter}");
        await user.click(await screen.findByRole("menuitem", { name: "Borrar catálogo" }));
        await screen.findByText(/5 opciones propias/);
      };
      await open();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(deleted).not.toHaveBeenCalled();
      await open();
      await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
      await waitFor(() => expect(deleted).toHaveBeenCalledExactlyOnceWith("8"));
    } finally { restore?.(); }
  });

  it("no permite borrar una propuesta ni confirmar después de un cambio de nombre", async () => {
    serve(() => [row("c-sedes", "Sedes"), row("c-prop", "Propuesta", { isProposal: true })]);
    const path = "/api/organization/forms/catalogs/c-sedes";
    server.use(
      http.get(path, () => HttpResponse.json({ ...row("c-sedes", "Nuevo nombre"), version: 8, canManage: true })),
      http.get(path + "/deletion", () => HttpResponse.json({ canDelete: true, version: 8, ownOptionCount: 0 })),
    );
    const { user } = mountForms(formsOwner, listPath);
    await screen.findByText("Propuesta");
    screen.getByRole("button", { name: "Acciones de Propuesta" }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Ver detalle", "Revisar propuesta"]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    screen.getByRole("button", { name: "Acciones de Sedes" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Borrar catálogo" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAccessibleDescription(/El catálogo cambió/));
    expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAttribute("aria-disabled", "true");
  });

  it("oculta el borrado para lectura", async () => {
    serve(() => [row("c-sedes", "Sedes"), row("c-prop", "Propuesta", { isProposal: true })]);
    mountForms(formsReader, listPath);
    await screen.findByText("Sedes");
    expect(screen.queryByRole("button", { name: /^Acciones de/ })).not.toBeInTheDocument();
  });
  it("abre el chat del Asistente desde Armar con la IA en el teléfono", async () => {
    const restore = asPhone();
    try {
      serve();
      const author = formsMember(["forms.read", "formcatalogs.read", "formcatalogs.manage"]);
      mountForms({
        ...author,
        features: [...author.features, "assistant"],
        effectivePermissions: { ...author.effectivePermissions, organization: [...author.effectivePermissions.organization, "assistant.use"] },
      }, listPath);

      const actions = await screen.findAllByRole("link", { name: "Armar con la IA" });
      for (const action of actions) expect(action).toHaveAttribute("href", "/org/asistente");
    } finally { restore(); }
  });

  it("muestra el resumen de filter-counts y lleva «Origen» y «Estado», en la pieza y sin cantidades, a la URL y a la consulta", async () => {
    serve();
    const { container, router, user } = mountForms(ownerWithForms, listPath);

    expect(await screen.findByRole("heading", { level: 1, name: "Catálogos" })).toBeVisible();
    // 262: el resumen sale de filter-counts, que se pide una vez, sin la búsqueda ni los filtros.
    expect(await screen.findByText("7 catálogos")).toBeVisible();
    expect(screen.getByText("6 activos")).toBeVisible();
    // El activo dice su origen; las excepciones van escritas en su lugar (LC4-V4A-Catalogos).
    expect(await rowCells("Proveedores")).toEqual(["Proveedores\u00a0Activo", "A mano", ""]);
    expect(await rowCells("Clientes")).toEqual(["Clientes\u00a0Activo", "Contactos", ""]);
    expect(await rowCells("Depósitos")).toEqual(["Depósitos", "De baja", ""]);
    expect(await rowCells("Responsables de obra")).toEqual(["Responsables de obra", "No se puede usar", ""]);
    expect(screen.getByRole("img", { name: "Un rol de los filtros ya no existe." })).toBeVisible();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Catálogo↑", "Origen o estado", "Acciones"]);
    expect(screen.getByRole("link", { name: "Nuevo catálogo" })).toHaveAttribute("href", `${listPath}/nuevo`);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Origen: todos" }));
    const sources = await screen.findByRole("listbox");
    expect(within(sources).getAllByRole("option").map((option) => option.textContent)).toEqual(["Todos los orígenes", "Escritas a mano", "De los miembros", "De los contactos de WhatsApp"]);
    await user.click(within(sources).getByRole("option", { name: "De los miembros" }));
    await waitFor(() => expect(router.state.location.search).toContain("source=Members"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("source")).toBe("Members"));

    await user.click(screen.getByRole("button", { name: "Estado: todos" }));
    const statuses = await screen.findByRole("listbox");
    expect(within(statuses).getAllByRole("option").map((option) => option.textContent)).toEqual(["Todos los estados", "Activos", "Dados de baja"]);
    await user.click(within(statuses).getByRole("option", { name: "Dados de baja" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Inactive"));
    expect(requests.at(-1)?.searchParams.get("source")).toBe("Members");
    expect(router.state.location.search).toContain("status=Inactive");
    expect(counts).toHaveBeenCalledTimes(1);
    expect([...counts.mock.calls[0]![0].searchParams.keys()]).toEqual([]);
  });

  // 264: el orden de siempre es el nombre. Lo que salió de las columnas se sigue ordenando desde «Ordenar por».
  it.each([true, false])("ordena por todo lo que admite el servidor y vuelve a la página 1 (ve formularios: %s)", async (canReadForms) => {
    serve(() => canReadForms ? catalogs : catalogsWithoutFormsRead);
    const { router, user } = mountForms(canReadForms ? ownerWithForms : formsOwner, `${listPath}?page=2`);
    await screen.findByRole("button", { name: "Proveedores" });
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("name");
    expect(requests.at(-1)?.searchParams.get("page")).toBe("2");
    await user.click(screen.getByRole("button", { name: "Ordenar por: Catálogo, de la A a la Z" }));
    const piece = await screen.findByRole("dialog", { name: "Ordenar por" });
    await user.click(within(piece).getByRole("button", { name: /^Columna/ }));
    const columns = await screen.findByRole("listbox", { name: "Columna" });
    expect(within(columns).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Catálogo", "De dónde salen", "Tipo de valor", "Opciones", ...(canReadForms ? ["Lo usan"] : []), "Estado",
    ]);
    await user.click(within(columns).getByRole("option", { name: canReadForms ? "Lo usan" : "Opciones" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe(canReadForms ? "-usedByCount" : "-optionsCount"));
    expect(requests.at(-1)?.searchParams.get("page")).toBe("1");
    expect(router.state.location.search).not.toContain("page=2");
  });

  it("vacío, sin coincidencias y con error dicen cada uno lo suyo", async () => {
    counts.mockImplementationOnce(() => HttpResponse.json({ all: 0, active: 0 }));
    serve(() => []);
    const view = mountForms(formsOwner, listPath);
    expect(await screen.findByText("Todavía no hay catálogos.")).toBeVisible();
    expect(await screen.findByText("Sin catálogos")).toBeVisible();
    // KAN-141: sin catálogos no se ven buscador, filtros ni pie «0 de 0».
    expect(screen.queryByRole("searchbox", { name: "Buscar por nombre" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Paginado" })).not.toBeInTheDocument();
    expect(screen.queryByText("0 de 0")).not.toBeInTheDocument();
    view.unmount();

    serve((url) => url.searchParams.get("search") ? [] : catalogs);
    const filtered = mountForms(formsOwner, `${listPath}?search=herramientas`);
    expect(await screen.findByText("Ningún catálogo coincide con los filtros.")).toBeVisible();
    // Sin coincidencias conserva la barra de filtros para limpiar, pero sin pie «0 de 0».
    expect(screen.getByRole("searchbox", { name: "Buscar por nombre" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Paginado" })).not.toBeInTheDocument();
    expect(screen.queryByText("0 de 0")).not.toBeInTheDocument();
    await filtered.user.click(screen.getAllByRole("button", { name: "Limpiar filtros" }).at(-1)!);
    expect(await screen.findByRole("button", { name: "Proveedores" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Paginado" })).toBeVisible();
    filtered.unmount();

    // Si el resumen quedó en 0 (una relectura que falló) pero la lista trae catálogos, la barra sigue: manda la lista.
    counts.mockImplementationOnce(() => HttpResponse.json({ all: 0, active: 0 }));
    serve();
    const stale = mountForms(formsOwner, listPath);
    expect(await screen.findByRole("button", { name: "Proveedores" })).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Buscar por nombre" })).toBeVisible();
    stale.unmount();

    serve(() => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 }));
    const failed = mountForms(formsOwner, listPath);
    expect(await screen.findByText("No pudimos cargar los catálogos.")).toBeVisible();
    expect(screen.getByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeVisible();
    // Tablero FRM-Catalogos «Error» y «Cargando»: la banda va sin resumen, aunque filter-counts haya respondido.
    await expect(screen.findByText("7 catálogos", {}, { timeout: 300 })).rejects.toThrow();
    failed.unmount();

    serve();
    server.use(http.get("/api/organization/forms/catalogs", () => new Promise<never>(() => {})));
    const loading = mountForms(formsOwner, listPath);
    await waitFor(() => expect(counts).toHaveBeenCalled());
    await expect(screen.findByText("7 catálogos", {}, { timeout: 300 })).rejects.toThrow();
    loading.unmount();

    // Un límite de uso: «Reintentar» espera la cuenta del Retry-After (errores, P2).
    serve(() => HttpResponse.json({ status: 429, code: "Security.RateLimit.Exceeded", title: "Too Many Requests", detail: "Hiciste muchos pedidos." }, { status: 429, headers: { "Retry-After": "41" } }));
    mountForms(formsOwner, listPath);
    expect(await screen.findByRole("button", { name: /^Reintentá en 0:4\d$/ })).toBeDisabled();
  });

  it("con solo «Ver catálogos» no ofrece «Nuevo catálogo»", async () => {
    serve();
    mountForms(formsReader, listPath);
    expect(await screen.findByRole("button", { name: "Proveedores" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Nuevo catálogo" })).not.toBeInTheDocument();
  });

  it("en el teléfono la fila lleva el nombre y su origen o su excepción, y «Nuevo catálogo» va en la banda, sin «+»", async () => {
    const restore = asPhone();
    try {
      serve();
      const { container } = mountForms(ownerWithForms, listPath);
      const row = (await screen.findByRole("button", { name: "Responsables de obra" })).closest("li")!;
      expect(within(row).getByText("No se puede usar")).toBeVisible();
      expect(within(screen.getByRole("button", { name: "Productos" }).closest("li")!).getByText("A mano")).toBeVisible();
      expect(screen.getByRole("searchbox", { name: "Buscar por nombre" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Filtros de catálogos" })).toBeVisible();
      const create = screen.getByRole("link", { name: "Nuevo catálogo" });
      expect(create).toHaveAttribute("href", `${listPath}/nuevo`);
      expect(create.closest("[data-slot=page-cover]")).not.toBeNull();
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it.each([["la lista", "", "Reintentar"], ["solo la cuenta", "/filter-counts", "Proveedores"]])("en el teléfono, con solo lectura, si falla %s no queda una banda vacía", async (_what, path, shown) => {
    const restore = asPhone();
    try {
      serve();
      server.use(http.get(catalogsUrl + path, () => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 })));
      const { container } = mountForms(formsReader, listPath);
      expect(await screen.findByRole("button", { name: shown })).toBeVisible();
      await waitFor(() => expect(container.querySelector("[data-slot=page-cover]")).toBeNull());
    } finally { restore(); }
  });

  it("al limpiar unos filtros sin coincidencias, la barra sigue mientras carga la lista entera (KAN-141)", async () => {
    serve();
    let release = () => {};
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get("/api/organization/forms/catalogs", async ({ request }) => {
      const search = new URL(request.url).searchParams.get("search");
      if (!search) await pending;
      return HttpResponse.json(paged(search ? [] : catalogs));
    }));
    const { user } = mountForms(formsOwner, `${listPath}?search=herramientas`);
    expect(await screen.findByText("Ningún catálogo coincide con los filtros.")).toBeVisible();
    await user.click(screen.getAllByRole("button", { name: "Limpiar filtros" }).at(-1)!);
    // Lo de antes queda a la vista mientras carga: no es «no hay catálogos», y la barra no se va.
    expect(screen.getByRole("searchbox", { name: "Buscar por nombre" })).toBeInTheDocument();
    release();
    expect(await screen.findByRole("button", { name: "Proveedores" })).toBeVisible();
  });

  it("en el teléfono sin catálogos quedan el buscador y «Filtros», sin «Ordenar por» (KAN-141)", async () => {
    const restore = asPhone();
    try {
      counts.mockImplementationOnce(() => HttpResponse.json({ all: 0, active: 0 }));
      serve(() => []);
      const { user } = mountForms(formsOwner, listPath);
      expect(await screen.findByText("Todavía no hay catálogos.")).toBeVisible();
      expect(screen.getByRole("searchbox", { name: "Buscar por nombre" })).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Filtros de catálogos" }));
      const sheet = within(await screen.findByRole("dialog"));
      expect(sheet.getByText("Origen")).toBeVisible();
      expect(sheet.queryByText("Columna")).not.toBeInTheDocument();
    } finally { restore(); }
  });
});

const detailOf = (item: FormCatalogRow, extra = {}) => ({ ...item, version: 8, canManage: true, modifiedAtUtc: "2026-10-02T12:15:00Z",
  itemCounts: { total: item.optionsCount ?? 0, active: item.optionsCount ?? 0 }, ...withoutFields(), ...extra });

describe("Ficha breve", () => {
  it("abre desde el nombre con lo que salió de las columnas y enlaza los usos y el editor", async () => {
    serve();
    server.use(http.get(catalogsUrl + "/c-productos", () => HttpResponse.json(detailOf(catalogs[3], { description: "Lo que vendemos" }))));
    const { container, user } = mountForms(ownerWithForms, listPath);
    const name = await screen.findByRole("button", { name: "Productos" });
    await user.click(name);
    const card = within(await screen.findByRole("dialog", { name: "Catálogo" }));
    expect(await card.findByText("Lo que vendemos")).toBeVisible();
    expect(card.getByText("Escritas a mano")).toBeVisible();
    expect(card.getByText("Texto")).toBeVisible();
    expect(card.getByText("10")).toBeVisible();
    expect(card.getByRole("link", { name: "2 formularios" })).toHaveAttribute("href", `${listPath}/c-productos?tab=usedBy`);
    expect(card.getByRole("link", { name: "Editar catálogo" })).toHaveAttribute("href", `${listPath}/c-productos`);
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();
    await user.click(card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    await waitFor(() => expect(name).toHaveFocus());
  });

  it("sin «Ver formularios» no ofrece los usos, ni en la ficha ni en el ⋮", async () => {
    serve(() => catalogsWithoutFormsRead);
    server.use(http.get(catalogsUrl + "/c-productos", () => HttpResponse.json(detailOf(catalogsWithoutFormsRead[3]))));
    const { user } = mountForms(formsOwner, listPath);
    await user.click(await screen.findByRole("button", { name: "Productos" }));
    const card = within(await screen.findByRole("dialog", { name: "Catálogo" }));
    await card.findByText("Escritas a mano");
    expect(card.queryByText("Lo usan")).not.toBeInTheDocument();
    await user.click(card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    await openActions(user, "Productos");
    expect(screen.queryByRole("menuitem", { name: "Ver usos" })).not.toBeInTheDocument();
  });

  it("con solo lectura la ficha lleva a ver el catálogo", async () => {
    serve();
    server.use(http.get(catalogsUrl + "/c-productos", () => HttpResponse.json(detailOf(catalogs[3], { canManage: false }))));
    const { user } = mountForms(formsReader, listPath);
    await user.click(await screen.findByRole("button", { name: "Productos" }));
    expect(await screen.findByRole("link", { name: "Ver catálogo" })).toHaveAttribute("href", `${listPath}/c-productos`);
  });
});

describe("Dar de baja y reactivar desde la lista", () => {
  const url = catalogsUrl + "/c-sedes";
  const writes = vi.fn();
  function serveToggle(item = sede, saved = detailOf(item, { description: "Las sedes", usedByCount: 2 })) {
    writes.mockClear();
    let current = item;
    serve(() => [current, row("otra", "Salas")]);
    server.use(
      http.get(url, () => HttpResponse.json(saved)),
      http.put(url, async ({ request }) => {
        const body = await request.json() as { isActive: boolean };
        writes(body);
        current = { ...current, isActive: body.isActive };
        return HttpResponse.json({ version: 9, itemIdentityMap: [], fieldIdentityMap: [] });
      }),
    );
  }
  const options = async (user: ReturnType<typeof mountForms>["user"]) => {
    await openActions(user);
    return screen.getAllByRole("menuitem").map((item) => item.getAttribute("aria-label"));
  };

  it("lee la versión, conserva lo guardado, frena el doble clic y devuelve el foco al ⋮", async () => {
    serveToggle();
    const { user } = mountForms(ownerWithForms, listPath);
    expect(await options(user)).toEqual(["Ver detalle", "Carpetas…", "Ver usos", "Editar catálogo", "Dar de baja", "Borrar catálogo"]);
    await user.click(screen.getByRole("menuitem", { name: "Dar de baja" }));
    const confirm = within(await screen.findByRole("dialog", { name: "¿Dar de baja «Sedes»?" }));
    expect(await confirm.findByText(/Los formularios publicados que lo usan/)).toBeVisible();
    await user.dblClick(confirm.getByRole("button", { name: "Dar de baja" }));
    expect(await screen.findByText("Dimos de baja el catálogo.")).toBeVisible();
    expect(writes).toHaveBeenCalledExactlyOnceWith({ version: 8, isActive: false, name: "Sedes", description: "Las sedes" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Sedes" }).closest("tr")).toHaveTextContent("De baja"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Acciones de Sedes" })).toHaveFocus());
    expect(await options(user)).toEqual(["Ver detalle", "Carpetas…", "Ver usos", "Ver catálogo", "Reactivar", "Borrar catálogo"]);
  });

  it.each([{ name: "Oficinas" }, { isActive: false }])("si otra persona lo cambió antes de confirmar (%j), no lo da de baja", async (patch) => {
    serveToggle(sede, detailOf(sede, patch));
    const { user } = mountForms(formsOwner, listPath);
    await openActions(user);
    await user.click(screen.getByRole("menuitem", { name: "Dar de baja" }));
    const confirm = () => screen.getByRole("button", { name: "Dar de baja" });
    await waitFor(() => expect(confirm()).toHaveAccessibleDescription(/El catálogo cambió/));
    expect(confirm()).toHaveAttribute("aria-disabled", "true");
    await user.click(confirm());
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(writes).not.toHaveBeenCalled();
  });

  it("si cambia mientras confirma, el 409 se explica en la confirmación", async () => {
    serveToggle();
    server.use(http.put(url, () => { writes(); return HttpResponse.json({ code: "General.ConcurrencyConflict" }, { status: 409 }); }));
    const { user } = mountForms(formsOwner, listPath);
    await openActions(user);
    await user.click(screen.getByRole("menuitem", { name: "Dar de baja" }));
    await screen.findByText(/Los formularios publicados que lo usan/);
    const confirm = () => screen.getByRole("button", { name: "Dar de baja" });
    await user.click(confirm());
    await waitFor(() => expect(confirm()).toHaveAccessibleDescription(/El catálogo cambió/));
    await user.click(confirm());
    expect(writes).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])("reactiva sin confirmar si sigue de baja (%s)", async (stillInactive) => {
    const inactive = { ...sede, isActive: false };
    serveToggle(inactive, detailOf(inactive, { isActive: !stillInactive }));
    const { user } = mountForms(formsOwner, listPath);
    await openActions(user);
    await user.click(screen.getByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText(stillInactive ? "Reactivamos el catálogo." : /El catálogo cambió/)).toBeVisible();
    if (stillInactive) expect(writes).toHaveBeenCalledExactlyOnceWith({ version: 8, isActive: true, name: "Sedes", description: null });
    else expect(writes).not.toHaveBeenCalled();
    await waitFor(() => expect(requests).toHaveLength(2));
  });
});

describe("Nuevo catálogo", () => {
  // 262: «Nuevo catálogo» abre el editor, sin un diálogo que solo sirve para elegir; el origen y el tipo van en la pieza.
  it("abre el editor, donde se eligen el origen y el tipo de valor en la pieza", async () => {
    serve();
    const { container, router, user } = mountForms(formsOwner, listPath);
    await user.click(await screen.findByRole("link", { name: "Nuevo catálogo" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Nuevo catálogo" })).toBeVisible();
    expect(router.state.location.pathname).toBe(`${listPath}/nuevo`);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const source = screen.getByRole("button", { name: pickerName("De dónde salen las opciones") });
    expect(source).toHaveTextContent("Escritas a mano");
    await user.click(screen.getByRole("button", { name: pickerName("Tipo de valor") }));
    const types = await screen.findByRole("listbox");
    expect(within(types).getAllByRole("option").map((option) => option.textContent)).toEqual(["Texto", "Número entero", "Número decimal", "Fecha"]);
    await user.click(within(types).getByRole("option", { name: "Fecha" }));
    expect(screen.getByRole("button", { name: pickerName("Tipo de valor") })).toHaveTextContent("Fecha");

    await user.click(source);
    const origins = await screen.findByRole("listbox");
    expect(within(origins).getAllByRole("option").map((option) => option.textContent)).toEqual(["Escritas a mano", "De los miembros", "De los contactos de WhatsApp"].map(startsWith));
    expect(within(origins).getByText("Se arma sola con los contactos de Clientes, por etiqueta.")).toBeVisible();
    await user.click(within(origins).getByRole("option", { name: /De los miembros/ }));
    // Uno con filtros es siempre de texto: el tipo de valor no se elige.
    expect(screen.getByRole("button", { name: pickerName("De dónde salen las opciones") })).toHaveTextContent("De los miembros");
    expect(screen.queryByRole("button", { name: pickerName("Tipo de valor") })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin WhatsApp no se ofrece el origen de contactos", async () => {
    const { user } = mountForms(formsMember(["formcatalogs.read", "formcatalogs.manage"], ["forms"]), `${listPath}/nuevo`);
    await user.click(await screen.findByRole("button", { name: pickerName("De dónde salen las opciones") }));
    const origins = await screen.findByRole("listbox");
    expect(within(origins).getAllByRole("option").map((option) => option.textContent)).toEqual(["Escritas a mano", "De los miembros"].map(startsWith));
    expect(within(origins).queryByText(/contactos/)).not.toBeInTheDocument();
  });
});

it("explica por qué no se puede usar un catálogo de contactos sin WhatsApp", async () => {
  serve(() => [row("c-clientes", "Clientes", { source: "Contacts", optionsCount: null, usable: false, unusableReason: "ChannelUnavailable" })]);
  mountForms(formsOwner, listPath);
  expect(await screen.findByRole("img", { name: "La organización no tiene WhatsApp." })).toBeVisible();
});
