import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { asPhone, cardData } from "@/test/utils/phone";
import type { FormPersonDataRow, FormPersonDataValuesRow } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const path = "/org/datos-de-las-personas";
const peoplePath = `${path}?tab=people`;
const base = "/api/organization/forms/person-data";

/** Quien define los datos, con los permisos de Usuarios que se pidan, sin `formcatalogs.read` (el combo no lo necesita, 111). */
function member(...users: string[]): MeResponse {
  const me = formsMember(["formpersondata.manage"]);
  const others = me.effectivePermissions.organization.filter((permission) => !permission.startsWith("users."));
  return { ...me, effectivePermissions: { ...me.effectivePermissions, organization: [...others, ...users] } };
}
const manager = member("users.read", "users.manage");

const row = (id: string, name: string, key: string, extra: Partial<FormPersonDataRow> = {}): FormPersonDataRow =>
  ({ id, key, name, type: "Text", catalogId: null, catalogName: null, isActive: true, usedBy: [], usedByCount: 0, valueCount: 0, version: 3, ...extra });
// Tablero FRM-Datos-Personas: «Zona», de un catálogo y en uso; «Sucursal», de texto; «Legajo», dado de baja.
const zona = row("d-zona", "Zona", "zona", { type: "Catalog", catalogId: "c-zonas", catalogName: "Zonas", usedBy: ["Visita a cliente"], usedByCount: 1, valueCount: 4 });
const sucursal = row("d-sucursal", "Sucursal", "sucursal", { valueCount: 5 });
const legajo = row("d-legajo", "Legajo", "legajo", { isActive: false });

const value = (label: string) => ({ value: label, label, inactive: false });
const person = (memberId: string, name: string, zone: string | null, branch: string | null): FormPersonDataValuesRow => ({
  memberId, name, roles: [], status: "Active", version: 1,
  values: { ...(zone ? { [zona.id]: value(zone) } : {}), ...(branch ? { [sucursal.id]: value(branch) } : {}) },
});
const people = [
  person("m-juan", "Juan Gómez", "Centro", "Casa central"),
  person("m-lucia", "Lucía Fernández", "Centro", "Casa central"),
  person("m-martin", "Martín Paz", "Sur", "Casa central"),
  person("m-paula", "Paula Méndez", "Norte", "Planta Norte"),
  person("m-sofia", "Sofía Herrera", null, null),
  person("m-tomas", "Tomás Acosta", null, "Planta Norte"),
];
const catalogs = [
  { id: "c-motivos", name: "Motivos de visita", optionsCount: 3 },
  { id: "c-productos", name: "Productos", optionsCount: 10 },
  { id: "c-recargo", name: "Recargo por zona", optionsCount: 6 },
  { id: "c-tipos", name: "Tipos de producto", optionsCount: 12 },
  { id: "c-zonas", name: "Zonas", optionsCount: 6 },
];
const paged = <T,>(items: readonly T[], totalCount = items.length) =>
  ({ items, page: 1, pageSize: 10, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / 10)), hasPrevious: false, hasNext: totalCount > 10 });

let listRequests: URL[] = [];
let valueRequests: URL[] = [];
let catalogRequests: URL[] = [];
function serve({ data = [zona, sucursal, legajo], activeTotal }: { data?: FormPersonDataRow[]; activeTotal?: number } = {}) {
  listRequests = [];
  valueRequests = [];
  catalogRequests = [];
  server.use(
    http.get(base, ({ request }) => {
      const url = new URL(request.url);
      listRequests.push(url);
      if (url.searchParams.get("status") === "Active") {
        const active = data.filter((item) => item.isActive);
        return HttpResponse.json(paged(active, activeTotal ?? active.length));
      }
      return HttpResponse.json(paged(data));
    }),
    http.get(`${base}/values`, ({ request }) => {
      const url = new URL(request.url);
      valueRequests.push(url);
      const search = url.searchParams.get("search")?.toLocaleLowerCase("es");
      return HttpResponse.json(paged(search ? people.filter((item) => item.name.toLocaleLowerCase("es").includes(search)) : people));
    }),
    http.get(`${base}/catalogs`, () => HttpResponse.json(paged(catalogs))),
    http.get("/api/organization/forms/catalogs", ({ request }) => { catalogRequests.push(new URL(request.url)); return HttpResponse.json(paged([])); }),
  );
}

const dataBox = () => screen.getByRole("tabpanel", { name: "Datos" });
const peopleBox = () => screen.getByRole("tabpanel", { name: "Personas" });
const openMenu = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  (await screen.findByRole("button", { name: `Acciones de ${name}` })).focus();
  await user.keyboard("{Enter}");
};
const cellsOf = (container: HTMLElement, name: string) =>
  within(within(container).getByRole("cell", { name }).closest("tr")!).getAllByRole("cell").map((cell) => cell.textContent);

async function openEdit(user: ReturnType<typeof userEvent.setup>, name: string) {
  await openMenu(user, name);
  await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
}
beforeAll(async () => { await import("./PersonDataPage"); });
beforeEach(() => {
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("Datos de las personas", () => {
  it("«Datos» es una lista de dato y tipo, con «De baja» escrito, y lo demás se lee en la ficha", async () => {
    serve();
    const { container, user } = mountForms(manager, path);

    expect(await screen.findByRole("heading", { level: 1, name: "Datos de las personas" })).toBeVisible();
    expect(await screen.findByText("2 datos activos")).toBeVisible();
    const zone = await within(dataBox()).findByRole("button", { name: "Zona" });
    expect(within(dataBox()).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Dato", "Tipo", "Acciones"]);
    expect(zone).toHaveAccessibleDescription("Activo");
    expect(zone.closest("tr")).toHaveTextContent("De un catálogo");
    expect(within(dataBox()).getByRole("button", { name: "Legajo" })).toHaveAccessibleDescription("De baja");
    // Sin la pestaña abierta no se piden los valores de las personas.
    expect(valueRequests).toHaveLength(0);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(zone);
    const detail = await screen.findByRole("dialog", { name: "Detalle del dato" });
    await within(detail).findByText("Visita a cliente");
    expect(cardData(detail)).toEqual([["Dato", "Zona"], ["Clave", "zona"], ["Tipo", "De un catálogo"], ["Catálogo", "Zonas"], ["Lo usan", "Visita a cliente"], ["Estado", "Activo"]]);
    await user.click(within(detail).getByText("Cerrar", { selector: "button" }));
    expect(zone).toHaveFocus();
  });

  it("«Personas» es una tabla con una columna por dato activo, y la banda da su resumen; la pestaña queda en la dirección", async () => {
    serve();
    const { container, router, user } = mountForms(manager, path);
    await user.click(await screen.findByRole("tab", { name: "Personas" }));
    expect(router.state.location.search).toBe("?tab=people");
    // Precisión 8: «6 personas · 2 sin Zona», del total sin búsqueda y de lo que tiene cada dato de un catálogo.
    expect(await screen.findByText("6 personas · 2 sin Zona")).toBeVisible();
    await within(peopleBox()).findByRole("cell", { name: "Sofía Herrera" });
    expect(within(peopleBox()).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Persona↑", "Zona", "Sucursal", "Acciones"]);
    expect(cellsOf(peopleBox(), "Juan Gómez")).toEqual(["Juan Gómez", "Centro", "Casa central", ""]);
    expect(cellsOf(peopleBox(), "Sofía Herrera")).toEqual(["Sofía Herrera", "—", "—", ""]);
    expect(valueRequests.at(-1)?.searchParams.get("sort")).toBe("name");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("busca un dato en el servidor, sin confundir «ninguno coincide» con «todavía no hay datos»", async () => {
    serve();
    server.use(http.get(base, ({ request }) => {
      const url = new URL(request.url);
      listRequests.push(url);
      return HttpResponse.json(paged(url.searchParams.has("search") ? [] : [zona]));
    }));
    const { router, user } = mountForms(manager, path);
    await user.type(await screen.findByRole("searchbox", { name: "Buscar dato" }), "zzz");
    expect(await screen.findByText("Ningún dato coincide con la búsqueda.")).toBeVisible();
    expect(router.state.location.search).toContain("datos.search=zzz");
    expect(screen.getByRole("searchbox", { name: "Buscar dato" })).toHaveValue("zzz");
  });

  it("«Dar de baja» confirma y manda lo guardado con su versión; en uso, queda apagada con su motivo", async () => {
    serve();
    const puts: unknown[] = [];
    server.use(http.put(`${base}/d-sucursal`, async ({ request }) => { puts.push(await request.json()); return HttpResponse.json({ version: 4 }); }));
    const { user } = mountForms(manager, path);
    await openMenu(user, "Zona");
    const blocked = await screen.findByRole("menuitem", { name: "Dar de baja" });
    expect(blocked).toHaveAttribute("aria-disabled", "true");
    expect(blocked).toHaveAccessibleDescription(/^Se usa en 1 formulario\./u);
    await user.keyboard("{Escape}");

    await openMenu(user, "Sucursal");
    expect(screen.queryByRole("menuitem", { name: "Reactivar" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja «Sucursal»?" });
    expect(puts).toEqual([]);
    await user.click(within(confirm).getByRole("button", { name: "Dar de baja" }));
    expect(await screen.findByText("Dimos de baja «Sucursal».")).toBeVisible();
    expect(puts).toEqual([{ name: "Sucursal", type: "Text", catalogId: null, isActive: false, version: 3, confirmValueRemoval: false }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("«Reactivar» va directo; si otra persona lo cambió, lo dice y vuelve a leer la lista; con el tope, queda apagada", async () => {
    serve();
    server.use(http.put(`${base}/d-legajo`, () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", detail: "Otra persona lo cambió." }, { status: 409 })));
    const first = mountForms(manager, path);
    await openMenu(first.user, "Legajo");
    const before = listRequests.length;
    await first.user.click(await screen.findByRole("menuitem", { name: "Reactivar" }));
    expect(await screen.findByText("Otra persona lo cambió.")).toBeVisible();
    await waitFor(() => expect(listRequests.length).toBeGreaterThan(before));
    first.unmount();

    serve({ activeTotal: 20 });
    const second = mountForms(manager, path);
    await waitFor(() => expect(screen.getByRole("button", { name: "Agregar dato" })).toHaveAttribute("aria-disabled", "true"));
    await openMenu(second.user, "Legajo");
    expect(await screen.findByRole("menuitem", { name: "Reactivar" })).toHaveAccessibleDescription("Llegó a 20 datos, el máximo de una organización.");
  });

  it("las dos listas ordenan, también por lo que se lee en la ficha, y «Personas» por un dato con `sortAttributeId` (264)", async () => {
    serve();
    const { router, user } = mountForms(manager, path);
    await within(await screen.findByRole("tabpanel", { name: "Datos" })).findByRole("button", { name: "Legajo" });

    // «Datos» guarda su orden en la dirección con su prefijo, aparte del de «Personas».
    await user.click(within(within(dataBox()).getByRole("columnheader", { name: /Tipo/ })).getByRole("button"));
    await waitFor(() => expect(listRequests.filter((url) => !url.searchParams.has("status")).at(-1)?.searchParams.get("sort")).toBe("type"));
    expect(router.state.location.search).toContain("datos.sort=type");
    await user.click(within(dataBox()).getByRole("button", { name: /^Ordenar por/ }));
    const dataSort = await screen.findByRole("dialog", { name: "Ordenar por" });
    await user.click(within(dataSort).getByRole("button", { name: /^Columna/ }));
    expect(within(await screen.findByRole("listbox", { name: "Columna" })).getAllByRole("option").map((option) => option.textContent))
      .toEqual(["Dato", "Clave", "Tipo", "Catálogo", "Estado"]);
    await user.keyboard("{Escape}");
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("tab", { name: "Personas" }));
    await within(peopleBox()).findByRole("cell", { name: "Juan Gómez" });
    // «Personas» por «Zona»: el texto de su opción, con lo vacío al final (lo hace el servidor).
    await user.click(within(within(peopleBox()).getByRole("columnheader", { name: /Zona/ })).getByRole("button"));
    await waitFor(() => expect(valueRequests.at(-1)?.searchParams.get("sort")).toBe("attribute"));
    expect(valueRequests.at(-1)?.searchParams.get("sortAttributeId")).toBe("d-zona");
    expect(router.state.location.search).toContain("sort=d-zona");
    expect(within(peopleBox()).getByRole("button", { name: "Ordenar por: Zona, de la A a la Z" })).toBeVisible();
    await user.click(within(within(peopleBox()).getByRole("columnheader", { name: /Zona/ })).getByRole("button"));
    await waitFor(() => expect(valueRequests.at(-1)?.searchParams.get("sort")).toBe("-attribute"));
    expect(valueRequests.at(-1)?.searchParams.get("sortAttributeId")).toBe("d-zona");
  });

  it("una dirección con un dato que ya no está activo vuelve al orden por la persona, sin pedir su `sortAttributeId`", async () => {
    serve();
    mountForms(manager, `${path}?tab=people&sort=-d-legajo`);
    await within(await screen.findByRole("tabpanel", { name: "Personas" })).findByRole("cell", { name: "Juan Gómez" });
    expect(valueRequests.every((url) => !url.searchParams.has("sortAttributeId"))).toBe(true);
    expect(valueRequests.at(-1)?.searchParams.get("sort")).toBe("name");
  });

  it("buscar personas cuenta las que coinciden, y si ninguna coincide lo dice", async () => {
    serve();
    const { user } = mountForms(manager, peoplePath);
    await within(await screen.findByRole("tabpanel", { name: "Personas" })).findByRole("cell", { name: "Juan Gómez" });
    await user.type(within(peopleBox()).getByRole("searchbox", { name: "Buscar personas" }), "lucía");
    expect(await screen.findByText("1 persona")).toBeVisible();
    expect(within(peopleBox()).getByRole("cell", { name: "Lucía Fernández" })).toBeVisible();
    await user.clear(within(peopleBox()).getByRole("searchbox", { name: "Buscar personas" }));
    await user.type(within(peopleBox()).getByRole("searchbox", { name: "Buscar personas" }), "zzz");
    expect(await within(peopleBox()).findByText("No hay personas para mostrar.")).toBeVisible();
    expect(screen.getByText("0 personas")).toBeVisible();
  });

  it("sin `users.read` una línea lo dice y no pide las personas; sin `users.manage`, una persona no tiene ⋮ para editar", async () => {
    serve();
    const first = mountForms(member(), peoplePath);
    expect(await screen.findByText("Para ver las personas necesitás «Ver usuarios».")).toBeVisible();
    expect(screen.queryByRole("searchbox", { name: "Buscar personas" })).not.toBeInTheDocument();
    expect(valueRequests).toHaveLength(0);
    expect(await axe(first.container)).toHaveNoViolations();
    first.unmount();

    serve();
    mountForms(member("users.read"), peoplePath);
    await within(await screen.findByRole("tabpanel", { name: "Personas" })).findByRole("cell", { name: "Juan Gómez" });
    expect(within(peopleBox()).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Persona↑", "Zona", "Sucursal"]);
    expect(within(peopleBox()).queryByRole("button", { name: /Acciones de/ })).not.toBeInTheDocument();
  });

  it("con `users.manage`, el ⋮ de una persona la edita en su ficha", async () => {
    serve();
    const { router, user } = mountForms(manager, peoplePath);
    await within(await screen.findByRole("tabpanel", { name: "Personas" })).findByRole("cell", { name: "Paula Méndez" });
    within(peopleBox()).getByRole("button", { name: "Acciones de Paula Méndez" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/usuarios/m-paula"));
  });

  it("con el tope de datos activos, «Agregar dato» queda apagado y su motivo lo dice (211)", async () => {
    serve({ activeTotal: 20 });
    const { user } = mountForms(manager, path);
    await within(await screen.findByRole("tabpanel", { name: "Datos" })).findByRole("button", { name: "Zona" });
    // Con el motivo, el botón va dentro de su tooltip: se vuelve a buscar.
    await waitFor(() => expect(screen.getByRole("button", { name: "Agregar dato" })).toHaveAttribute("aria-disabled", "true"));
    const add = screen.getByRole("button", { name: "Agregar dato" });
    expect(add).toHaveAccessibleDescription("Llegó a 20 datos, el máximo de una organización.");
    await user.click(add);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Llegó a 20 datos, el máximo de una organización.");
    expect(screen.queryByRole("dialog", { name: "Agregar dato" })).not.toBeInTheDocument();
  });

  it("agrega un dato de un catálogo sin `formcatalogs.read`: el tipo en la pieza, la clave sigue al nombre y el combo lee la fuente propia", async () => {
    serve();
    const posts: { body: unknown; key: string | null }[] = [];
    server.use(http.post(base, async ({ request }) => {
      posts.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
      return HttpResponse.json(row("d-region", "Región norte", "region_norte", { type: "Catalog", catalogId: "c-zonas", catalogName: "Zonas" }), { status: 201 });
    }));
    const { user } = mountForms(manager, path);
    await user.click(await screen.findByRole("button", { name: "Agregar dato" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar dato" });
    // De tres a cinco campos: el ancho normal de 560 (tablero FRM-Datos-Personas; el de 420 es para uno o dos campos).
    expect(dialog).toHaveClass("md:max-w-140");
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Región norte");
    expect(within(dialog).getByRole("textbox", { name: "Clave" })).toHaveValue("region_norte");

    // 262: el tipo se elige en la pieza, con «Texto» y «De un catálogo».
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") }));
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["Texto", "De un catálogo"]);
    await user.keyboard("{Escape}");
    await choose(user, "Catálogo", /^Zonas/);
    expect(catalogRequests).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Agregar dato" })).not.toBeInTheDocument());
    expect(posts).toEqual([{ body: { name: "Región norte", key: "region_norte", type: "Catalog", catalogId: "c-zonas" }, key: expect.any(String) }]);
  });

  it("un dato en uso deja grisados el tipo, el catálogo y «Dato activo», y dice qué formularios lo usan", async () => {
    serve();
    const { user } = mountForms(manager, path);
    await openEdit(user, "Zona");
    const dialog = await screen.findByRole("dialog", { name: "Editar dato" });
    expect(dialog).toHaveClass("md:max-w-140");
    expect(within(dialog).getByRole("button", { name: pickerName("Tipo") })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: pickerName("Catálogo") })).toBeDisabled();
    expect(within(dialog).getByRole("checkbox", { name: "Dato activo" })).toBeDisabled();
    expect(within(dialog).getByText("Se usa en estos formularios. Mientras se use, no se puede cambiar su tipo o catálogo ni darlo de baja.")).toBeVisible();
    expect(within(dialog).getByRole("listitem")).toHaveTextContent("Visita a cliente");
    // La clave guardada no cambia: con su candado.
    expect(within(dialog).getByRole("textbox", { name: "Clave" })).toHaveAttribute("readonly");
    expect(within(dialog).getByRole("img", { name: "No cambia: el dato ya está guardado" })).toBeInTheDocument();
  });

  it("cambiar el tipo de un dato con valores pide confirmar el borrado de los valores", async () => {
    const free = { ...zona, usedBy: [], usedByCount: 0 };
    serve({ data: [free, sucursal] });
    const puts: unknown[] = [];
    server.use(http.put(`${base}/d-zona`, async ({ request }) => {
      const body = await request.json() as { confirmValueRemoval?: boolean };
      puts.push(body);
      if (!body.confirmValueRemoval) {
        return HttpResponse.json({ status: 400, code: "Forms.PersonData.ValueRemovalNotConfirmed", detail: "Confirmá que se borran los valores de 4 personas.",
          count: 4, errors: { type: ["Confirmá que se borran los valores de 4 personas."] } }, { status: 400 });
      }
      return HttpResponse.json({ version: 4 });
    }));
    const user = userEvent.setup();
    mountForms(manager, path);
    await openEdit(user, "Zona");
    const dialog = await screen.findByRole("dialog", { name: "Editar dato" });
    expect(within(dialog).queryByRole("checkbox", { name: /borrar los valores/ })).not.toBeInTheDocument();

    await choose(user, "Tipo", "Texto");
    const confirm = within(dialog).getByRole("checkbox", { name: "Sí, cambiar el dato y borrar los valores de 4 personas" });
    expect(confirm).not.toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    expect(await within(dialog).findByText("Confirmá que se borran los valores de 4 personas.")).toBeVisible();

    await user.click(confirm);
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Editar dato" })).not.toBeInTheDocument());
    expect(puts.at(-1)).toEqual({ name: "Zona", type: "Text", catalogId: null, isActive: true, version: 3, confirmValueRemoval: true });
  });

  it("sin datos lo dice, sin la tabla de personas; si no carga, «Reintentar»", async () => {
    serve({ data: [] });
    const first = mountForms(manager, path);
    expect(await within(await screen.findByRole("tabpanel", { name: "Datos" })).findByText("Todavía no hay datos.")).toBeVisible();
    await first.user.click(screen.getByRole("tab", { name: "Personas" }));
    expect(within(peopleBox()).getByText("Todavía no hay datos.")).toBeVisible();
    expect(screen.queryByRole("searchbox", { name: "Buscar personas" })).not.toBeInTheDocument();
    first.unmount();

    server.use(http.get(base, () => HttpResponse.json({ status: 500, code: "General.Unexpected", detail: "Algo salió mal." }, { status: 500 })));
    mountForms(manager, path);
    expect(await screen.findByText("No pudimos cargar los datos.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeVisible();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("a 390 px, un dato es una fila con su tipo y su ⋮, una persona es una tarjeta, y «Agregar dato» apagado abre su motivo con un toque", async () => {
    const restore = asPhone();
    try {
      serve({ activeTotal: 20 });
      const { container } = mountForms(manager, path);
      expect(await screen.findByRole("tab", { name: "Datos" })).toHaveAttribute("aria-selected", "true");
      const zoneRow = (await screen.findByRole("button", { name: "Zona" })).closest("li")!;
      expect(zoneRow).toHaveTextContent("De un catálogo");
      expect(within(zoneRow).getByRole("button", { name: "Acciones de Zona" })).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();

      const add = screen.getByRole("button", { name: "Agregar dato" });
      await waitFor(() => expect(add).toHaveAttribute("aria-disabled", "true"));
      await userEvent.pointer({ keys: "[TouchA]", target: add });
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Llegó a 20 datos, el máximo de una organización.");
      await userEvent.pointer({ keys: "[TouchA]", target: document.body });

      await userEvent.click(screen.getByRole("tab", { name: "Personas" }));
      const juan = (await screen.findByRole("link", { name: /Juan Gómez/ })).closest("li")!;
      expect(cardData(juan)).toEqual([["Zona", "Centro"], ["Sucursal", "Casa central"]]);
      expect(within(juan).getByRole("link", { name: /Juan Gómez/ })).toHaveAttribute("href", "/org/usuarios/m-juan");
      expect(juan.textContent).not.toContain("·");
      expect(cardData((await screen.findByText("Sofía Herrera")).closest("li")!)).toEqual([["Zona", "—"], ["Sucursal", "—"]]);
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });
});
