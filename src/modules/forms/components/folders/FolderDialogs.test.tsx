import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { cardData } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { formAssignedFoldersQueryKey } from "../../api/folders";
import type { FormFolderDetailResponse, FormFolderFormOptionRow } from "../../api/types";
import { manyFolders, serveFolderOptions } from "../../test/folders";
import { formsMember } from "../../test/support";
import { AssignFoldersDialog } from "./AssignFoldersDialog";
import { DeleteFolderDialog } from "./DeleteFolderDialog";
import { FolderFormDialog } from "./FolderFormDialog";
import { FolderFormsDialog } from "./FolderFormsDialog";
import { MoveFolderDialog, type MovableFolder } from "./MoveFolderDialog";

// Asignar carpetas y formularios cuando otra persona cambia o borra lo mismo: nada marcado se pierde ni se pisa. También el tope por
// guardado y a dónde vuelve el foco.
const formsUrl = "/api/organization/forms";
const url = `${formsUrl}/folders`;
const problem = (status: number, code: string, extra: Record<string, unknown> = {}) => HttpResponse.json({ status, code, ...extra }, { status });
const conflict = () => problem(409, "General.ConcurrencyConflict");
const broken = () => problem(500, "General.Unexpected");
const maintenance = () => organizationProblemResponse("Tenancy.Tenant.Maintenance");
const serverFailed = "Algo salió mal. Probá de nuevo en un rato.";
const conflictText = "La carpeta cambió. Conservamos tu selección.";

type Answer = () => Response | Promise<Response>;
/** Anota lo que se manda. Cada pedido toma la respuesta siguiente, y la última se repite. */
function record(method: "post" | "put", path: string, ...answers: readonly Answer[]) {
  const sent: { body: unknown; key: string | null }[] = [];
  server.use(http[method](path, async ({ request }) => {
    sent.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
    return answers[Math.min(sent.length, answers.length) - 1]!();
  }));
  return sent;
}

const detail = (extra: Partial<FormFolderDetailResponse> = {}): FormFolderDetailResponse => ({
  id: "f-ventas", name: "Ventas", icon: "💼", parentFolderId: null, parentName: null, systemKey: null, version: 4, subfolderCount: 0,
  formCount: 0, catalogCount: 0, directFormCount: 0, directCatalogCount: 0, canMove: true, canDelete: true, ...extra,
});
const serveDetail = (answer: Answer, id = "f-ventas") => server.use(http.get(`${url}/${id}`, answer));

async function mount(ui: ReactElement) {
  const { queryClient } = renderWithProviders(ui, { as: "business-e6-admin", me: formsMember(["forms.manage", "formcatalogs.manage"], ["forms"]) });
  await screen.findByRole("dialog");
  return { client: queryClient, user: userEvent.setup() };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const box = (name: string) => screen.getByRole("checkbox", { name });
const nameField = () => screen.getByRole("textbox", { name: "Nombre" });
const reload = (user: UserEvent) => user.click(button("Volver a leer"));
const settled = () => waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());

describe("«Carpetas de…»", () => {
  const visit = { kind: "form", targetId: "f-visita", targetName: "Visita a cliente", canManageFolders: true } as const;

  /** Lo asignado en el servidor, que otra persona puede cambiar: guardar con otra revisión da 409. */
  function serveAssigned(folderIds: readonly string[], path = `${formsUrl}/f-visita/folders`) {
    const stored = { revision: "rev-1", folderIds, readFailure: null as Answer | null, saveFailure: null as Answer | null };
    const puts: { revision: string; folderIds: string[] }[] = [];
    server.use(
      http.get(path, () => stored.readFailure?.() ?? HttpResponse.json({ revision: stored.revision, folderIds: stored.folderIds, version: 11 })),
      http.put(path, async ({ request }) => {
        const body = await request.json() as (typeof puts)[number];
        puts.push(body);
        return stored.saveFailure?.() ?? (body.revision === stored.revision ? HttpResponse.json({ ...body, version: 12 }) : conflict());
      }),
    );
    return { stored, puts };
  }

  it("lo que otra persona asigna mientras tanto avisa en vez de perderse, y volver a leer conserva lo marcado y lo desmarcado", async () => {
    serveFolderOptions();
    const { stored, puts } = serveAssigned(["f-ventas", "f-area-1"]);
    const onClose = vi.fn();
    const { client, user } = await mount(<AssignFoldersDialog {...visit} onClose={onClose} />);
    expect(await screen.findByRole("checkbox", { name: "Ventas" })).toBeChecked();
    expect(button("Guardar")).toBeDisabled();
    await user.click(box("Área 01"));
    await user.click(box("Área 02"));

    // Otra persona lo suma a Visitas, y el aviso en vivo trae la revisión nueva.
    Object.assign(stored, { revision: "rev-2", folderIds: ["f-ventas", "f-area-1", "f-visitas"] });
    await act(() => client.invalidateQueries({ queryKey: formAssignedFoldersQueryKey("f-visita") }));
    await user.click(button("Guardar"));
    expect(await screen.findByRole("alert")).toHaveTextContent(conflictText);
    expect(puts).toEqual([{ revision: "rev-1", folderIds: ["f-ventas", "f-area-2"] }]);
    expect(button("Guardar")).toHaveAccessibleDescription("Volvé a leer antes de seguir.");

    // Si la relectura falla lo dice, y se puede repetir. El mantenimiento lo dice la app entera, y acá no se va el botón.
    stored.readFailure = broken;
    await reload(user);
    expect(await screen.findByText(serverFailed)).toBeVisible();
    stored.readFailure = maintenance;
    await reload(user);
    expect(await screen.findByText(conflictText)).toBeVisible();
    stored.readFailure = null;
    await reload(user);
    expect(await screen.findByRole("checkbox", { name: "Ventas / Visitas" })).toBeChecked();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(box("Área 01")).not.toBeChecked();
    expect(box("Área 02")).toBeChecked();

    await user.click(button("Guardar"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(puts[1]).toEqual({ revision: "rev-2", folderIds: ["f-ventas", "f-visitas", "f-area-2"] });
  });

  it("lo asignado va primero y tildado aunque no entre en la primera página, y la carpeta creada desde acá queda marcada", async () => {
    serveFolderOptions();
    const { puts } = serveAssigned(["f-visitas"]);
    const posts = record("post", url, () => HttpResponse.json({ id: "f-zona", parentFolderId: null, name: "Zona sur", icon: "📁", systemKey: null, version: 1 }, { status: 201 }));
    const { user } = await mount(<AssignFoldersDialog {...visit} onClose={vi.fn()} />);
    await screen.findByRole("checkbox", { name: "Área 01" });
    const rows = () => within(screen.getByRole("list", { name: "Carpetas" })).getAllByRole("listitem");
    expect(rows()[0]).toHaveTextContent("Ventas / Visitas");
    expect(rows()).toHaveLength(11);
    expect(box("Ventas / Visitas")).toBeChecked();
    expect(await axe(screen.getByRole("dialog"))).toHaveNoViolations();

    await user.click(button("Nueva carpeta"));
    await user.type(nameField(), "Zona sur");
    await user.click(button("Crear carpeta"));
    expect(await screen.findByRole("checkbox", { name: "Zona sur" })).toBeChecked();
    expect(posts.map(({ body }) => body)).toEqual([{ name: "Zona sur", icon: "📁", parentFolderId: null }]);
    await user.click(button("Guardar"));
    await waitFor(() => expect(puts).toEqual([{ revision: "rev-1", folderIds: ["f-visitas", "f-zona"] }]));
  });

  it.each(["lo asignado", "las carpetas"])("si no se puede leer %s no muestra casillas, no dice que no hay ni ofrece crear: deja reintentar", async (what) => {
    const { stored } = serveAssigned(["f-ventas"]);
    if (what === "lo asignado") {
      serveFolderOptions();
      stored.readFailure = broken;
    } else server.use(http.get(`${url}/options`, broken));
    const { user } = await mount(<AssignFoldersDialog {...visit} onClose={vi.fn()} />);
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay carpetas")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nueva carpeta" })).not.toBeInTheDocument();

    stored.readFailure = null;
    serveFolderOptions();
    await user.click(retry);
    expect(await screen.findByRole("checkbox", { name: "Ventas" })).toBeChecked();
  });

  it("sin ninguna carpeta lo dice, y quien administra puede crear la primera", async () => {
    serveFolderOptions([]);
    serveAssigned([]);
    await mount(<AssignFoldersDialog {...visit} onClose={vi.fn()} />);
    expect(await screen.findByText("Todavía no hay carpetas")).toBeVisible();
    expect(button("Nueva carpeta")).toBeEnabled();
    expect(button("Guardar")).toBeDisabled();
  });

  it("una carpeta marcada que se borró sale de lo marcado con un aviso, y se guarda lo demás", async () => {
    serveFolderOptions();
    const { stored, puts } = serveAssigned([]);
    const onClose = vi.fn();
    const { user } = await mount(<AssignFoldersDialog {...visit} onClose={onClose} />);
    await user.click(await screen.findByRole("checkbox", { name: "Área 01" }));
    await user.click(box("Área 02"));

    serveFolderOptions(manyFolders.filter((folder) => folder.id !== "f-area-2"));
    stored.saveFailure = () => problem(404, "Forms.Folder.NotFound");
    await user.click(button("Guardar"));
    expect(await screen.findByText("Una de las carpetas que elegiste ya no existe: la sacamos de la lista. Revisá y guardá de nuevo.")).toBeVisible();
    stored.saveFailure = null;
    await user.click(button("Guardar"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(puts.map(({ folderIds }) => folderIds)).toEqual([["f-area-1", "f-area-2"], ["f-area-1"]]);
  });

  it("Escape y la ✕ vuelven a la vista anterior con todo como estaba, y solo desde la lista cierran", async () => {
    serveFolderOptions();
    serveAssigned([]);
    const onClose = vi.fn();
    const { user } = await mount(<AssignFoldersDialog {...visit} onClose={onClose} />);
    await user.click(await screen.findByRole("checkbox", { name: "Área 01" }));
    await user.click(button("Nueva carpeta"));
    await user.type(nameField(), "Zona sur");
    await user.click(button(/^Cambiar ícono/));
    expect(screen.getAllByRole("dialog")).toEqual([screen.getByRole("dialog", { name: "Elegir ícono" })]);

    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Nueva carpeta" })).toBeVisible();
    expect(nameField()).toHaveValue("Zona sur");
    expect(button(/^Cambiar ícono/)).toHaveFocus();

    await user.click(button("Cerrar"));
    expect(screen.getByRole("dialog", { name: "Carpetas de «Visita a cliente»" })).toBeVisible();
    expect(box("Área 01")).toBeChecked();
    expect(button("Nueva carpeta")).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("para un catálogo pide sus carpetas, guarda en él y no ofrece crear a quien no administra formularios", async () => {
    const reads = serveFolderOptions();
    const { puts } = serveAssigned([], `${formsUrl}/catalogs/c-zonas/folders`);
    const { user } = await mount(<AssignFoldersDialog kind="catalog" targetId="c-zonas" targetName="Zonas" canManageFolders={false} onClose={vi.fn()} />);
    await user.click(await screen.findByRole("checkbox", { name: "Área 01" }));
    expect(reads[0]!.searchParams.get("scope")).toBe("catalogs");
    expect(screen.queryByRole("button", { name: "Nueva carpeta" })).not.toBeInTheDocument();
    await user.click(button("Guardar"));
    await waitFor(() => expect(puts).toEqual([{ revision: "rev-1", folderIds: ["f-area-1"] }]));
  });
});

describe("«Formularios de…»", () => {
  const folder = { id: "f-ventas", name: "Ventas", version: 4 };
  const option = (id: string, name: string, extra: Partial<FormFolderFormOptionRow> = {}): FormFolderFormOptionRow =>
    ({ id, name, status: "Published", assigned: false, ...extra });

  /** `GET /folders/{id}/forms`, de a veinte. */
  function serveForms(forms: readonly FormFolderFormOptionRow[]) {
    server.use(http.get(`${url}/f-ventas/forms`, ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get("page"));
      return HttpResponse.json({ items: forms.slice((page - 1) * 20, page * 20), page, pageSize: 20, totalCount: forms.length,
        totalPages: Math.ceil(forms.length / 20), hasPrevious: page > 1, hasNext: page * 20 < forms.length });
    }));
  }

  it("un 409 conserva lo marcado y lo desmarcado de todas las páginas, y se guarda con la versión nueva", async () => {
    serveForms([option("f-control", "Control de entrega", { status: "Draft" }), option("f-pedido", "Pedido", { assigned: true }),
      ...Array.from({ length: 18 }, (_, index) => option(`f-${index}`, `Reclamo ${index}`)), option("f-visita", "Visita")]);
    serveDetail(() => HttpResponse.json(detail({ version: 8 })));
    const puts = record("put", `${url}/f-ventas/forms`, conflict, () => HttpResponse.json({ version: 9 }));
    const onClose = vi.fn();
    const { user } = await mount(<FolderFormsDialog folder={folder} onClose={onClose} />);
    // El borrador lo dice, también en el nombre de su casilla.
    await user.click(await screen.findByRole("checkbox", { name: "Control de entrega Borrador" }));
    await user.click(box("Pedido"));
    await user.click(button("Página siguiente"));
    await user.click(await screen.findByRole("checkbox", { name: "Visita" }));
    await user.click(button("Guardar"));
    expect(await screen.findByRole("alert")).toHaveTextContent(conflictText);

    await reload(user);
    await settled();
    await user.click(button("Página anterior"));
    expect(await screen.findByRole("checkbox", { name: "Control de entrega Borrador" })).toBeChecked();
    expect(box("Pedido")).not.toBeChecked();
    await user.click(button("Guardar"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    const marks = { addFormIds: ["f-control", "f-visita"], removeFormIds: ["f-pedido"] };
    expect(puts.map(({ body }) => body)).toEqual([{ version: 4, ...marks }, { version: 8, ...marks }]);
  });

  it("con doscientos marcados apaga lo que sumaría otro y deja deshacer", async () => {
    serveForms([option("f-0", "Reclamo 0"), option("f-otro", "Visita"), option("f-mio", "Pedido", { assigned: true })]);
    const added = Array.from({ length: 200 }, (_, index) => ({ id: `f-${index}`, label: `Reclamo ${index}` }));
    const { user } = await mount(<FolderFormsDialog folder={folder} proposal={{ added, removed: [], doubtOf: () => undefined, changedSince: false, onSaved: vi.fn() }} onClose={vi.fn()} />);
    expect(await screen.findByRole("checkbox", { name: "Visita" })).toBeDisabled();
    expect(box("Pedido")).toBeEnabled();
    expect(await screen.findByText("Hasta 200 por vez. Guardá y seguí.")).toBeVisible();

    await user.click(box("Reclamo 0"));
    expect(box("Visita")).toBeEnabled();
    expect(screen.queryByText("Hasta 200 por vez. Guardá y seguí.")).not.toBeInTheDocument();
  });

  it("un formulario marcado que se borró sale de lo marcado con un aviso, y se guarda lo demás", async () => {
    serveForms([option("f-pedido", "Pedido"), option("f-visita", "Visita")]);
    const puts = record("put", `${url}/f-ventas/forms`, () => problem(404, "Forms.Definition.NotFound", { formIds: ["f-visita"] }), () => HttpResponse.json({ version: 5 }));
    const onClose = vi.fn();
    const { user } = await mount(<FolderFormsDialog folder={folder} onClose={onClose} />);
    await user.click(await screen.findByRole("checkbox", { name: "Pedido" }));
    await user.click(box("Visita"));
    await user.click(button("Guardar"));
    expect(await screen.findByText("Uno de los formularios que elegiste ya no existe: lo sacamos de la lista. Revisá y guardá de nuevo.")).toBeVisible();
    await user.click(button("Guardar"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(puts[1]!.body).toEqual({ version: 4, addFormIds: ["f-pedido"], removeFormIds: [] });
  });

  it("si no se pueden leer no dice que no hay, y un límite de uso cuenta la espera", async () => {
    server.use(http.get(`${url}/f-ventas/forms`, () => problem(429, "Security.RateLimit.Exceeded", { retryAfter: 41 })));
    await mount(<FolderFormsDialog folder={folder} onClose={vi.fn()} />);
    expect(await screen.findByRole("button", { name: /^Reintentá en 0:4\d$/ })).toBeDisabled();
    expect(screen.queryByText("No hay formularios para agregar.")).not.toBeInTheDocument();
  });
});

describe("«Nueva carpeta» y «Editar carpeta»", () => {
  const created = () => HttpResponse.json({ id: "f-nueva", parentFolderId: null, name: "Comercial", icon: "📁", systemKey: null, version: 1 }, { status: 201 });

  it("un doble toque crea una sola, y después de un corte repite el mismo pedido con su clave", async () => {
    let cut = () => {};
    const held = new Promise<void>((resolve) => { cut = resolve; });
    const posts = record("post", url, async () => { await held; return HttpResponse.error(); }, created);
    const onClose = vi.fn();
    const { user } = await mount(<FolderFormDialog mode="create" onClose={onClose} />);
    await user.type(nameField(), " Comercial ");
    await user.dblClick(button("Crear carpeta"));
    await waitFor(() => expect(posts).toEqual([{ body: { name: "Comercial", icon: "📁", parentFolderId: null }, key: expect.any(String) }]));
    cut();
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    expect(posts).toHaveLength(1);

    await user.click(button("Crear carpeta"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(posts[1]).toEqual(posts[0]);
  });

  it("un nombre repetido se dice en el campo, que no pasa de 80 letras, y un límite de uso cuenta la espera sin borrarlo", async () => {
    record("post", url, () => problem(409, "Forms.Folder.NameTaken", { errors: { name: ["Ya existe una carpeta con ese nombre en este nivel."] } }),
      () => problem(429, "Security.RateLimit.Exceeded", { retryAfter: 41 }));
    const { user } = await mount(<FolderFormDialog mode="create" onClose={vi.fn()} />);
    await user.click(button("Crear carpeta"));
    expect(nameField()).toHaveAccessibleDescription("Escribí el nombre de la carpeta.");
    expect(nameField()).toHaveFocus();
    await user.paste("a".repeat(90));
    expect(nameField()).toHaveValue("a".repeat(80));

    await user.click(button("Crear carpeta"));
    await waitFor(() => expect(nameField()).toHaveAccessibleDescription(expect.stringContaining("Ya hay una carpeta con ese nombre.")));
    await user.clear(nameField());
    await user.type(nameField(), "Comercial");
    expect(nameField()).toBeValid();
    await user.click(button("Crear carpeta"));
    expect(await screen.findByRole("button", { name: /^Reintentá en 0:4\d$/ })).toBeDisabled();
    expect(nameField()).toHaveValue("Comercial");
  });

  it("«Cambiar ícono» reemplaza la vista del mismo diálogo: Escape vuelve con todo como estaba, y el elegido se guarda", async () => {
    const posts = record("post", url, created);
    const onClose = vi.fn();
    const { user } = await mount(<FolderFormDialog mode="create" onClose={onClose} />);
    await user.type(nameField(), "Comercial");
    const mark = async () => {
      await user.click(button(/^Cambiar ícono/));
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      await user.click(await screen.findByText("carpeta de archivos abierta"));
    };
    await mark();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    expect(nameField()).toHaveValue("Comercial");
    expect(button("Cambiar ícono (📁)")).toHaveFocus();

    await mark();
    await user.click(button("Elegir"));
    await user.click(button("Crear carpeta"));
    await waitFor(() => expect(posts.map(({ body }) => body)).toEqual([{ name: "Comercial", icon: "📂", parentFolderId: null }]));
  });

  it("una subcarpeta dice dónde va, y los formularios elegidos con el buscador quedan a la vista, con los borradores marcados", async () => {
    const forms = [{ id: "f-pedido", name: "Pedido", activeVersionNumber: 2 }, { id: "f-control", name: "Control de entrega", activeVersionNumber: null }];
    server.use(http.get(formsUrl, ({ request }) => {
      const items = forms.filter((form) => form.name.includes(new URL(request.url).searchParams.get("search") ?? "Pedido"));
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: 2, totalPages: 2, hasPrevious: false, hasNext: false });
    }));
    const posts = record("post", url, () => problem(404, "Forms.Definition.NotFound", { formIds: ["f-control"] }), created);
    const { user } = await mount(<FolderFormDialog mode="create" parentFolder={{ id: "f-ventas", name: "Ventas" }} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: "Nueva subcarpeta" });
    expect(cardData(dialog)).toEqual([["Carpeta", "Ventas"]]);
    await user.type(nameField(), "Zona sur");
    const picker = () => button(pickerName("Agregar formularios"));
    await user.click(picker());
    expect(await screen.findByRole("option", { name: "Pedido" })).not.toHaveTextContent("Borrador");
    await user.type(screen.getByRole("combobox"), "Control");
    const draft = await screen.findByRole("option", { name: /^Control de entrega/ });
    expect(draft).toHaveTextContent("Borrador");
    await user.click(draft);
    await user.keyboard("{Escape}");
    expect(picker()).toHaveAccessibleName("Agregar formularios Control de entrega");
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(button("Crear carpeta"));
    expect(posts[0]!.body).toEqual({ name: "Zona sur", icon: "📁", parentFolderId: "f-ventas", formIds: ["f-control"] });

    // Lo borraron mientras tanto: sale de lo elegido, lo escrito queda y el pedido siguiente es otro.
    expect(await screen.findByText("Uno de los formularios que elegiste ya no existe: lo sacamos de la lista. Revisá y guardá de nuevo.")).toBeVisible();
    expect(picker()).toHaveAccessibleName("Agregar formularios");
    await user.click(button("Crear carpeta"));
    await waitFor(() => expect(posts[1]?.body).toEqual({ name: "Zona sur", icon: "📁", parentFolderId: "f-ventas" }));
    expect(posts[1]!.key).not.toBe(posts[0]!.key);
  });

  it("al editar, un 409 conserva lo escrito, toma lo que la persona no tocó y guarda con la versión nueva", async () => {
    serveDetail(() => HttpResponse.json(detail({ name: "Ventas norte", icon: "🧭", version: 8 })));
    const puts = record("put", `${url}/f-ventas`, conflict, () => HttpResponse.json({ version: 9 }));
    const onClose = vi.fn();
    const { user } = await mount(<FolderFormDialog mode="edit" folder={detail()} onClose={onClose} />);
    await user.type(nameField(), " interior");
    await user.clear(nameField());
    await user.type(nameField(), "Ventas");
    // De vuelta como estaba no hay nada que guardar.
    expect(button("Guardar")).toBeDisabled();
    await user.type(nameField(), " interior");
    await user.click(button("Guardar"));
    expect(await screen.findByRole("alert")).toHaveTextContent("La carpeta cambió. Conservamos lo que escribiste.");

    await reload(user);
    await settled();
    expect(nameField()).toHaveValue("Ventas interior");
    await user.click(button("Guardar"));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(puts.map(({ body }) => body)).toEqual([
      { name: "Ventas interior", icon: "💼", version: 4 },
      { name: "Ventas interior", icon: "🧭", version: 8 },
    ]);
  });
});

describe("«Mover…»", () => {
  const visits: MovableFolder = { id: "f-visitas", name: "Visitas", parentFolderId: "f-ventas", parentName: "Ventas", systemKey: null, version: 4 };
  const destination = () => button(pickerName("Destino"));
  const search = async (user: UserEvent, text: string, name: string) => {
    await user.click(destination());
    await user.type(await screen.findByRole("combobox"), text);
    await user.click(await screen.findByRole("option", { name }));
  };

  it("dice dónde está y lo elegido aunque no entren en la primera página, y un 409 conserva el destino", async () => {
    serveFolderOptions();
    serveDetail(() => HttpResponse.json(detail({ id: "f-visitas", name: "Visitas", parentFolderId: "f-area-1", parentName: "Área 01", version: 8 })), "f-visitas");
    const puts = record("put", `${url}/f-visitas/parent`, conflict, () => HttpResponse.json({ version: 9 }));
    const onMoved = vi.fn();
    const { user } = await mount(<MoveFolderDialog folder={visits} onMoved={onMoved} onClose={vi.fn()} />);
    expect(destination()).toHaveAccessibleName("Destino Adentro de «Ventas»");
    expect(button("Mover")).toBeDisabled();
    await search(user, "12", "Adentro de «Área 12»");
    expect(destination()).toHaveAccessibleName("Destino Adentro de «Área 12»");
    await user.click(button("Mover"));
    expect(await screen.findByRole("alert")).toHaveTextContent(conflictText);

    await reload(user);
    await settled();
    expect(destination()).toHaveAccessibleName("Destino Adentro de «Área 12»");
    await user.click(button("Mover"));
    await waitFor(() => expect(onMoved).toHaveBeenCalledExactlyOnceWith("f-area-12"));
    expect(puts.map(({ body }) => body)).toEqual([{ parentFolderId: "f-area-12", version: 4 }, { parentFolderId: "f-area-12", version: 8 }]);
  });

  it("si se borró el destino lo dice en el campo y deja elegir otro", async () => {
    serveFolderOptions();
    serveDetail(() => HttpResponse.json(detail({ id: "f-visitas", name: "Visitas", parentFolderId: "f-ventas", parentName: "Ventas" })), "f-visitas");
    record("put", `${url}/f-visitas/parent`, () => problem(404, "Forms.Folder.NotFound"), () => HttpResponse.json({ version: 5 }));
    const onMoved = vi.fn();
    const { user } = await mount(<MoveFolderDialog folder={visits} onMoved={onMoved} onClose={vi.fn()} />);
    await choose(user, "Destino", "Adentro de «Área 01»");
    await user.click(button("Mover"));
    await waitFor(() => expect(destination()).toHaveAccessibleDescription("Esa carpeta ya no existe. Elegí otro destino."));
    expect(destination()).toHaveAccessibleName("Destino Adentro de «Ventas»");
    expect(screen.queryByText(conflictText)).not.toBeInTheDocument();

    await choose(user, "Destino", "Al menú, como carpeta propia");
    await user.click(button("Mover"));
    await waitFor(() => expect(onMoved).toHaveBeenCalledExactlyOnceWith(null));
  });
});

describe("«¿Borrar…?»", () => {
  const folder = { id: "f-ventas", name: "Ventas" };

  it("dice lo que incluye, sin ✕ y con el foco en «Cancelar»; si cambió, primero hay que volver a leerlo", async () => {
    let read = detail({ version: 7, subfolderCount: 2, formCount: 3 });
    serveDetail(() => HttpResponse.json(read));
    const versions: (string | null)[] = [];
    server.use(http.delete(`${url}/f-ventas`, ({ request }) => {
      versions.push(new URL(request.url).searchParams.get("version"));
      return versions.length === 1 ? conflict() : new HttpResponse(null, { status: 204 });
    }));
    const onDeleted = vi.fn();
    const { user } = await mount(<DeleteFolderDialog folder={folder} onDeleted={onDeleted} onClose={vi.fn()} />);
    const dialog = screen.getByRole("dialog", { name: "¿Borrar «Ventas»?" });
    expect(await within(dialog).findByText("Los formularios y catálogos se conservan. Se quitan los vínculos a la carpeta.")).toBeVisible();
    await waitFor(() => expect(cardData(dialog)).toEqual([["Subcarpetas", "2"], ["Formularios vinculados", "3"], ["Catálogos vinculados", "0"]]));
    expect(within(dialog).queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
    expect(button("Cancelar")).toHaveFocus();
    expect(await axe(dialog)).toHaveNoViolations();

    read = detail({ version: 9, subfolderCount: 2, formCount: 4 });
    await user.click(button("Borrar carpeta"));
    expect(await screen.findByText("La carpeta cambió. Volvé a leer para ver qué incluye.")).toBeVisible();
    await user.click(button("Borrar carpeta"));
    expect(versions).toEqual(["7"]);

    await reload(user);
    await waitFor(() => expect(cardData(dialog)[1]).toEqual(["Formularios vinculados", "4"]));
    await user.click(button("Borrar carpeta"));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
    expect(versions).toEqual(["7", "9"]);
  });

  it.each([
    ["por una falla", broken, serverFailed],
    ["por un mantenimiento", maintenance, "Algo salió mal"],
  ])("sin saber lo que incluye, %s, no deja borrar: deja reintentar", async (_, answer, reason) => {
    serveDetail(answer);
    const { user } = await mount(<DeleteFolderDialog folder={folder} onClose={vi.fn()} />);
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.getByRole("alert").textContent).toBe(reason);
    expect(screen.queryByRole("button", { name: "Borrar carpeta" })).not.toBeInTheDocument();
    serveDetail(() => HttpResponse.json(detail()));
    await user.click(retry);
    expect(await screen.findByRole("button", { name: "Borrar carpeta" })).toBeEnabled();
  });
});

// El segundo toque puede llegar antes de que la pantalla dibuje «Guardando…»: con otro pedido, el que sobra vuelve con un conflicto falso.
describe("dos toques seguidos en el botón final", () => {
  const folder = detail({ canMove: true });
  const pick = async (user: UserEvent) => { await user.click(await screen.findByRole("checkbox", { name: "Pedido" })); };
  const mark = async (user: UserEvent) => { await user.click(await screen.findByRole("checkbox", { name: "Área 01" })); };
  const visit = { kind: "form", targetId: "f-visita", targetName: "Visita a cliente", canManageFolders: true } as const;
  it.each([
    ["«Crear carpeta»", "Crear carpeta", (user: UserEvent) => user.type(nameField(), "Obras"), () => <FolderFormDialog mode="create" onClose={vi.fn()} />],
    ["«Guardar» al editar", "Guardar", (user: UserEvent) => user.type(nameField(), " interior"), () => <FolderFormDialog mode="edit" folder={folder} onClose={vi.fn()} />],
    ["«Mover»", "Mover", (user: UserEvent) => choose(user, "Destino", "Adentro de «Área 01»"),
      () => <MoveFolderDialog folder={{ ...folder, parentFolderId: null, parentName: null, systemKey: null }} onClose={vi.fn()} />],
    ["«Borrar carpeta»", "Borrar carpeta", async () => { await screen.findByText("Subcarpetas"); }, () => <DeleteFolderDialog folder={folder} onClose={vi.fn()} />],
    ["«Guardar» en los formularios", "Guardar", pick, () => <FolderFormsDialog folder={folder} onClose={vi.fn()} />],
    ["«Guardar» en las carpetas", "Guardar", mark, () => <AssignFoldersDialog {...visit} onClose={vi.fn()} />],
  ])("%s manda un solo pedido", async (_, name, prepare, dialogOf) => {
    serveFolderOptions();
    serveDetail(() => HttpResponse.json(folder));
    const sent: string[] = [];
    server.use(
      http.get(`${url}/f-ventas/forms`, () => HttpResponse.json({ items: [{ id: "f-pedido", name: "Pedido", status: "Published", assigned: false }],
        page: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get(`${formsUrl}/f-visita/folders`, () => HttpResponse.json({ revision: "rev-1", folderIds: [], version: 11 })),
      ...[http.post, http.put, http.delete].map((method) => method(/\/api\/organization\/forms\//, async ({ request }) => {
        sent.push(request.method);
        await new Promise((resolve) => { setTimeout(resolve, 20); });
        return HttpResponse.json({ ...folder, revision: "rev-2", folderIds: [] }, { status: request.method === "POST" ? 201 : 200 });
      })),
    );
    const { user } = await mount(dialogOf());
    await prepare(user);
    const final = button(name);
    await waitFor(() => expect(final).toBeEnabled());
    act(() => { final.click(); final.click(); });
    await waitFor(() => expect(sent).not.toHaveLength(0));
    await act(() => new Promise((resolve) => { setTimeout(resolve, 60); }));
    expect(sent).toHaveLength(1);
  });
});

describe("si al volver a leer la carpeta ya no existe", () => {
  const rename = async (user: UserEvent) => {
    await user.type(nameField(), " interior");
    await user.click(button("Guardar"));
  };
  const move = async (user: UserEvent) => {
    await choose(user, "Destino", "Adentro de «Área 01»");
    await user.click(button("Mover"));
  };
  const mark = async (user: UserEvent) => {
    await user.click(await screen.findByRole("checkbox", { name: "Pedido" }));
    await user.click(button("Guardar"));
  };
  it.each([
    ["editar", rename, (onClose: () => void) => <FolderFormDialog mode="edit" folder={detail()} onClose={onClose} />],
    ["mover", move, (onClose: () => void) => <MoveFolderDialog folder={{ ...detail(), parentFolderId: null, parentName: null, systemKey: null }} onClose={onClose} />],
    ["agregar formularios", mark, (onClose: () => void) => <FolderFormsDialog folder={detail()} onClose={onClose} />],
  ])("%s lo dice y deja solo «Cerrar», sin cerrarse", async (_, change, dialogOf) => {
    serveFolderOptions();
    serveDetail(() => problem(404, "Forms.Folder.NotFound"));
    server.use(
      http.get(`${url}/f-ventas/forms`, () => HttpResponse.json({ items: [{ id: "f-pedido", name: "Pedido", status: "Published", assigned: false }],
        page: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.put(`${url}/f-ventas`, conflict), http.put(`${url}/f-ventas/parent`, conflict), http.put(`${url}/f-ventas/forms`, conflict),
    );
    const onClose = vi.fn();
    const { user } = await mount(dialogOf(onClose));
    await change(user);
    await screen.findByRole("alert");
    await reload(user);
    expect(await screen.findByText("Esta carpeta ya no existe.")).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    const footer = within(screen.getByRole("dialog")).getAllByRole("button").map((item) => item.textContent);
    expect(footer.filter((text) => ["Guardar", "Mover", "Cancelar", "Volver a leer"].includes(text ?? ""))).toEqual([]);
  });
});
