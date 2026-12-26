import { notifyManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { Link, MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormatProvider } from "@/shared/format/useFormat";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { formFolderMenuQueryKey, formFoldersQueryRoot } from "../../api/folders";
import type { FormFolderMenuFormItem, FormFolderPanelResponse, FormFolderPanelSubfolderItem } from "../../api/types";
import type { FormsPermission } from "../../registration";
import { formsMember, mountForms } from "../../test/support";
import { FormsFolderMoreSection } from "./FormsFolderMoreSection";
import { FormsFolderPanel } from "./FormsFolderPanel";
import { FormsFolderSidebarSection } from "./FormsFolderSidebarSection";

// El menú, el panel de la compu y la hoja del teléfono: qué ve cada permiso, qué abre cada formulario y qué queda a la vista si una lectura
// falla, si se borra la carpeta o si se cambia de organización.
const url = "/api/organization/forms/folders";
const managing: readonly FormsPermission[] = ["forms.read", "forms.manage", "formrecords.read", "formrecords.create", "formcatalogs.read"];
const lucia = formsMember(managing, ["forms"]);
const longName = "Administraciondeproveedores".repeat(3).slice(0, 80);

const form = (id: string, name: string, extra: Partial<FormFolderMenuFormItem> = {}): FormFolderMenuFormItem =>
  ({ id, name, openTarget: "Records", canAddRecord: false, ...extra });
const withForms = (forms: readonly FormFolderMenuFormItem[]) => ({ forms: [...forms], totalFormCount: forms.length, hasMoreForms: false });
const subfolder = (id: string, name: string, extra: Partial<FormFolderPanelSubfolderItem> = {}): FormFolderPanelSubfolderItem =>
  ({ id, name, icon: "🧭", systemKey: null, version: 1, ...withForms([]), ...extra });
const root = (id: string, name: string, extra: Partial<FormFolderPanelResponse> = {}): FormFolderPanelResponse =>
  ({ id, name, icon: "💼", systemKey: null, version: 4, canManage: true, catalogCount: 0, ...withForms([]), subfolders: [], ...extra });
const problem = (status: number, code: string, extra: Record<string, unknown> = {}) => HttpResponse.json({ status, code, ...extra }, { status });
const broken = () => problem(500, "General.Unexpected");
const page = (items: readonly unknown[] = []) => HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

/** Las carpetas de un servidor, que también las borra. Mientras hay una falla, la responden el menú y los paneles. */
function serve(roots: FormFolderPanelResponse[], { canManage = true }: { canManage?: boolean } = {}) {
  const folders = { roots, failure: null as (() => Response) | null };
  server.use(
    http.get(`${url}/menu`, () => folders.failure?.() ?? HttpResponse.json({ canManageFolders: canManage,
      folders: folders.roots.map(({ id, name, icon, systemKey, version }) => ({ id, name, icon, systemKey, version })) })),
    http.get(`${url}/:id/panel`, ({ params }) => {
      const found = folders.roots.find((folder) => folder.id === params.id);
      return folders.failure?.() ?? (found ? HttpResponse.json(found) : problem(404, "Forms.Folder.NotFound"));
    }),
    http.get(`${url}/options`, () => page()),
    http.get(`${url}/:id/forms`, () => page()),
    http.get(`${url}/:id`, ({ params }) => HttpResponse.json({ id: params.id, parentFolderId: null, parentName: null, name: "Ventas", icon: "💼", systemKey: null,
      version: 4, subfolderCount: 0, formCount: 1, catalogCount: 0, directFormCount: 1, directCatalogCount: 0, canMove: true, canDelete: true })),
    http.delete(`${url}/:id`, ({ params }) => {
      folders.roots = folders.roots.filter((folder) => folder.id !== params.id)
        .map((folder) => ({ ...folder, subfolders: folder.subfolders.filter((sub) => sub.id !== params.id) }));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return folders;
}

/** «Nueva carpeta» de punta a punta: el alta deja la carpeta en `folders`. */
async function createFolder(user: UserEvent, folders: ReturnType<typeof serve>, name: string) {
  server.use(http.post(url, () => {
    folders.roots = [root("nueva", name)];
    return HttpResponse.json({ id: "nueva", parentFolderId: null, name, icon: "📁", systemKey: null, version: 1 }, { status: 201 });
  }));
  await user.click(await screen.findByRole("button", { name: "Nueva carpeta" }));
  await user.type(await screen.findByRole("textbox", { name: /Nombre/ }), name);
  await user.click(screen.getByRole("button", { name: "Crear carpeta" }));
}

function mountAlone(ui: ReactNode, path = "/org") {
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, lucia);
  const view = render(
    <QueryClientProvider client={client}>
      <FormatProvider>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </FormatProvider>
    </QueryClientProvider>,
  );
  /** Relee como un aviso en vivo o al volver a la pestaña, y termina con la respuesta ya dibujada. */
  const reread = () => act(async () => {
    await client.invalidateQueries({ queryKey: formFoldersQueryRoot });
    await new Promise<void>((drawn) => notifyManager.schedule(drawn));
  });
  return { ...view, client, reread, user: userEvent.setup() };
}

function mountPanel(panelId: string, { path, beside }: { path?: string; beside?: ReactNode } = {}) {
  const onClose = vi.fn();
  const onLeave = vi.fn();
  return { onClose, onLeave, ...mountAlone(<>{beside}<FormsFolderPanel me={lucia} panelId={panelId} onClose={onClose} onLeave={onLeave} /></>, path) };
}

const mountSection = (collapsed = false) =>
  mountAlone(<FormsFolderSidebarSection me={lucia} collapsed={collapsed} activePanelId={null} onTogglePanel={vi.fn()} />);

/** Lo que dice un botón, sin el emoji, que el lector no lee. */
const textOf = (button: HTMLElement) => button.textContent?.replace("💼", "");

/** Las opciones del menú abierto, cada una con el motivo si está apagada. */
const optionsOf = (menu: HTMLElement) => within(menu).getAllByRole("menuitem").map((item) => [
  item.getAttribute("aria-label") ?? item.textContent,
  item.getAttribute("aria-disabled") === "true" ? document.getElementById(item.getAttribute("aria-describedby") ?? "")?.textContent ?? null : null,
]);

/** Abre el ⋮ de una carpeta en la compu, con el teclado. */
async function openActions(user: UserEvent, name: string) {
  (await screen.findByRole("button", { name: `Acciones de ${name}` })).focus();
  await user.keyboard("{Enter}");
  return screen.findByRole("menu");
}

describe("carpetas en el menú lateral", () => {
  it("van entre los módulos y Administración, con «Nueva carpeta» al final, sin título y con el nombre entero", async () => {
    serve([root("compras", "Compras"), root("largo", longName, withForms([form("f-largo", longName)]))]);
    const { user, container } = mountForms(lucia, "/org");

    const menu = await screen.findByRole("complementary", { name: "Navegación principal" });
    const row = await within(menu).findByRole("button", { name: longName });
    const names = within(menu).getAllByRole("button").map(textOf);
    expect(names.slice(names.indexOf("Gestión de formularios"))).toEqual(["Gestión de formularios", "Compras", longName, "Nueva carpeta", "Administración"]);
    expect(within(menu).queryByText("Carpetas")).not.toBeInTheDocument();
    expect(row.querySelector(".truncate")).toBeNull();

    // Contraído quedan los íconos, con su nombre, y el panel se abre igual.
    await user.click(within(menu).getByRole("button", { name: "Contraer el menú" }));
    expect(within(menu).getByRole("button", { name: "Nueva carpeta" })).toHaveAttribute("title", "Nueva carpeta");
    await user.click(within(menu).getByRole("button", { name: longName }));
    expect(await within(await screen.findByRole("navigation", { name: longName })).findByRole("link", { name: longName })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin carpetas lo dice solo a quien las administra", async () => {
    serve([]);
    const { unmount } = mountSection();
    expect(await screen.findByText("Todavía no hay carpetas")).toBeVisible();
    expect(screen.getByRole("button", { name: "Nueva carpeta" })).toHaveTextContent("Nueva carpeta");
    unmount();

    serve([], { canManage: false });
    const { container, client } = mountSection();
    await waitFor(() => expect(client.getQueryData(formFolderMenuQueryKey)).toBeDefined());
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    { collapsed: false, name: "Reintentar", withdrawn: () => problem(403, "Http.Forbidden") },
    { collapsed: true, name: "No pudimos cargar las carpetas. Reintentar", withdrawn: () => problem(404, "Http.NotFound") },
  ])(
    "si la primera lectura falla deja reintentar y después conserva lo leído (contraído: $collapsed)", async ({ collapsed, name, withdrawn }) => {
      const folders = serve([root("ventas", "Ventas")]);
      folders.failure = broken;
      const { user, reread, container } = mountSection(collapsed);
      const retry = await screen.findByRole("button", { name });

      folders.failure = null;
      await user.click(retry);
      expect(await screen.findByRole("button", { name: "Ventas" })).toBeVisible();

      // Con las carpetas a la vista, un fallo pasajero al releer no las borra.
      folders.failure = broken;
      await reread();
      expect(screen.getByRole("button", { name: "Ventas" })).toBeVisible();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();

      // Sin acceso (403) o con el módulo apagado (404) se van, y otro fallo no las trae de vuelta.
      folders.failure = withdrawn;
      await reread();
      expect(container).toBeEmptyDOMElement();
      folders.failure = broken;
      await reread();
      expect(container).toBeEmptyDOMElement();
    });

  it("un límite de uso cuenta la espera en el botón", async () => {
    serve([]).failure = () => problem(429, "Security.RateLimit.Exceeded", { retryAfter: 41 });
    mountSection();
    expect(await screen.findByRole("button", { name: /^Reintentá en 0:4\d$/ })).toBeDisabled();
  });
});

describe("panel de una carpeta", () => {
  it("ofrece las acciones de la raíz y las de una subcarpeta, y dice por qué no se puede mover", async () => {
    serve([
      root("ventas", "Ventas", { subfolders: [subfolder("visitas", "Visitas")] }),
      root("compras", "Compras"),
      root("arca", "ARCA", { systemKey: "arca" }),
    ]);
    const sales = mountPanel("ventas");
    expect(optionsOf(await openActions(sales.user, "Ventas"))).toEqual([["Editar…", null], ["Nueva subcarpeta…", null], ["Agregar formularios…", null],
      ["Mover a…", "Tiene subcarpetas. No puede ir adentro de otra."], ["Borrar", null]]);
    await sales.user.keyboard("{Escape}");
    expect(optionsOf(await openActions(sales.user, "Visitas"))).toEqual([["Editar…", null], ["Agregar formularios…", null], ["Mover a…", null], ["Borrar", null]]);
    sales.unmount();

    const purchases = mountPanel("compras");
    expect(optionsOf(await openActions(purchases.user, "Compras")).filter(([, reason]) => reason)).toEqual([]);
    purchases.unmount();

    const locked = "Esta carpeta pertenece al sistema y no se puede mover ni borrar.";
    expect(optionsOf(await openActions(mountPanel("arca").user, "ARCA")).slice(-2)).toEqual([["Mover a…", locked], ["Borrar", locked]]);
  });

  it("quien solo carga ve un acceso por formulario y ninguna acción", async () => {
    serve([root("ventas", "Ventas", { canManage: false, catalogCount: null, ...withForms([
      form("f-carga", "Pedido", { openTarget: "Entry", canAddRecord: true }), form("f-ver", "Visita", { canAddRecord: true }),
    ]) })], { canManage: false });
    mountPanel("ventas");
    const panel = await screen.findByRole("navigation", { name: "Ventas" });
    await within(panel).findByRole("link", { name: "Pedido" });
    expect(within(panel).getAllByRole("link").map((link) => [link.getAttribute("aria-label") ?? link.textContent, link.getAttribute("href")])).toEqual([
      ["Pedido", "/org/formularios/f-carga/cargar"],
      ["Visita", "/org/formularios/f-ver/respuestas"],
      ["Cargar respuesta en Visita", "/org/formularios/f-ver/cargar"],
    ]);
    expect(within(panel).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Cerrar Ventas"]);
  });

  it("con más formularios de los que entran lleva al listado, en la raíz y en la subcarpeta", async () => {
    const cut = { forms: [form("f-inspeccion", "Inspección")], hasMoreForms: true };
    serve([root("ventas", "Ventas", { ...cut, totalFormCount: 1240, subfolders: [subfolder("visitas", "Visitas", { ...cut, totalFormCount: 140 })] })]);
    const { user, onLeave } = mountPanel("ventas");
    expect(await screen.findByRole("link", { name: "Ver los 1.240 formularios" })).toHaveAttribute("href", "/org/formularios?folder=ventas");
    const inSubfolder = screen.getByRole("link", { name: "Ver los 140 formularios" });
    expect(inSubfolder).toHaveAttribute("href", "/org/formularios?folder=visitas");
    await user.click(inSubfolder);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("vacía ofrece agregar formularios a la raíz y a cada subcarpeta, y el foco vuelve a su botón", async () => {
    const folders = serve([root("compras", "Compras")]);
    const { user, reread } = mountPanel("compras");
    expect(await screen.findByText("Todavía no hay formularios en «Compras»")).toBeVisible();

    folders.roots = [root("compras", "Compras", { subfolders: [subfolder("insumos", "Insumos")] })];
    await reread();
    expect(screen.queryByText(/^Todavía no hay formularios/)).not.toBeInTheDocument();
    for (const [button, folder] of [["Agregar formularios", "Compras"], ["Agregar formularios a Insumos", "Insumos"]] as const) {
      await user.click(screen.getByRole("button", { name: button }));
      expect(await screen.findByRole("dialog", { name: `Formularios de «${folder}»` })).toBeVisible();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.getByRole("button", { name: button })).toHaveFocus());
    }
  });

  it("solo con catálogos lleva a verlos", async () => {
    serve([root("ventas", "Ventas", { catalogCount: 2 })]);
    mountPanel("ventas");
    expect(await screen.findByRole("link", { name: "Ver sus 2 catálogos" })).toHaveAttribute("href", "/org/formularios/catalogos?folder=ventas");
    expect(screen.queryByText(/^Todavía no hay formularios/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agregar formularios" })).toBeVisible();
  });

  it("sigue abierto al entrar a un formulario y lo marca; si está en dos lugares, solo donde se abrió, también al filtrar", async () => {
    const visit = form("f-visita", "Visita a cliente");
    serve([root("ventas", "Ventas", { ...withForms([visit, form("f-visita-2", "Visita técnica")]), subfolders: [subfolder("visitas", "Visitas", withForms([visit]))] })]);
    const path = "/org/formularios/f-visita/respuestas";
    const marked = async () => (await screen.findAllByRole("link", { name: /^Visita/ })).map((link) => link.getAttribute("aria-current"));
    const direct = mountPanel("ventas", { path });
    expect(await marked()).toEqual(["page", null, "page"]);
    direct.unmount();

    const { user, onClose, onLeave } = mountPanel("ventas", { beside: <Link to={`${path}?estado=anulada`}>{"Filtrar"}</Link> });
    await user.click((await screen.findAllByRole("link", { name: "Visita a cliente" }))[1]);
    expect(await marked()).toEqual([null, null, "page"]);
    await user.click(screen.getByRole("link", { name: "Filtrar" }));
    expect(await marked()).toEqual([null, null, "page"]);
    expect(onClose).not.toHaveBeenCalled();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("si falla releerla sigue a la vista, y si ya no se puede ver no vuelve aunque después falle otra cosa", async () => {
    const folders = serve([root("ventas", "Ventas", withForms([form("f-pedido", "Pedido")]))]);
    const { reread, onClose, user } = mountPanel("ventas");
    await screen.findByRole("link", { name: "Pedido" });
    folders.failure = broken;
    await reread();
    expect(screen.getByRole("link", { name: "Pedido" })).toBeVisible();

    folders.failure = () => problem(403, "Http.Forbidden");
    await reread();
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    folders.failure = broken;
    await reread();
    expect(screen.queryByRole("link", { name: "Pedido" })).not.toBeInTheDocument();

    folders.failure = () => problem(404, "Forms.Folder.NotFound");
    await reread();
    expect(await screen.findByText("Esta carpeta ya no está en tu menú.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Acciones de Ventas" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("se cierra al mover la carpeta abierta adentro de otra y no al mover una subcarpeta", async () => {
    const folders = serve([root("compras", "Compras"), root("norte", "Norte", { subfolders: [subfolder("obras", "Obras")] })]);
    server.use(
      http.get(`${url}/options`, () => page([{ id: "compras", parentFolderId: null, parentName: null, name: "Compras", icon: "🛒", systemKey: null }])),
      http.put(`${url}/:id/parent`, ({ params }) => {
        folders.roots = folders.roots.filter((folder) => folder.id !== params.id).map((folder) => ({ ...folder, subfolders: [] }));
        return HttpResponse.json({ version: 9 });
      }),
    );
    const { user, onClose } = mountPanel("norte");
    const move = async (name: string) => {
      await user.click(within(await openActions(user, name)).getByRole("menuitem", { name: "Mover a…" }));
      await choose(user, "Destino", /Compras/);
      await user.click(screen.getByRole("button", { name: "Mover" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    await move("Obras");
    expect(onClose).not.toHaveBeenCalled();

    await waitFor(() => expect(screen.queryByRole("button", { name: "Acciones de Obras" })).not.toBeInTheDocument());
    await move("Norte");
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("el panel de una carpeta en el marco", () => {
  const listing = [
    http.get("/api/organization/forms", () => page()),
    http.get("/api/organization/forms/filter-counts", () => HttpResponse.json({ all: 0, deactivated: 0 })),
    http.post("/api/organization/forms/documents/facets", () => HttpResponse.json({ total: 0, groups: [] })),
  ];
  // La pantalla del listado se carga aparte: que ningún caso espere su primera importación.
  beforeAll(async () => { await import("../../pages/FormsPage"); });

  it("al crear una carpeta abre la suya, para seguir", async () => {
    const folders = serve([]);
    const { user } = mountForms(lucia, "/org");
    await createFolder(user, folders, "Compras");
    const panel = await screen.findByRole("navigation", { name: "Compras" });
    expect(await within(panel).findByText("Todavía no hay formularios en «Compras»")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("al cerrarlo el foco vuelve a su fila, y al borrar la carpeta no queda nada de ella", async () => {
    serve([root("compras", "Compras"), root("ventas", "Ventas")]);
    const { user } = mountForms(lucia, "/org");
    await user.click(await screen.findByRole("button", { name: "Compras" }));
    await user.click(await screen.findByRole("button", { name: "Cerrar Compras" }));
    expect(screen.queryByRole("navigation", { name: "Compras" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compras" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Ventas" }));
    await user.click(within(await openActions(user, "Ventas")).getByRole("menuitem", { name: "Borrar" }));
    await user.click(await screen.findByRole("button", { name: "Borrar carpeta" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Ventas" })).not.toBeInTheDocument());
    expect(screen.queryByRole("navigation", { name: "Ventas" })).not.toBeInTheDocument();
    expect(screen.queryByText("Esta carpeta ya no está en tu menú.")).not.toBeInTheDocument();
  });

  it("al ir al listado deja el panel de Gestión de formularios, también si ya se estaba ahí", async () => {
    serve([root("ventas", "Ventas", { ...withForms([form("f-pedido", "Pedido")]), hasMoreForms: true, totalFormCount: 140 })]);
    server.use(...listing);
    const { user, router } = mountForms(lucia, "/org/formularios");
    expect(await screen.findByRole("navigation", { name: "Gestión de formularios" })).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Ventas" }));
    expect(await screen.findByRole("navigation", { name: "Ventas" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Gestión de formularios" })).not.toBeInTheDocument();

    await user.click(await screen.findByRole("link", { name: "Ver los 140 formularios" }));
    expect(await screen.findByRole("navigation", { name: "Gestión de formularios" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Ventas" })).not.toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: "/org/formularios", search: "?folder=ventas" });
  });

  it("sigue abierto en el formulario que se abrió desde él, y al volver con «‹» queda el de Gestión de formularios", async () => {
    serve([root("ventas", "Ventas", withForms([form("f-pedido", "Pedido", { openTarget: "Design" })]))]);
    server.use(...listing, http.get("/api/organization/forms/f-pedido", () => problem(404, "Forms.Definition.NotFound")));
    const { user, router } = mountForms(lucia, "/org");
    await user.click(await screen.findByRole("button", { name: "Ventas" }));
    await user.click(await within(await screen.findByRole("navigation", { name: "Ventas" })).findByRole("link", { name: "Pedido" }));
    await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" });
    expect(screen.getByRole("navigation", { name: "Ventas" })).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Volver a Formularios" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios"));
    expect(await screen.findByRole("navigation", { name: "Gestión de formularios" })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Ventas" })).not.toBeInTheDocument();
  });

  it("al cambiar de organización no queda nada de la anterior", async () => {
    const [first] = lucia.organizations;
    const both = { ...lucia, organizations: [first, { ...first, id: "empresa-b", name: "Empresa B" }] };
    serve([root("ventas", "Ventas de A")]);
    const { user } = mountForms(both, "/org");
    await user.click(await screen.findByRole("button", { name: "Ventas de A" }));
    expect(await screen.findByRole("navigation", { name: "Ventas de A" })).toBeVisible();

    server.use(meHandlerFor({ ...both, activeTenantId: "empresa-b" }));
    serve([root("obras", "Obras de B")]);
    await user.click(screen.getByRole("button", { name: /, Empresa A$/ }));
    await user.click(await screen.findByRole("menuitemradio", { name: /Empresa B/ }));
    expect(await screen.findByRole("button", { name: "Obras de B" })).toBeVisible();
    expect(screen.queryByText("Ventas de A")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /^(Ventas de A|Carpetas)$/ })).not.toBeInTheDocument();
  });
});

describe("carpetas en «Más», en el teléfono", () => {
  let restore: () => void = () => {};
  beforeEach(() => { restore = asPhone(); });
  afterEach(() => restore());
  /** El único diálogo. Cuenta también el que otro tapa, que deja de estar a la vista del lector. */
  const onlyDialog = () => {
    const dialogs = screen.getAllByRole("dialog", { hidden: true });
    expect(dialogs).toHaveLength(1);
    return dialogs[0];
  };

  it("abre la hoja de una carpeta con todo lo que tiene", async () => {
    serve([root("ventas", longName, { ...withForms([form("f-pedido", "Pedido", { canAddRecord: true })]), catalogCount: 1, subfolders: [subfolder("visitas", "Visitas")] })]);
    const { user, container } = mountForms(lucia, "/mas");
    const list = await screen.findByRole("list", { name: "Carpetas" });
    expect(within(list).getAllByRole("button").map(textOf)).toEqual([longName, "Nueva carpeta"]);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(list).getByRole("button", { name: longName }));
    const sheet = await screen.findByRole("dialog", { name: longName });
    expect(await within(sheet).findByRole("link", { name: "Cargar respuesta en Pedido" })).toHaveAttribute("href", "/org/formularios/f-pedido/cargar");
    expect(within(sheet).getByRole("link", { name: "Ver su catálogo" })).toBeVisible();
    await user.click(within(sheet).getByRole("button", { name: "Visitas" }));
    expect(within(sheet).queryByRole("button", { name: "Agregar formularios a Visitas" })).not.toBeInTheDocument();
    expect(await axe(sheet)).toHaveNoViolations();
  });

  it("el ⋮ cambia la vista de la hoja, y su acción la reemplaza: nunca hay dos diálogos ni se pierde el lugar", async () => {
    serve([root("ventas", "Ventas", { ...withForms([form("f-pedido", "Pedido")]), subfolders: [subfolder("visitas", "Visitas")] })]);
    const { user } = mountAlone(<FormsFolderMoreSection />);
    const row = await screen.findByRole("button", { name: "Ventas" });
    await user.click(row);
    await user.click(await screen.findByRole("button", { name: "Acciones de Ventas" }));
    const menu = within(onlyDialog()).getByRole("menu", { name: "Acciones de Ventas" });
    expect(optionsOf(menu)).toEqual([["Editar…", null], ["Nueva subcarpeta…", null], ["Agregar formularios…", null],
      ["Mover a…", "Tiene subcarpetas. No puede ir adentro de otra."], ["Borrar", null]]);
    expect(within(menu).getByRole("menuitem", { name: "Editar…" })).toHaveFocus();
    expect(await axe(onlyDialog())).toHaveNoViolations();

    // Escape vuelve a la carpeta, no la cierra.
    await user.keyboard("{Escape}");
    expect(within(onlyDialog()).getByRole("link", { name: "Pedido" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Acciones de Ventas" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Acciones de Visitas" }));
    await user.click(screen.getByRole("menuitem", { name: "Agregar formularios…" }));
    expect(onlyDialog()).toHaveAccessibleName("Formularios de «Visitas»");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Acciones de Visitas" })).toHaveFocus());
    expect(onlyDialog()).toHaveAccessibleName("Ventas");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(row).toHaveFocus();
  });

  it("después de borrar una subcarpeta sigue en la carpeta, y después de borrar la carpeta vuelve a «Más»", async () => {
    serve([root("ventas", "Ventas", { subfolders: [subfolder("visitas", "Visitas")] })]);
    const { user } = mountAlone(<FormsFolderMoreSection />);
    await user.click(await screen.findByRole("button", { name: "Ventas" }));
    const remove = async (name: string) => {
      await user.click(await screen.findByRole("button", { name: `Acciones de ${name}` }));
      await user.click(screen.getByRole("menuitem", { name: "Borrar" }));
      await user.click(await screen.findByRole("button", { name: "Borrar carpeta" }));
    };
    await remove("Visitas");
    expect(await screen.findByRole("dialog", { name: "Ventas" })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Visitas" })).not.toBeInTheDocument());

    await remove("Ventas");
    expect(await screen.findByText("Todavía no hay carpetas")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("al crear una carpeta abre la suya, para seguir", async () => {
    const folders = serve([]);
    const { user } = mountAlone(<FormsFolderMoreSection />);
    await createFolder(user, folders, "Compras");
    const sheet = await screen.findByRole("dialog", { name: "Compras" });
    expect(await within(sheet).findByText("Todavía no hay formularios en «Compras»")).toBeVisible();
    expect(within(onlyDialog()).getByRole("button", { name: "Agregar formularios" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Nueva carpeta" })).toHaveFocus();
  });

  it("si no se puede leer dice por qué y deja reintentar, en «Más» y en la hoja, y avisa si la carpeta ya no está", async () => {
    const folders = serve([root("ventas", "Ventas", { canManage: false, ...withForms([form("f-pedido", "Pedido")]) })], { canManage: false });
    folders.failure = broken;
    const { user, reread } = mountAlone(<FormsFolderMoreSection />);
    expect(await screen.findByText("No pudimos cargar las carpetas.")).toBeVisible();
    folders.failure = null;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    const row = await screen.findByRole("button", { name: "Ventas" });

    folders.failure = broken;
    await user.click(row);
    const sheet = await screen.findByRole("dialog", { name: "Ventas" });
    expect(await within(sheet).findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    folders.failure = null;
    await user.click(within(sheet).getByRole("button", { name: "Reintentar" }));
    expect(await within(sheet).findByRole("link", { name: "Pedido" })).toBeVisible();
    // Quien no administra no ve acciones.
    expect(within(sheet).getAllByRole("button").map((button) => button.textContent)).toEqual(["Cerrar"]);

    folders.roots = [];
    await reread();
    expect(await within(sheet).findByText("Esta carpeta ya no está en tu menú.")).toBeVisible();
  });
});
