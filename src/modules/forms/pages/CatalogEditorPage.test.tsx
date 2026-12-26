import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { catalogFilterCountsQueryKey, catalogQueryKey } from "../api/catalogs";
import type { FormCatalogFieldDetail, FormCatalogItemRow, FormCatalogResponse, UpdateFormCatalogRequest } from "../api/types";
import { formsOwner, formsReader, mountForms, withoutFields } from "../test/support";

const base = "/api/organization/forms/catalogs";
const url = "/org/formularios/catalogos/c-motivos";
const path = `${url}?tab=options`;
const catalog = (extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse => ({
  id: "c-motivos", name: "Motivos de visita", description: "Por qué se visita a un cliente.", source: "Manual", valueType: "Text",
  isActive: true, usable: true, canManage: true, itemCounts: { total: 4, active: 3 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 7, ...withoutFields(), ...extra,
});
const item = (id: string, position: number, text: string, code: string, extra: Partial<FormCatalogItemRow> = {}): FormCatalogItemRow =>
  ({ id, position, text, code, detail: null, value: null, isActive: true, textRepeated: false, fields: {}, ...extra });
// Tablero FRM-Catalogo, «Sin cambios»: cuatro opciones, «Cobranza» dada de baja.
const motivos = [
  item("i-seg", 1, "Seguimiento", "SEG", { detail: "Visita programada a un cliente actual" }),
  item("i-ven", 2, "Venta nueva", "VEN", { detail: "Primera visita a un cliente" }),
  item("i-rec", 3, "Reclamo", "REC", { detail: "Hay un problema para resolver" }),
  item("i-cob", 4, "Cobranza", "COB", { detail: "Cobrar un pago pendiente", isActive: false }),
];
const paged = (items: FormCatalogItemRow[], page = 1, totalCount = items.length) =>
  ({ items, page, pageSize: 10, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / 10)), hasPrevious: page > 1, hasNext: page * 10 < totalCount });

let puts: UpdateFormCatalogRequest[] = [];
function serve({ detail = catalog(), items = motivos, put = () => HttpResponse.json({ version: 8, itemIdentityMap: [] }) }: {
  detail?: FormCatalogResponse; items?: FormCatalogItemRow[] | ((url: URL) => ReturnType<typeof paged>); put?: () => Response;
} = {}) {
  puts = [];
  server.use(
    http.get(`${base}/c-motivos`, () => HttpResponse.json(detail)),
    http.get(`${base}/c-motivos/items`, ({ request }) => HttpResponse.json(typeof items === "function" ? items(new URL(request.url)) : paged(items))),
    http.put(`${base}/c-motivos`, async ({ request }) => { puts.push(await request.json() as UpdateFormCatalogRequest); return put(); }),
  );
}

async function openEditor(me = formsOwner) {
  const mounted = mountForms(me, path);
  await screen.findByRole("textbox", { name: "Texto de Seguimiento" });
  return mounted;
}

/** Las pestañas del catálogo (V4A-Manual): lo que no está abierto sigue montado, escondido. */
const openTab = (user: { click: (element: Element) => Promise<void> }, name: string) => user.click(screen.getByRole("tab", { name }));
const textbox = (name: string) => screen.getByRole("textbox", { name });
/** Los ⋮ (Radix) se abren con el teclado en jsdom, como en RowActions.test. */
async function openMenu(user: { keyboard: (text: string) => Promise<void> }, name: string) {
  screen.getByRole("button", { name }).focus();
  await user.keyboard("{Enter}");
}
async function askForDeletion() {
  const { user, client } = await openEditor();
  await openMenu(user, "Acciones de Motivos de visita");
  await user.click(await screen.findByRole("menuitem", { name: "Borrar catálogo" }));
  return { user, client };
}

it.each([
  ["Used", 7, /ya se usó/i], ["HistoryIncomplete", 7, /historial/i], ["ExternalSource", 7, /externo/i],
  ["PendingProposal", 7, /propuesta/i], [null, 8, /cambió/i],
] as const)("bloquea el borrado con motivo %s y versión %i", async (reason, version, message) => {
  server.use(http.get(base + "/c-motivos/deletion", () => HttpResponse.json({ canDelete: !reason, version, ownOptionCount: 4, reason })));
  await askForDeletion();
  await waitFor(() => expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAccessibleDescription(message));
  expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAttribute("aria-disabled", "true");
});

it("al borrar desde el editor actualiza la lista, los totales y otros catálogos sin releer la ficha ni sus opciones", async () => {
  const url = base + "/c-motivos";
  server.use(http.get(url + "/deletion", () => HttpResponse.json({ canDelete: true, version: 7, ownOptionCount: 4 })));
  const { user, client } = await askForDeletion();
  await screen.findByText(/4 opciones propias/);
  const other = catalogQueryKey("c-otro");
  client.setQueryData(other, catalog({ id: "c-otro" }));
  client.setQueryData(catalogFilterCountsQueryKey, { all: 1, active: 1 });
  const reads: string[] = [];
  const counts = vi.fn(() => HttpResponse.json({ all: 0, active: 0 }));
  const list = vi.fn(() => HttpResponse.json(paged([])));
  server.use(
    http.delete(url + "/deletion", () => new HttpResponse(null, { status: 204 })),
    http.get(url, () => { reads.push("detail"); return new HttpResponse(null, { status: 404 }); }),
    http.get(url + "/items", () => { reads.push("items"); return new HttpResponse(null, { status: 404 }); }),
    http.get(base, list),
    http.get(base + "/filter-counts", counts),
  );
  await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
  await screen.findByRole("heading", { level: 1, name: "Catálogos" });
  await waitFor(() => expect(list).toHaveBeenCalled());
  expect(counts).toHaveBeenCalled();
  expect(client.getQueryState(other)?.isInvalidated).toBe(true);
  expect(reads).toEqual([]);
  expect(client.getQueryState(catalogQueryKey("c-motivos"))?.isInvalidated).toBe(true);
});

it("un primer uso concurrente bloquea el reintento y no revela el nombre de la dependencia", async () => {
  const deleted = vi.fn();
  const url = base + "/c-motivos/deletion";
  server.use(
    http.get(url, () => HttpResponse.json({ canDelete: true, version: 7, ownOptionCount: 4 })),
    http.delete(url, () => {
      deleted();
      return HttpResponse.json({ code: "Forms.Catalog.DeletionBlocked", detail: "Dependencia privada" }, { status: 409 });
    }),
  );
  const { user } = await askForDeletion();
  await screen.findByText(/4 opciones propias/);
  await user.click(screen.getByRole("button", { name: "Borrar catálogo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAccessibleDescription(/ya no se puede borrar/i));
  expect(screen.queryByText(/Dependencia privada/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Borrar catálogo" })).toHaveAttribute("aria-disabled", "true");
  expect(deleted).toHaveBeenCalledTimes(1);
  const reread = vi.fn(() => HttpResponse.json(catalog()));
  server.use(http.get(base + "/c-motivos", reread));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(reread).toHaveBeenCalled());
});

it("no ofrece borrar mientras hay cambios sin guardar", async () => {
  const check = vi.fn();
  server.use(http.get(base + "/c-motivos/deletion", () => { check(); return HttpResponse.json({ canDelete: true, version: 7, ownOptionCount: 4 }); }));
  const { user } = await openEditor();
  await user.type(textbox("Texto de Seguimiento"), " nuevo");
  await openMenu(user, "Acciones de Motivos de visita");
  const remove = await screen.findByRole("menuitem", { name: "Borrar catálogo" });
  expect(remove).toHaveAttribute("aria-disabled", "true");
  await user.click(remove);
  expect(check).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog", { name: /Borrar el catálogo/ })).not.toBeInTheDocument();
});

const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });

beforeAll(async () => { await import("./CatalogEditorPage"); });
beforeEach(() => serve());

describe("CatalogEditorPage (FRM-Catalogo)", () => {
  it("edita un catálogo pendiente sin activarlo y solo lo aprueba con la revisión guardada", async () => {
    const initial = catalog({ isActive: false, usable: false, isProposal: true,
      proposal: { channel: "home", requestedAtUtc: "2026-12-10T13:30:00Z", requestedBy: "Lucía" } });
    let detail = initial;
    const approved = vi.fn();
    serve({ detail: initial, put: () => {
      detail = { ...detail, name: "Motivos corregidos", version: 8 };
      return HttpResponse.json({ version: 8, itemIdentityMap: [] });
    } });
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(detail)),
      http.post(`${base}/c-motivos/approval`, async ({ request }) => {
        approved(await request.json());
        detail = { ...detail, isProposal: undefined, isActive: true, usable: true, version: 9 };
        return HttpResponse.json({ version: 9 });
      }),
    );
    const { user, router } = await openEditor();
    expect(screen.getByText("Por aprobar")).toBeVisible();
    expect(screen.getByText(/La pidió Lucía en el chat del Inicio/)).toBeVisible();
    await openTab(user, "Resumen");
    const name = textbox("Nombre");
    await user.clear(name);
    await user.type(name, "Motivos corregidos");
    const approve = screen.getByRole("button", { name: "Aprobar y activar" });
    expect(approve).toHaveAttribute("aria-disabled", "true");
    await user.click(approve);
    expect(approved).not.toHaveBeenCalled();
    await user.click(saveButton());
    await waitFor(() => expect(puts).toContainEqual(expect.objectContaining({ version: 7, isActive: false })));
    await waitFor(() => expect(screen.getByRole("button", { name: "Aprobar y activar" })).not.toHaveAttribute("aria-disabled", "true"));
    await user.click(screen.getByRole("button", { name: "Aprobar y activar" }));
    await waitFor(() => expect(approved).toHaveBeenCalledExactlyOnceWith({ version: 8 }));
    await waitFor(() => expect(screen.queryByText("Por aprobar")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(url);
  });

  it("si se corta la conexión al aprobar un catálogo propuesto, avisa y permite reintentar", async () => {
    let detail = catalog({ isActive: false, usable: false, isProposal: true,
      proposal: { channel: "home", requestedAtUtc: "2026-12-10T13:30:00Z", requestedBy: "Lucía" } });
    let attempts = 0;
    serve({ detail });
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(detail)),
      http.post(`${base}/c-motivos/approval`, () => {
        attempts++;
        if (attempts === 1) return HttpResponse.error();
        detail = { ...detail, isProposal: undefined, isActive: true, usable: true, version: 8 };
        return HttpResponse.json({ version: 8 });
      }),
    );
    const { user } = await openEditor();
    await openTab(user, "Resumen");
    await user.click(screen.getByRole("button", { name: "Aprobar y activar" }));
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.queryByText("Por aprobar")).not.toBeInTheDocument());
    expect(attempts).toBe(2);
  });

  it("confirma el descarte con la versión leída y lo oculta a quien no puede administrar", async () => {
    const detail = catalog({ isActive: false, usable: false, isProposal: true, canManage: false });
    serve({ detail });
    const { unmount } = mountForms(formsReader, path);
    expect(await screen.findByText("Por aprobar")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Descartar propuesta" })).not.toBeInTheDocument();
    unmount();

    const removed = vi.fn();
    serve({ detail: { ...detail, canManage: true } });
    server.use(http.delete(`${base}/c-motivos`, ({ request }) => {
      removed(new URL(request.url).searchParams.get("version"));
      return new HttpResponse(null, { status: 204 });
    }));
    const { user, router } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Descartar propuesta" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Descartar la propuesta «Motivos de visita»?" });
    expect(removed).not.toHaveBeenCalled();
    await user.click(within(confirm).getByRole("button", { name: "Descartar propuesta" }));
    await waitFor(() => expect(removed).toHaveBeenCalledExactlyOnceWith("7"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/catalogos"));
  });

  it("«Resumen» lleva «El catálogo» y la vista previa, y «Opciones», la tabla editable, sin cambios para guardar y sin problemas de accesibilidad", async () => {
    const { container, user } = await openEditor();
    expect(textbox("Texto de Seguimiento")).toHaveValue("Seguimiento");
    expect(await axe(container)).toHaveNoViolations();
    await openTab(user, "Resumen");
    const catalogSection = screen.getByRole("region", { name: "El catálogo" });
    expect(within(catalogSection).getAllByRole("term").map((term) => term.textContent)).toEqual(["Tipo de valor", "Opciones", "Campos"]);
    expect(within(catalogSection).getAllByRole("definition").map((value) => value.textContent)).toEqual(["Texto", "4", "0"]);
    expect(screen.getByRole("group", { name: "Cómo se elige" })).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("borrar pregunta y deja la opción «Se borra al guardar»; «Restaurar», en el ⋮ de la fila, la devuelve, y ↑ ↓ dicen por qué están apagados", async () => {
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" });
    expect(within(dialog).getByText("Se borra al guardar el catálogo. Hasta entonces se puede restaurar.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Borrar opción" }));
    expect(await screen.findByText("Se borra al guardar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Subir Venta nueva" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByText("Guardá o descartá el borrado pendiente para mover opciones.").length).toBeGreaterThan(0);
    await openMenu(user, "Acciones de Reclamo");
    await user.click(await screen.findByRole("menuitem", { name: /Restaurar/ }));
    expect(screen.queryByText("Se borra al guardar")).not.toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it("una opción nueva se quita sin preguntar y no se puede mover hasta guardarla", async () => {
    const { user } = await openEditor();
    // «Agregar opción» abre el modal de opciones (117); lo escrito queda en la tabla con «Listo».
    await user.click(screen.getByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones nuevas de «Motivos de visita»" });
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Garantía");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    expect(screen.getByRole("button", { name: "Subir Garantía" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("button", { name: "Quitar Garantía" }));
    expect(screen.queryByRole("textbox", { name: "Texto de Garantía" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("mover deja el movimiento pendiente, con «Descartar movimientos»; apaga el 🗑 y «Ordenar por…» con su motivo, y el PUT lleva los movimientos", async () => {
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Bajar Seguimiento" }));
    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByRole("textbox", { name: "Texto de Venta nueva" })).toBeInTheDocument();
    expect(screen.getByText("1 movimiento pendiente. Se aplica al guardar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Borrar Reclamo" })).toHaveAttribute("aria-disabled", "true");
    await openMenu(user, "Más acciones de las opciones");
    expect(await screen.findByRole("menuitem", { name: /Ordenar por…/ })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    // El contrato exige el nombre, la versión e isActive en cada guardado (C3).
    expect(puts[0]).toMatchObject({ version: 7, isActive: true, name: "Motivos de visita", moves: [{ itemId: "i-seg", direction: "Down" }] });
    expect(puts[0].items).toBeUndefined();
  });

  it("«Ordenar por…», abierto desde el ⋮, devuelve el foco a ese botón al cerrar (formularios)", async () => {
    const { user } = await openEditor();
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "Ordenar las opciones" })).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Más acciones de las opciones" })).toHaveFocus();
  });

  it("en la vista previa, las opciones se marcan también con el teclado (accesibilidad)", async () => {
    const { user } = await openEditor();
    await openTab(user, "Resumen");
    const preview = screen.getByRole("group", { name: "Así lo ve quien lo recibe" });
    await user.click(within(preview).getByRole("button", { name: /Elegí una opción/ }));
    within(preview).getByRole("button", { name: "Pregunta" }).focus();
    await user.tab();
    const first = within(preview).getByRole("radio", { name: /^Seguimiento/ });
    expect(first).toHaveFocus();
    await user.keyboard(" ");
    expect(first).toBeChecked();
  });

  it("«Descartar movimientos» vuelve al orden guardado", async () => {
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Bajar Seguimiento" }));
    await user.click(screen.getByRole("button", { name: "Descartar movimientos" }));
    expect(within(screen.getAllByRole("row")[1]).getByRole("textbox", { name: "Texto de Seguimiento" })).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it("«Ordenar por…» elige la columna y el orden en la pieza; queda pendiente con «Cancelar orden» y viaja al guardar", async () => {
    const { user } = await openEditor();
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    const dialog = await screen.findByRole("dialog", { name: "Ordenar las opciones" });
    await choose(user, "Columna", "Código");
    await choose(user, "Orden", "De la Z a la A");
    await user.click(within(dialog).getByRole("button", { name: "Ordenar" }));
    expect(await screen.findByText("Se ordenará por «Código», de la Z a la A, al guardar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Borrar Reclamo" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("button", { name: "Cancelar orden" }));
    expect(screen.queryByText(/Se ordenará por/)).not.toBeInTheDocument();
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "Ordenar las opciones" })).getByRole("button", { name: "Ordenar" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].sort).toEqual({ column: "Text", descending: false });
  });

  it("guardar manda solo la opción que cambió y conserva el lugar: la página, las filas a la vista y el desplazamiento (F7 del traspaso 15)", async () => {
    const many = Array.from({ length: 12 }, (_, index) => item(`i-${index + 1}`, index + 1, `Opción ${index + 1}`, `O${index + 1}`));
    serve({ items: (url) => { const page = Number(url.searchParams.get("page") ?? "1"); return paged(many.slice((page - 1) * 10, page * 10), page, many.length); } });
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    const { user } = mountForms(formsOwner, path);
    await screen.findByRole("textbox", { name: "Texto de Opción 1" });
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    const field = await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.clear(field);
    await user.type(field, "Opción once");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items).toEqual([{ itemId: "i-11", code: "O11", text: "Opción once", detail: null, value: null, isActive: true }]);
    expect(await screen.findByText("Guardamos el catálogo.")).toBeInTheDocument();
    // Sigue en la página 2, con sus filas a la vista: la tabla no se vació mientras se releía.
    expect(screen.getByRole("textbox", { name: "Texto de Opción 12" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Texto de Opción 1" })).not.toBeInTheDocument();
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });

  it("lo cambiado en otra página viaja al guardar, y su rechazo se ve en esa opción, aunque se guarde desde otra página", async () => {
    const many = Array.from({ length: 12 }, (_, index) => item(`i-${index + 1}`, index + 1, `Opción ${index + 1}`, `O${index + 1}`));
    serve({
      items: (url) => { const page = Number(url.searchParams.get("page") ?? "1"); return paged(many.slice((page - 1) * 10, page * 10), page, many.length); },
      put: () => puts.length === 1
        ? HttpResponse.json({ code: "Forms.Catalog.DuplicateCode", status: 409, title: "Conflict", errors: { "items.1.code": ["Ya hay otra opción con ese código."] } }, { status: 409 })
        : HttpResponse.json({ version: 8, itemIdentityMap: [] }),
    });
    const { user } = mountForms(formsOwner, path);
    const first = await screen.findByRole("textbox", { name: "Código de Opción 1" });
    await user.clear(first);
    await user.paste("O99");
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    const field = await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.clear(field);
    await user.paste("Opción once");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    // La de la página a la vista va primero; la de la página 1, después.
    expect(puts[0].items?.map((input) => input.itemId)).toEqual(["i-11", "i-1"]);
    expect(puts[0].items?.[1]).toMatchObject({ itemId: "i-1", code: "O99", text: "Opción 1" });
    // El rechazo de la de la página 1 se ve en ella: el modal de opciones se abre en la que tiene el problema (117).
    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Motivos de visita»" });
    expect(within(dialog).getByText("11–12 de 12")).toBeInTheDocument();
    expect(within(dialog).getByText("Ya hay otra opción con ese código.")).toBeInTheDocument();
  });

  function serveSearchablePages() {
    let many = Array.from({ length: 12 }, (_, index) => item(`i-${index + 1}`, index + 1, `Opción ${index + 1}`, `O${index + 1}`));
    serve({
      items: (url) => {
        const page = Number(url.searchParams.get("page") ?? "1");
        const search = url.searchParams.get("search")?.toLocaleLowerCase();
        const found = search ? many.filter((row) => row.text.toLocaleLowerCase().includes(search)) : many;
        return paged(found.slice((page - 1) * 10, page * 10), page, found.length);
      },
      // Lo guardado queda en el servidor: una relectura ya trae lo nuevo.
      put: () => {
        const sent = puts[puts.length - 1].items ?? [];
        many = many.map((row) => {
          const input = sent.find((candidate) => candidate.itemId === row.id);
          return input ? { ...row, code: input.code ?? row.code, text: input.text ?? row.text } : row;
        });
        return HttpResponse.json({ version: 8, itemIdentityMap: [] });
      },
    });
  }

  it("lo cambiado en dos páginas y antes de buscar sigue a la vista y viaja junto al guardar (T09-01)", async () => {
    serveSearchablePages();
    const { user } = mountForms(formsOwner, path);
    const first = await screen.findByRole("textbox", { name: "Código de Opción 1" });
    await user.clear(first);
    await user.paste("O99");
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    const field = await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.clear(field);
    await user.paste("Opción once");
    const search = screen.getByRole("searchbox", { name: "Buscar opción" });
    await user.click(search);
    await user.paste("Opción 5");
    await screen.findByRole("textbox", { name: "Texto de Opción 5" });
    // La búsqueda no las trae, pero las dos cambiadas siguen a la vista.
    expect(textbox("Código de Opción 1")).toHaveValue("O99");
    expect(textbox("Texto de Opción once")).toHaveValue("Opción once");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items).toEqual([
      { itemId: "i-1", code: "O99", text: "Opción 1", detail: null, value: null, isActive: true },
      { itemId: "i-11", code: "O11", text: "Opción once", detail: null, value: null, isActive: true },
    ]);
    expect(await screen.findByText("Guardamos el catálogo.")).toBeInTheDocument();
  });

  it("después de guardar cambios en dos páginas, cada opción se ve enseguida en su página con su valor nuevo (T09-01)", async () => {
    serveSearchablePages();
    const { user } = mountForms(formsOwner, path);
    const first = await screen.findByRole("textbox", { name: "Código de Opción 1" });
    await user.clear(first);
    await user.paste("O99");
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    const field = await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.clear(field);
    await user.paste("Opción once");
    await user.click(saveButton());
    expect(await screen.findByText("Guardamos el catálogo.")).toBeInTheDocument();
    expect(textbox("Texto de Opción once")).toHaveValue("Opción once");
    expect(screen.queryByRole("textbox", { name: "Texto de Opción 11" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Página anterior|Anterior/ }));
    expect(await screen.findByRole("textbox", { name: "Código de Opción 1" })).toHaveValue("O99");
  });

  it("después de guardar durante una búsqueda, al limpiarla la página conserva el valor nuevo sin pasar por el viejo (T09-01)", async () => {
    serveSearchablePages();
    const { user } = mountForms(formsOwner, path);
    const first = await screen.findByRole("textbox", { name: "Código de Opción 1" });
    await user.clear(first);
    await user.paste("O99");
    const search = screen.getByRole("searchbox", { name: "Buscar opción" });
    await user.click(search);
    await user.paste("Opción 5");
    await screen.findByRole("textbox", { name: "Texto de Opción 5" });
    await user.click(saveButton());
    expect(await screen.findByText("Guardamos el catálogo.")).toBeInTheDocument();
    await user.clear(search);
    expect(await screen.findByRole("textbox", { name: "Código de Opción 1" })).toHaveValue("O99");
  });

  it("si algo usa la opción que se borra, se dice qué: con dos motivos de `uses`, se ve el primero", async () => {
    serve({ put: () => HttpResponse.json({
      code: "Forms.Catalog.ItemInUse", status: 409, title: "Conflict", errors: { "deleteItems[0]": ["No se puede borrar porque se usa. Podés darla de baja."] },
      uses: ["FormQuestion", "AssistantDraft"],
    }, { status: 409 }) });
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
    await user.click(await screen.findByRole("button", { name: "Borrar opción" }));
    await user.click(saveButton());
    // El modal de opciones se abre en la que tiene el problema (117).
    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Motivos de visita»" });
    expect(within(dialog).getByText("No se puede borrar porque se usa. Podés darla de baja. FormQuestion")).toBeInTheDocument();
    expect(screen.queryByText(/AssistantDraft/)).not.toBeInTheDocument();
  });

  it("«Reactivar», en el ⋮ de una dada de baja, la vuelve a activar", async () => {
    const { user } = await openEditor();
    expect(screen.getByRole("checkbox", { name: "Activa: Cobranza" })).not.toBeChecked();
    await openMenu(user, "Acciones de Cobranza");
    await user.click(await screen.findByRole("menuitem", { name: /Reactivar/ }));
    expect(screen.getByRole("checkbox", { name: "Activa: Cobranza" })).toBeChecked();
    expect(saveButton()).toBeEnabled();
  });

  it("en un catálogo decimal, «1.500» en el valor da numberAmbiguous y uno de 18 dígitos llega entero (207 y C6)", async () => {
    serve({ detail: catalog({ name: "Recargo por zona", valueType: "DecimalNumber" }), items: [item("i-cap", 1, "Capital", "CAP", { value: "2500.00" })] });
    const { user } = mountForms(formsOwner, path);
    const value = await screen.findByRole("textbox", { name: "Valor de Capital" });
    expect(value).toHaveValue("2.500,00");
    await user.clear(value);
    await user.type(value, "1.500");
    // Antes de intentar guardar, nada va en rojo (formularios, decisión del 2026-10-24).
    const ambiguous = "Se puede leer de dos maneras: escribilo sin separador de miles, como 1500 o 1500,5.";
    expect(screen.queryByText(ambiguous)).not.toBeInTheDocument();
    expect(value).not.toHaveAttribute("aria-invalid");
    await user.click(saveButton());
    expect(puts).toHaveLength(0);
    // El modal de opciones se abre en la que tiene el problema (117), con su error, y ahí se corrige.
    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Recargo por zona»" });
    expect(within(dialog).getByText(ambiguous)).toBeInTheDocument();
    const modalValue = within(dialog).getByRole("textbox", { name: "Valor (decimal)" });
    expect(modalValue).toHaveValue("1.500");
    await user.clear(modalValue);
    await user.type(modalValue, "123456789012345678");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items?.[0].value).toBe("123456789012345678");
  });

  it("si otra persona guardó, la revisión lado a lado; «Seguir editando» conserva lo escrito", async () => {
    let calls = 0;
    serve({ put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog(calls++ === 0 ? {} : { modifiedBy: "Laura Ríos", version: 8, itemCounts: { total: 5, active: 4 } }))));
    const { user } = await openEditor();
    const field = textbox("Texto de Seguimiento");
    await user.clear(field);
    await user.type(field, "Seguimiento programado");
    await user.click(saveButton());
    const dialog = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    expect(within(dialog).getByText("Laura Ríos lo guardó mientras lo editabas. Tus cambios se conservan hasta que elijas.")).toBeInTheDocument();
    // O15: «Qué cambió», el dato una vez y cada versión en su columna, solo lo distinto: la opción que cambió y las cantidades.
    const changes = within(dialog).getAllByRole("listitem").map((row) => row.textContent);
    expect(changes).toEqual([
      "Opción 1 · TextoTus cambios: Seguimiento programadoLo guardado ahora: Seguimiento",
      "OpcionesTus cambios: 4 · 3 activasLo guardado ahora: 5 · 4 activas",
    ]);
    await user.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    expect(field).toHaveValue("Seguimiento programado");
    // Otro 409 vuelve a leer lo guardado ahora: la revisión no muestra la lectura anterior.
    const reads = calls;
    await user.click(saveButton());
    expect(await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" })).toBeVisible();
    await waitFor(() => expect(calls).toBe(reads + 1));
  });

  it("«Dar de baja», en el ⋮ de la banda, pregunta y manda el mismo PUT: la versión, el nombre, lo pendiente e isActive", async () => {
    const { user } = await openEditor();
    const field = textbox("Texto de Seguimiento");
    // Pegado y no tipeado letra por letra: cada test entra en 5 s (tests).
    await user.clear(field);
    await user.paste("Seguimiento programado");
    await openMenu(user, "Acciones de Motivos de visita");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    const dialog = await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" });
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja" }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toMatchObject({
      version: 7, isActive: false, name: "Motivos de visita", description: "Por qué se visita a un cliente.",
      items: [{ itemId: "i-seg", text: "Seguimiento programado" }],
    });
    expect(await screen.findByText("Dimos de baja el catálogo.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("si otra persona guardó, «Dar de baja» abre la revisión lado a lado y «Ver lo nuevo» se lleva el 409", async () => {
    let calls = 0;
    serve({ put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog(calls++ === 0 ? {} : { modifiedBy: "Laura Ríos", version: 8 }))));
    const { user } = await openEditor();
    await openMenu(user, "Acciones de Motivos de visita");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" })).getByRole("button", { name: "Dar de baja" }));
    const review = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await user.click(within(review).getByRole("button", { name: "Ver lo nuevo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
  });

  it("si otra persona guardó al dar de baja, «Seguir editando» cierra la revisión sin dejar el cartel del 409 y conserva lo escrito", async () => {
    let calls = 0;
    serve({ put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog(calls++ === 0 ? {} : { modifiedBy: "Laura Ríos", version: 8 }))));
    const { user } = await openEditor();
    const field = textbox("Texto de Seguimiento");
    await user.clear(field);
    await user.paste("Seguimiento programado");
    await openMenu(user, "Acciones de Motivos de visita");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" })).getByRole("button", { name: "Dar de baja" }));
    const review = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await user.click(within(review).getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
    expect(field).toHaveValue("Seguimiento programado");
  });

  it("con solo formcatalogs.read: la tabla de lectura, sin casillas ni guardar, con Exportar", async () => {
    serve({ detail: catalog({ canManage: false }) });
    mountForms(formsReader, path);
    // «Seguimiento» también es «Por ejemplo» de «En WhatsApp» (E13).
    expect((await screen.findAllByText("Seguimiento")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Texto de Seguimiento" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agregar opción" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar" })).toBeInTheDocument();
    expect(screen.getByText("De baja")).toBeInTheDocument();
  });
});

describe("CatalogEditorPage: un catálogo nuevo", () => {
  it("cambiar el tipo o el origen con opciones cargadas pregunta antes, con lo que se va (162), y «Cambiar» las quita", async () => {
    const { user } = mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    await user.click(await screen.findByRole("button", { name: "Agregar opción" }));
    const options = await screen.findByRole("dialog", { name: "Opciones nuevas" });
    await user.type(within(options).getByRole("textbox", { name: "Texto" }), "Garantía");
    await user.click(within(options).getByRole("button", { name: "Listo" }));
    expect(screen.getByRole("textbox", { name: "Texto de Garantía" })).toBeInTheDocument();
    await choose(user, "Tipo de valor", "Número entero");
    let dialog = await screen.findByRole("dialog", { name: "¿Cambiar a Número entero?" });
    expect(dialog).toHaveTextContent("Se quita la opción cargada.");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: pickerName("Tipo de valor") })).toHaveAccessibleName(/Texto/);
    expect(screen.getByRole("textbox", { name: "Texto de Garantía" })).toBeInTheDocument();
    await choose(user, "De dónde salen las opciones", /De los miembros/);
    dialog = await screen.findByRole("dialog", { name: "¿Cambiar a De los miembros?" });
    await user.click(within(dialog).getByRole("button", { name: "Cambiar" }));
    await choose(user, "De dónde salen las opciones", /Escritas a mano/);
    expect(screen.queryByRole("textbox", { name: "Texto de Garantía" })).not.toBeInTheDocument();
  });
});

describe("CatalogEditorPage: crear (idempotencia)", () => {
  it("si «Crear catálogo» falla, el reintento manda la misma Idempotency-Key y el catálogo se crea una vez", async () => {
    const keys: (string | null)[] = [];
    server.use(http.post(base, ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ catalog: catalog(), itemIdentityMap: [] }, { status: 201 });
    }));
    const { user, router } = mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    await user.type(await screen.findByRole("textbox", { name: /^Nombre/ }), "Motivos de visita");
    await user.click(screen.getByRole("button", { name: "Crear catálogo" }));
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Crear catálogo" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(url));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  it("si «Crear catálogo» recibe un 400, el pedido corregido sale con otra Idempotency-Key", async () => {
    const keys: (string | null)[] = [];
    server.use(http.post(base, ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return keys.length === 1
        ? HttpResponse.json({ code: "General.Validation", status: 400, title: "Bad Request", errors: { name: ["Ya hay un catálogo con ese nombre."] } }, { status: 400 })
        : HttpResponse.json({ catalog: catalog(), itemIdentityMap: [] }, { status: 201 });
    }));
    const { user, router } = mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    await user.click(await screen.findByRole("textbox", { name: /^Nombre/ }));
    await user.paste("Motivos");
    await user.click(screen.getByRole("button", { name: "Crear catálogo" }));
    expect(await screen.findByText("Ya hay un catálogo con ese nombre.")).toBeVisible();
    await user.click(screen.getByRole("textbox", { name: /^Nombre/ }));
    await user.paste(" de visita");
    await user.click(screen.getByRole("button", { name: "Crear catálogo" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(url));
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });
});

describe("CatalogEditorPage: los errores (errores.md)", () => {
  it("si el servidor rechaza «Exportar», lo dice en un aviso con su motivo", async () => {
    server.use(http.get(`${base}/c-motivos/export`, () => HttpResponse.json(
      { code: "Security.Forbidden", status: 403, title: "Forbidden", detail: "No tenés permiso para exportar este catálogo." }, { status: 403 })));
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    expect(await screen.findByText("No tenés permiso para exportar este catálogo.")).toBeVisible();
  });

  it("si «Exportar» o «Descargar la plantilla» responden 500, avisan el error sin fallar en silencio", async () => {
    server.use(
      http.get(`${base}/c-motivos/export`, () => HttpResponse.json({ status: 500, title: "Server Error" }, { status: 500 })),
      http.get(`${base}/template`, () => HttpResponse.json({ status: 500, title: "Server Error" }, { status: 500 })),
    );
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Exportar" }));
    expect(await screen.findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Descargar la plantilla/ }));
    await waitFor(() => expect(screen.getAllByText("Algo salió mal. Probá de nuevo en un rato.").length).toBeGreaterThanOrEqual(2));
  });

  it("si se corta la red al guardar, «Reintentar» del aviso termina el guardado: «Guardamos el catálogo.» y el siguiente va con la versión nueva", async () => {
    serve({ put: () => puts.length === 1 ? HttpResponse.error() : HttpResponse.json({ version: puts.length === 2 ? 8 : 9, itemIdentityMap: [] }) });
    const { user } = await openEditor();
    const field = textbox("Texto de Seguimiento");
    // Pegado y no tipeado letra por letra: cada test entra en 5 s (tests).
    await user.clear(field);
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();
    // El borrador queda limpio.
    await waitFor(() => expect(saveButton()).toBeDisabled());
    const again = textbox("Texto de Seguimiento");
    await user.clear(again);
    await user.paste("Seguimiento mensual");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(3));
    expect(puts.map((put) => put.version)).toEqual([7, 7, 8]);
  });

  it("si después de un 409 lo guardado ahora no se puede leer, el 409 se ve en su cartel, con «Ver lo nuevo» y «Seguir editando»", async () => {
    let reads = 0;
    serve({ put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    server.use(http.get(`${base}/c-motivos`, () => reads++ === 0 ? HttpResponse.json(catalog()) : HttpResponse.error()));
    const { user } = await openEditor();
    const field = textbox("Texto de Seguimiento");
    // Pegado y no tipeado letra por letra: cada test entra en 5 s (tests).
    await user.clear(field);
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ver lo nuevo" })).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "Otra persona guardó el catálogo" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
    expect(field).toHaveValue("Seguimiento programado");
  });

  it("sin permiso, la ficha es la pantalla de permiso: su consulta bloquea la vista", async () => {
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json({ code: "Auth.Forbidden", status: 403, title: "Forbidden" }, { status: 403 })));
    mountForms(formsOwner, path);
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Catálogos" })).toBeVisible();
  });

  it("un catálogo que no existe es la pantalla de no encontrado, sin otro aviso abajo", async () => {
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json({ code: "Forms.Catalog.NotFound", status: 404, title: "Not Found", detail: "No existe ese catálogo." }, { status: 404 })));
    mountForms(formsOwner, path);
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
    expect(screen.queryByText("No existe ese catálogo.")).not.toBeInTheDocument();
  });

  it("las opciones que no cargan se dicen una vez, en su lugar, con «Reintentar»", async () => {
    let reads = 0;
    server.use(http.get(`${base}/c-motivos/items`, () => reads++ === 0
      ? HttpResponse.json({ status: 500, title: "Server Error" }, { status: 500 }) : HttpResponse.json(paged(motivos))));
    const { user } = mountForms(formsOwner, path);
    expect(await screen.findByText("No pudimos cargar las opciones.")).toBeVisible();
    expect(screen.getAllByText("Algo salió mal. Probá de nuevo en un rato.")).toHaveLength(1);
    expect(screen.queryByText("Todavía no hay opciones.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("textbox", { name: "Texto de Seguimiento" })).toHaveValue("Seguimiento");
  });

  it("«Descartar» queda habilitado sin cambios y el nombre y la descripción llevan el tope del contrato", async () => {
    const { user } = await openEditor();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeEnabled();
    expect(saveButton()).toBeDisabled();
    await openTab(user, "Resumen");
    expect(screen.getByRole("textbox", { name: /^Nombre/ })).toHaveAttribute("maxLength", "60");
    expect(screen.getByRole("textbox", { name: /^Descripción/ })).toHaveAttribute("maxLength", "300");
    expect(screen.getByRole("textbox", { name: /^Descripción/ })).not.toHaveAttribute("placeholder");
  });
});

describe("CatalogEditorPage, la banda y lo que la rodea (FRM-Catalogo y M-FRM-Catalogo, verificación de la E12)", () => {
  it("al crear uno, las migas terminan en «Nuevo catálogo»", async () => {
    mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Inicio/Gestión de formularios/Catálogos/Nuevo catálogo"));
  });

  it("las migas terminan en el nombre del catálogo y el estado lleva su punto de color", async () => {
    await openEditor();
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Inicio/Gestión de formularios/Catálogos/Motivos de visita"));
    const status = screen.getByText("Activo");
    expect(status.parentElement?.querySelector("[data-slot=status-dot]")).toHaveClass("bg-[var(--punto-ok)]");
  });

  it("«No se puede usar» va en blanco sobre la banda, con su punto rojo y su motivo en la (i)", async () => {
    serve({ detail: catalog({ usable: false, unusableReason: "NoActiveOptions" }) });
    await openEditor();
    const status = screen.getByText("No se puede usar").closest("span.inline-flex");
    expect(status?.parentElement).toHaveClass("[&_*]:text-[var(--superficie)]");
    expect(status?.querySelector("[data-slot=status-dot]")).toHaveClass("bg-[var(--peligro)]");
    expect(within(status as HTMLElement).getByRole("button", { name: "Más información sobre No se puede usar" })).toBeInTheDocument();
  });

  it("«Dar de baja» es una opción común del ⋮ y su confirmación es la roja", async () => {
    const { user } = await openEditor();
    await openMenu(user, "Acciones de Motivos de visita");
    const deactivate = await screen.findByRole("menuitem", { name: /Dar de baja/ });
    expect(deactivate).not.toHaveAttribute("data-variant", "destructive");
    await user.click(deactivate);
    const dialog = await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" });
    expect(within(dialog).getByRole("button", { name: "Dar de baja" })).toHaveClass("bg-[var(--peligro)]");
  });

  it("mientras carga, la banda tiene ‹ y el título, y abajo una zona con el aro", async () => {
    server.use(http.get(`${base}/c-motivos`, () => new Promise<Response>(() => {})));
    mountForms(formsOwner, path);
    expect(await screen.findByRole("heading", { name: "Catálogo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver a Catálogos" })).toBeInTheDocument();
    const zone = document.querySelector<HTMLElement>("[data-slot=catalog-loading]");
    expect(zone).not.toBeNull();
    expect(within(zone!).getByRole("status")).toHaveTextContent("Cargando");
  });

  it("un catálogo nuevo rotula «Nombre», con «Nombre del catálogo» de ejemplo", async () => {
    mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    const name = await screen.findByRole("textbox", { name: /^Nombre/ });
    expect(name).toHaveAttribute("placeholder", "Nombre del catálogo");
    expect(screen.queryByText("Nombre del catálogo", { selector: "label, label *" })).not.toBeInTheDocument();
  });

  it("en el teléfono, un catálogo nuevo abre «Así lo ve quien lo recibe» desde el ojo de la barra; uno guardado la lleva en «Resumen», debajo de «El catálogo»", async () => {
    const restore = asPhone();
    try {
      const nuevo = mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
      const eye = await screen.findByRole("button", { name: "Así lo ve quien lo recibe" });
      expect(eye.querySelector("svg")).not.toBeNull();
      expect(eye).not.toHaveTextContent("Así lo ve quien lo recibe");
      nuevo.unmount();
      mountForms(formsOwner, url);
      expect(await screen.findByRole("region", { name: "Así lo ve quien lo recibe" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Así lo ve quien lo recibe" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "El catálogo" })).not.toHaveClass("sr-only");
      expect(screen.getByText("Activo").parentElement?.querySelector("[data-slot=status-dot]")).toBeNull();
    } finally { restore(); }
  });
});

describe("CatalogEditorPage, «Opciones» (FRM-Catalogo y M-FRM-Catalogo, verificación de la E12)", () => {
  const options = () => screen.getByRole("region", { name: "Opciones" });

  it("un catálogo nuevo dice «Todavía no hay opciones.», sin la tabla ni el buscador", async () => {
    mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
    expect(await screen.findByText("Todavía no hay opciones.")).toBeVisible();
    expect(within(options()).queryByRole("columnheader")).not.toBeInTheDocument();
    expect(screen.queryByText("No hay nada para mostrar")).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: "Buscar opción" })).not.toBeInTheDocument();
  });

  it("uno guardado sin opciones no muestra el buscador", async () => {
    serve({ detail: catalog({ usable: false, unusableReason: "NoActiveOptions", itemCounts: { total: 0, active: 0 } }), items: [] });
    mountForms(formsOwner, path);
    expect(await screen.findByText("Todavía no hay opciones.")).toBeVisible();
    expect(screen.queryByRole("searchbox", { name: "Buscar opción" })).not.toBeInTheDocument();
  });

  it("el encabezado es arena, «Agregar opción» es de contorno y los íconos del ⋮ son los del lienzo", async () => {
    const { user } = await openEditor();
    const heading = within(options()).getByRole("heading", { name: "Opciones" });
    expect(heading.parentElement).toHaveClass("bg-[var(--cab)]");
    expect(within(options()).getByRole("button", { name: "Agregar opción" })).toHaveClass("bg-[var(--superficie)]");
    expect(within(options()).getByRole("button", { name: "Agregar opción" })).not.toHaveClass("bg-[var(--marca)]");
    await openMenu(user, "Más acciones de las opciones");
    expect((await screen.findByRole("menuitem", { name: /Descargar la plantilla/ })).querySelector("svg")).toHaveClass("lucide-file-text");
    expect(screen.getByRole("menuitem", { name: /Generar los códigos que faltan/ }).querySelector("svg")).toHaveClass("lucide-code");
  });

  it("una opción de baja va atenuada, y el contador va adentro del campo de texto", async () => {
    await openEditor();
    expect(textbox("Texto de Cobranza")).toHaveClass("text-[var(--t3)]");
    expect(textbox("Detalle de Cobranza")).toHaveClass("text-[var(--t3)]");
    expect(textbox("Texto de Seguimiento")).not.toHaveClass("text-[var(--t3)]");
    const counter = screen.getAllByText("11/30", { selector: "small" })[0];
    expect(counter.closest("div.relative")).toContainElement(textbox("Texto de Seguimiento"));
    expect(textbox("Texto de Seguimiento")).toHaveClass("pr-12");
  });

  it("una opción por borrar conserva sus casillas apagadas y dice «Se borra al guardar» en Acciones, junto al ⋮", async () => {
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" })).getByRole("button", { name: "Borrar opción" }));
    const row = screen.getByRole("textbox", { name: "Texto de Reclamo" }).closest("tr")!;
    expect(within(row).getByRole("checkbox", { name: "Elegir Reclamo" })).toBeDisabled();
    expect(within(row).getByRole("checkbox", { name: "Activa: Reclamo" })).toBeDisabled();
    const deleteText = within(row).getByText("Se borra al guardar");
    expect(deleteText.closest("td")).toContainElement(within(row).getByRole("button", { name: "Acciones de Reclamo" }));
    expect(within(row).queryByRole("button", { name: "Subir Reclamo" })).not.toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Editar Reclamo" })).not.toBeInTheDocument();
  });

  it("un movimiento pendiente es una franja suelta, arriba de «Opciones», y las elegidas van debajo del buscador con el tinte de la marca", async () => {
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Bajar Seguimiento" }));
    const strip = screen.getByText("1 movimiento pendiente. Se aplica al guardar.").closest("[role=status]") as HTMLElement;
    expect(options()).not.toContainElement(strip);
    expect(strip.querySelector("svg")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Descartar movimientos" }));
    await user.click(screen.getByRole("checkbox", { name: "Elegir Venta nueva" }));
    const bar = screen.getByText("1 elegida").parentElement as HTMLElement;
    expect(bar).toHaveClass("bg-[var(--marca-t)]");
    expect(screen.getByRole("searchbox", { name: "Buscar opción" }).compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("con un orden pendiente, ↑ ↓ quedan apagados en todas las filas", async () => {
    const { user } = await openEditor();
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    const dialog = await screen.findByRole("dialog", { name: "Ordenar las opciones" });
    await user.click(within(dialog).getByRole("button", { name: "Ordenar" }));
    expect(await screen.findByText(/Se ordenará por/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bajar Seguimiento" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Subir Venta nueva" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByText("Guardá o cancelá el orden pendiente para mover opciones.").length).toBeGreaterThan(0);
  });

  it("el pie cuenta también las opciones nuevas que se ven", async () => {
    const { user } = await openEditor();
    expect(screen.getByText("1–4 de 4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones nuevas de «Motivos de visita»" });
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Garantía");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    expect(await screen.findByText("1–5 de 5")).toBeInTheDocument();
  });

  it("en solo lectura, el Estado de cada opción lleva su punto", async () => {
    serve({ detail: catalog({ canManage: false }) });
    mountForms(formsReader, path);
    const inactive = await screen.findByText("De baja");
    expect(inactive.parentElement?.querySelector("[data-slot=status-dot]")).toHaveClass("bg-[var(--punto-apagado)]");
    expect(screen.getAllByText("Activa")[0].parentElement?.querySelector("[data-slot=status-dot]")).toHaveClass("bg-[var(--punto-ok)]");
  });

  it("en el teléfono: el enlace «Agregar opción», la lista en una tarjeta con el número en un círculo y lo demás en el ⋮ de la banda", async () => {
    const restore = asPhone();
    try {
      const { user } = mountForms(formsOwner, path);
      // La de la lista; «Seguimiento» también es «Por ejemplo» de «En WhatsApp» (E13).
      const name = (await screen.findAllByText("Seguimiento")).find((node) => node.closest("li"))!;
      const region = options();
      expect(within(region).getByRole("button", { name: "Agregar opción" })).not.toHaveClass("bg-[var(--marca)]");
      expect(within(region).queryByRole("button", { name: "Exportar" })).not.toBeInTheDocument();
      expect(within(region).queryByRole("button", { name: "Más acciones de las opciones" })).not.toBeInTheDocument();
      const item = name.closest("li") as HTMLElement;
      expect(within(item).getByText("1")).toHaveClass("rounded-full");
      const code = within(item).getByText("Código");
      expect(code.tagName).toBe("DT");
      expect(code.nextElementSibling).toHaveTextContent("SEG");
      expect(item.closest("section")).toHaveClass("max-md:rounded-2xl");
      const cobranza = screen.getByText("Cobranza");
      expect(cobranza).toHaveClass("text-[var(--t3)]");
      expect(within(cobranza.closest("li") as HTMLElement).getByText("De baja").parentElement?.querySelector("[data-slot=status-dot]")).not.toBeNull();
      expect(screen.getByRole("searchbox", { name: "Buscar opción" })).toHaveClass("max-md:pl-10");
      await user.click(screen.getByRole("button", { name: "Acciones de Motivos de visita" }));
      const menu = await screen.findByRole("menu", { name: "Acciones de Motivos de visita" });
      expect(within(menu).getAllByRole("menuitem").map((entry) => entry.textContent)).toEqual(
        ["Importar", "Exportar", "Descargar la plantilla", "Ordenar por…", "Generar los códigos que faltan", "Carpetas…", "Dar de baja el catálogo", "Borrar catálogo"]);
    } finally { restore(); }
  });

  it("en el teléfono, una opción por borrar lleva solo el ⋮ y su Estado con el punto rojo", async () => {
    const restore = asPhone();
    try {
      const { user } = mountForms(formsOwner, path);
      await screen.findByText("Reclamo");
      await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
      await user.click(within(await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" })).getByRole("button", { name: "Borrar opción" }));
      const item = screen.getByText("Reclamo").closest("li") as HTMLElement;
      expect(within(item).queryByRole("button", { name: "Subir Reclamo" })).not.toBeInTheDocument();
      expect(within(item).getByRole("button", { name: "Acciones de Reclamo" })).toBeInTheDocument();
      expect(within(item).getByText("Se borra al guardar").parentElement?.querySelector("[data-slot=status-dot]")).toHaveClass("bg-[var(--peligro)]");
    } finally { restore(); }
  });

  it("en el teléfono, un catálogo nuevo dice «Todavía no hay opciones.» en su tarjeta", async () => {
    const restore = asPhone();
    try {
      mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
      await screen.findByText("Todavía no hay opciones.");
      expect(within(options()).getByText("Todavía no hay opciones.")).toBeVisible();
    } finally { restore(); }
  });
});

describe("CatalogEditorPage, «Así lo ve quien lo recibe» (FRM-Catalogo y M-FRM-Catalogo, verificación de la E12)", () => {
  it("en la compu va suelto: el segmentado chico y centrado, y el teléfono con su franja, la flecha y «Enviar» apagado hasta elegir", async () => {
    const { user } = await openEditor();
    await openTab(user, "Resumen");
    const aside = screen.getByRole("region", { name: "Así lo ve quien lo recibe" });
    expect(aside).not.toHaveClass("border");
    expect(within(aside).getByRole("group", { name: "Cómo se elige" }).parentElement).toHaveClass("justify-center");
    const phone = within(aside).getByRole("group", { name: "Así lo ve quien lo recibe" });
    expect(phone.querySelector("[data-slot=preview-phone-band]")).not.toBeNull();
    const choose = within(phone).getByRole("button", { name: /Elegí una opción/ });
    expect(choose.querySelector("svg")).not.toBeNull();
    expect(within(phone).getByText("Enviar")).toHaveAttribute("aria-disabled", "true");
    await user.click(choose);
    expect(within(phone).getByRole("button", { name: /Pregunta/ })).toBeInTheDocument();
    await user.click(within(phone).getByRole("radio", { name: /Venta nueva/ }));
    await user.click(within(phone).getByRole("button", { name: /Pregunta/ }));
    expect(within(phone).getByRole("button", { name: /Venta nueva/ })).toBeInTheDocument();
    expect(within(phone).getByText("Enviar")).not.toHaveAttribute("aria-disabled");
  });

  it("con «Varias», «Elegí hasta 3» va debajo de «× Formulario», con las casillas en la hoja", async () => {
    const { user } = await openEditor();
    await openTab(user, "Resumen");
    const aside = screen.getByRole("region", { name: "Así lo ve quien lo recibe" });
    await user.click(within(aside).getByRole("button", { name: "Varias" }));
    const phone = within(aside).getByRole("group", { name: "Así lo ve quien lo recibe" });
    expect(within(phone).getByText("Formulario")).toBeInTheDocument();
    expect(within(phone).getByText("Elegí hasta 3")).toBeInTheDocument();
    expect(within(phone).getAllByRole("checkbox").length).toBe(3);
  });

  it("en el teléfono, «Resumen» lleva la lista de opciones en una tarjeta, sin el marco del teléfono", async () => {
    const restore = asPhone();
    try {
      mountForms(formsOwner, url);
      const preview = await screen.findByRole("region", { name: "Así lo ve quien lo recibe" });
      await within(preview).findByText("Seguimiento");
      expect(preview.querySelector("[data-slot=preview-phone]")).toBeNull();
      expect(preview.querySelector("[data-slot=preview-card]")).not.toBeNull();
      expect(within(preview).getByText("Seguimiento")).toBeInTheDocument();
      expect(within(preview).getByText("Visita programada a un cliente actual")).toBeInTheDocument();
      expect(within(preview).queryByRole("group", { name: "Cómo se elige" })).not.toBeInTheDocument();
    } finally { restore(); }
  });
});

// E13 · F5 (FRM-Catalogo-13 y su teléfono): el editor con los campos, «En WhatsApp», el guardado, el conflicto y la lectura.
describe("CatalogEditorPage, los campos (E13)", () => {
  const plazo: FormCatalogFieldDetail = { id: "f-plazo", key: "plazo", name: "Plazo", type: "WholeNumber", required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
  const conPlazo = (extra: Partial<FormCatalogResponse> = {}) => catalog({ fields: [plazo], ...extra });
  const conValor = (value: string) => motivos.map((row) => row.id === "i-seg" ? { ...row, fields: { "f-plazo": value } } : row);

  it("en «WhatsApp», elegir la descripción la arma en la vista previa y viaja sola en el PUT", async () => {
    serve({ detail: conPlazo(), items: conValor("1500") });
    const { user } = await openEditor();
    await openTab(user, "WhatsApp");
    await user.click(await screen.findByRole("button", { name: pickerName("Descripción · hasta 300") }));
    await user.click(await screen.findByRole("option", { name: /^Plazo/ }));
    await user.keyboard("{Escape}");
    expect(screen.getAllByText("1.500 · Visita programada a un cliente actual").length).toBeGreaterThan(0);
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].presentation).toEqual({ title: ["text"], description: ["field:f-plazo", "detail"] });
    expect(puts[0].fields).toBeUndefined();
    expect(puts[0].items).toBeUndefined();
  });

  it("un campo nuevo viaja con su id local y, guardado, su columna se carga", async () => {
    serve({ put: () => HttpResponse.json({ version: 8, itemIdentityMap: [], fieldIdentityMap: [{ localId: puts[0]?.fields?.[0]?.localId ?? "", fieldId: "f-cuit" }] }) });
    const cuit: FormCatalogFieldDetail = { id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(puts.length ? catalog({ version: 8, fields: [cuit] }) : catalog())));
    const { user } = await openEditor();
    // Sin campos, «Agregar campos» abre en uno nuevo.
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Agregar campos" }));
    const dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.paste("CUIT");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].fields).toEqual([{ localId: expect.stringMatching(/^local-/) as string, key: "cuit", name: "CUIT", type: "Text", sourceCatalogId: null,
      required: false, unique: false, maxLength: null, min: null, max: null, role: "Data" }]);
    expect(puts[0].confirmedFieldRemovals).toBeUndefined();
    await openTab(user, "Opciones");
    expect(await screen.findByRole("textbox", { name: "CUIT de Seguimiento" })).toBeEnabled();
  });

  it("el valor pendiente de un campo que se quita no viaja: el guardado sale", async () => {
    serve({ detail: conPlazo(), items: conValor("1500") });
    const { user } = await openEditor();
    await user.clear(textbox("Plazo de Seguimiento"));
    await user.paste("30");
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: "Quitar campo" }));
    const question = await screen.findByRole("alertdialog", { name: "Quitar «Plazo»" });
    await user.click(within(question).getByRole("checkbox", { name: "Sí, quitar el campo y su valor" }));
    await user.click(within(question).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" })).getByRole("button", { name: "Listo" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].confirmedFieldRemovals).toEqual(["f-plazo"]);
    expect(puts[0].items?.map((item) => item.fields)).toEqual([undefined]);
  });

  it("el valor pendiente de un campo al que se le cambia el tipo no viaja", async () => {
    serve({ detail: conPlazo(), items: conValor("1500") });
    const { user } = await openEditor();
    await user.clear(textbox("Plazo de Seguimiento"));
    await user.paste("30");
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Texto" }));
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].fields?.map((field) => field.type)).toEqual(["Text"]);
    expect(puts[0].items?.map((item) => item.fields)).toEqual([undefined]);
  });

  it("si otra persona guardó, la revisión dice también los campos y el valor de un campo en cada opción (O15)", async () => {
    serve({ detail: conPlazo(), items: () => paged(conValor(puts.length ? "30" : "1500")),
      put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    let reads = 0;
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(reads++ === 0 ? conPlazo() : conPlazo({ version: 8, fields: [{ ...plazo, name: "Plazo de pago" }] }))));
    const { user } = await openEditor();
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    const dialog = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await waitFor(() => expect(within(dialog).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "CamposTus cambios: PlazoLo guardado ahora: Plazo de pago",
      "Opción 1 · TextoTus cambios: Seguimiento programadoLo guardado ahora: Seguimiento",
      "Opción 1 · Plazo de pagoTus cambios: 1.500Lo guardado ahora: 30",
    ]));
  });

  it("si otra persona guardó, la revisión dice qué cambió de cada campo (tipo y reglas) y de «En WhatsApp», aunque los nombres sean los mismos (O15)", async () => {
    serve({ detail: conPlazo(), items: conValor("1500"),
      put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }) });
    let reads = 0;
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(reads++ === 0 ? conPlazo()
      : conPlazo({ version: 8, fields: [{ ...plazo, type: "DecimalNumber", required: true }], presentation: { title: ["text"], description: ["field:f-plazo", "detail"] } }))));
    const { user } = await openEditor();
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    const dialog = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await waitFor(() => expect(within(dialog).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Campo «Plazo»Tus cambios: Número enteroLo guardado ahora: Número con decimales · Obligatorio",
      "En WhatsApp · DescripciónTus cambios: DetalleLo guardado ahora: Plazo · Detalle",
      "Opción 1 · TextoTus cambios: Seguimiento programadoLo guardado ahora: Seguimiento",
    ]));
  });

  it("SourceInUse al dar de baja no es un conflicto de versión: el editor queda editable, con su motivo en la franja (lección 2)", async () => {
    const detail = "No se puede dar de baja: lo usan campos de otros catálogos.";
    serve({ put: () => HttpResponse.json({ code: "Forms.Catalog.SourceInUse", status: 409, title: "Conflict", detail }, { status: 409 }) });
    const { user } = await openEditor();
    await openMenu(user, "Acciones de Motivos de visita");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" })).getByRole("button", { name: "Dar de baja" }));
    expect(await screen.findByText(detail)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
    expect(textbox("Texto de Seguimiento")).toBeEnabled();
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento programado");
    expect(saveButton()).toBeEnabled();
  });

  it("con solo formcatalogs.read: «Campos», la columna de cada campo en la tabla de lectura y «En WhatsApp» apagado", async () => {
    serve({ detail: conPlazo({ canManage: false }), items: conValor("1500") });
    const { user } = mountForms(formsReader, path);
    // «Seguimiento» también es «Por ejemplo» de «En WhatsApp» (E13).
    expect((await screen.findAllByText("Seguimiento")).length).toBeGreaterThan(0);
    expect(screen.getByRole("columnheader", { name: "Plazo" })).toBeInTheDocument();
    expect(screen.getByText("1.500")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Plazo de Seguimiento" })).not.toBeInTheDocument();
    await openTab(user, "Campos");
    expect(screen.queryByRole("button", { name: /^(Agregar|Editar) campos/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Plazo" }));
    const fields = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    expect(within(fields).queryByRole("button", { name: "Listo" })).not.toBeInTheDocument();
    await user.click(within(fields).getAllByRole("button", { name: "Cerrar" })[0]!);
    await openTab(user, "WhatsApp");
    expect(screen.getByRole("button", { name: pickerName("Título · hasta 30 caracteres") })).toBeDisabled();
    expect(screen.getByRole("button", { name: pickerName("Descripción · hasta 300") })).toBeDisabled();
  });
});

describe("CatalogEditorPage, quick wins Tanda 2 (KAN-137, KAN-153, KAN-154, KAN-155)", () => {
  it("«Guardar cambios» y «Dar de baja» no se pueden pedir a la vez (KAN-137)", async () => {
    let resolvePut = (_response: Response) => {};
    serve({ put: () => new Promise<Response>((resolve) => { resolvePut = resolve; }) as unknown as Response });
    const { user } = await openEditor();
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento actualizado");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));

    expect(screen.getByRole("button", { name: "Descartar" })).toBeDisabled();
    await openMenu(user, "Acciones de Motivos de visita");
    expect(await screen.findByRole("menuitem", { name: /Dar de baja/ })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");

    resolvePut(HttpResponse.json({ version: 8, itemIdentityMap: [] }));
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();

    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento con baja");
    await openMenu(user, "Acciones de Motivos de visita");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Dar de baja «Motivos de visita»?" })).getByRole("button", { name: "Dar de baja" }));
    await waitFor(() => expect(puts).toHaveLength(2));

    expect(screen.getByRole("button", { name: "Guardar cambios", hidden: true })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Descartar", hidden: true })).toBeDisabled();
    resolvePut(HttpResponse.json({ version: 9, itemIdentityMap: [] }));
    expect(await screen.findByText("Dimos de baja el catálogo.")).toBeVisible();
  });

  it("después de «Descartar» cuando otra persona guardó en el medio, el siguiente guardado usa la versión nueva (KAN-153)", async () => {
    let currentVersion = 7;
    serve({ detail: catalog({ version: 7 }) });
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog({ version: currentVersion }))));
    const { user, client } = await openEditor();

    // Otra persona guarda en el servidor y la ficha en pantalla se relee en segundo plano.
    currentVersion = 8;
    await client.refetchQueries({ queryKey: catalogQueryKey("c-motivos") });

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento ajustado");
    await user.click(saveButton());

    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].version).toBe(8);
  });

  it("con una opción guardada marcada para borrar, «Ordenar por…» queda apagado con su motivo en compu y en teléfono (KAN-154)", async () => {
    const reason = "Guardá o descartá el borrado pendiente para ordenar opciones.";
    const { user, unmount } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" })).getByRole("button", { name: "Borrar opción" }));
    await openMenu(user, "Más acciones de las opciones");
    const desktopSort = await screen.findByRole("menuitem", { name: /Ordenar por…/ });
    expect(desktopSort).toHaveAttribute("aria-disabled", "true");
    expect(desktopSort).toHaveAccessibleDescription(reason);
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    await openMenu(user, "Más acciones de las opciones");
    expect(await screen.findByRole("menuitem", { name: /Ordenar por…/ })).not.toHaveAttribute("aria-disabled", "true");
    unmount();

    const restore = asPhone();
    try {
      const mobile = mountForms(formsOwner, path);
      await screen.findByText("Reclamo");
      await mobile.user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
      await mobile.user.click(within(await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" })).getByRole("button", { name: "Borrar opción" }));
      await mobile.user.click(screen.getByRole("button", { name: "Acciones de Motivos de visita" }));
      const menu = await screen.findByRole("menu", { name: "Acciones de Motivos de visita" });
      const mobileSort = within(menu).getByRole("menuitem", { name: /Ordenar por…/ });
      expect(mobileSort).toHaveAttribute("aria-disabled", "true");
      expect(mobileSort).toHaveAccessibleDescription(reason);
    } finally { restore(); }
  });

  it("«Exportar» usa filename*=UTF-8'' cuando el nombre tiene «%» o acentos sin fallar (KAN-155)", async () => {
    const downloaded: string[] = [];
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloaded.push(this.download);
    });
    try {
      let call = 0;
      server.use(http.get(`${base}/c-motivos/export`, () => new HttpResponse(new Blob(["xlsx"]), {
        headers: {
          "Content-Disposition": ++call === 1
            ? 'attachment; filename="Descuentos 10%.xlsx"; filename*=UTF-8\'\'Descuentos%2010%25.xlsx'
            : "attachment; filename=Categor_as.xlsx; filename*=UTF-8''Categor%C3%ADas.xlsx",
        },
      })));
      const { user } = await openEditor();
      await user.click(screen.getByRole("button", { name: "Exportar" }));
      await waitFor(() => expect(downloaded).toEqual(["Descuentos 10%.xlsx"]));
      await user.click(screen.getByRole("button", { name: "Exportar" }));
      await waitFor(() => expect(downloaded).toEqual(["Descuentos 10%.xlsx", "Categorías.xlsx"]));
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});

describe("CatalogEditorPage, la versión con la que se guarda (concurrencia, KAN-134)", () => {
  const conflict = () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 });

  it("una relectura de fondo con otra versión no cambia la versión del guardado: va la de la lectura con la que arrancó y el servidor da 409", async () => {
    let currentVersion = 7;
    serve({ put: () => puts.length === 1 ? conflict() : HttpResponse.json({ version: 9, itemIdentityMap: [] }) });
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog({ version: currentVersion, ...(currentVersion === 8 ? { modifiedBy: "Laura Ríos" } : {}) }))));
    const { user, client } = await openEditor();

    // Otra persona guarda y la ficha se relee en el fondo (al volver a la pestaña, por ejemplo).
    currentVersion = 8;
    await client.refetchQueries({ queryKey: catalogQueryKey("c-motivos") });
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    const review = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    expect(puts.map((put) => put.version)).toEqual([7]);

    // «Ver lo nuevo» suelta lo escrito y el siguiente guardado va con la versión nueva.
    await user.click(within(review).getByRole("button", { name: "Ver lo nuevo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento mensual");
    await user.click(saveButton());
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();
    expect(puts.map((put) => put.version)).toEqual([7, 8]);
  });

  it("si la ficha no se pudo leer, «Reintentar» arma el editor con lo leído y guarda con su versión", async () => {
    let reads = 0;
    server.use(http.get(`${base}/c-motivos`, () => reads++ === 0
      ? HttpResponse.json({ status: 500, title: "Server Error" }, { status: 500 }) : HttpResponse.json(catalog())));
    const { user } = mountForms(formsOwner, path);
    expect(await screen.findByText("No pudimos abrir esta pantalla")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    const field = await screen.findByRole("textbox", { name: "Texto de Seguimiento" });
    await user.clear(field);
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].version).toBe(7);
  });
});

describe("CatalogEditorPage, editar mientras se guarda (KAN-152)", () => {
  it("lo que se cambia en otra opción y en el nombre mientras el PUT espera sobrevive al 200 y viaja en el siguiente guardado", async () => {
    let releaseFirst!: () => void;
    const firstDone = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let savedCatalog = catalog();
    let savedItems = motivos.map((row) => ({ ...row }));
    puts = [];
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(savedCatalog)),
      http.get(`${base}/c-motivos/items`, () => HttpResponse.json(paged(savedItems))),
      http.put(`${base}/c-motivos`, async ({ request }) => {
        const body = await request.json() as UpdateFormCatalogRequest;
        puts.push(body);
        if (puts.length === 1) await firstDone;
        const nextVersion = (savedCatalog.version ?? 7) + 1;
        savedCatalog = { ...savedCatalog, name: body.name ?? savedCatalog.name, description: body.description ?? null, version: nextVersion };
        savedItems = savedItems.map((row) => {
          const sent = body.items?.find((candidate) => candidate.itemId === row.id);
          return sent ? { ...row, text: sent.text ?? row.text, detail: sent.detail ?? null } : row;
        });
        return HttpResponse.json({ version: nextVersion, itemIdentityMap: [] });
      }),
    );

    const { user } = await openEditor();
    const first = textbox("Texto de Seguimiento");
    await user.clear(first);
    await user.paste("Seguimiento centro");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));

    // Mientras el primer PUT está en vuelo, la persona edita otra opción y el nombre del catálogo.
    const second = textbox("Texto de Venta nueva");
    await user.clear(second);
    await user.paste("Venta capital");
    await openTab(user, "Resumen");
    const nameInput = screen.getByRole("textbox", { name: /^Nombre/ });
    await user.clear(nameInput);
    await user.paste("Motivos 2027");

    await openTab(user, "Opciones");
    releaseFirst();
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();

    // Lo guardado quedó; lo escrito durante el guardado sigue pendiente con «Guardar cambios» habilitado.
    await waitFor(() => expect(textbox("Texto de Seguimiento centro")).toHaveValue("Seguimiento centro"));
    expect(textbox("Texto de Venta capital")).toHaveValue("Venta capital");
    await openTab(user, "Resumen");
    expect(screen.getByRole("textbox", { name: /^Nombre/ })).toHaveValue("Motivos 2027");
    expect(saveButton()).toBeEnabled();

    // Al volver a guardar, viaja la versión nueva y solo lo cambiado después del primer envío.
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(2));
    expect(puts[1]).toMatchObject({ version: 8, name: "Motivos 2027" });
    expect(puts[1].items).toEqual([
      { itemId: "i-ven", code: "VEN", text: "Venta capital", detail: "Primera visita a un cliente", value: null, isActive: true },
    ]);
  });

  it("una opción nueva editada mientras el PUT espera se reconcilia con su itemId del servidor y no se duplica al volver a guardar", async () => {
    let releaseFirst!: () => void;
    const firstDone = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let savedCatalog = catalog();
    let savedItems = motivos.map((row) => ({ ...row }));
    puts = [];
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(savedCatalog)),
      http.get(`${base}/c-motivos/items`, () => HttpResponse.json(paged(savedItems))),
      http.put(`${base}/c-motivos`, async ({ request }) => {
        const body = await request.json() as UpdateFormCatalogRequest;
        puts.push(body);
        if (puts.length === 1) await firstDone;
        const nextVersion = (savedCatalog.version ?? 7) + 1;
        savedCatalog = { ...savedCatalog, version: nextVersion };
        const created = (body.items ?? []).filter((entry) => entry.localId).map((entry) => ({ localId: entry.localId!, itemId: "i-gar" }));
        for (const entry of body.items ?? []) {
          if (entry.localId) savedItems = [...savedItems, item("i-gar", savedItems.length + 1, entry.text ?? "", entry.code ?? "", { detail: entry.detail ?? null })];
          else if (entry.itemId) savedItems = savedItems.map((row) => row.id === entry.itemId ? { ...row, text: entry.text ?? row.text, detail: entry.detail ?? null } : row);
        }
        return HttpResponse.json({ version: nextVersion, itemIdentityMap: created });
      }),
    );

    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones nuevas de «Motivos de visita»" });
    // Los textos se pegan en vez de tipearse, para que el test entre en 5 s con la suite entera (KAN-276).
    await user.click(within(dialog).getByRole("textbox", { name: "Texto" }));
    await user.paste("Garantía");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));

    // Mientras el primer PUT está en vuelo, la persona completa el detalle de la opción nueva.
    await user.click(textbox("Detalle de Garantía"));
    await user.paste("Equipo en garantía");

    releaseFirst();
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();
    await waitFor(() => expect(textbox("Detalle de Garantía")).toHaveValue("Equipo en garantía"));
    expect(saveButton()).toBeEnabled();

    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(2));
    expect(puts[1].version).toBe(8);
    expect(puts[1].items).toEqual([
      { itemId: "i-gar", code: "", text: "Garantía", detail: "Equipo en garantía", value: null, isActive: true },
    ]);
  });

  // El modal de opciones guarda una foto del borrador al abrirse; si el guardado entra con el modal abierto, «Cancelar» vuelve
  // a la foto sin lo que ya viajó: el borrado hecho no revive invisible ni traba los guardados siguientes.
  it("«Cancelar» en el modal abierto mientras se guarda no revive el borrado ya guardado", async () => {
    let releaseFirst!: () => void;
    const firstDone = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let savedCatalog = catalog();
    let savedItems = motivos.map((row) => ({ ...row }));
    puts = [];
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(savedCatalog)),
      http.get(`${base}/c-motivos/items`, () => HttpResponse.json(paged(savedItems))),
      http.put(`${base}/c-motivos`, async ({ request }) => {
        const body = await request.json() as UpdateFormCatalogRequest;
        puts.push(body);
        if (puts.length === 1) await firstDone;
        const missing = (body.deleteItems ?? []).findIndex((id) => !savedItems.some((row) => row.id === id));
        if (missing >= 0) {
          return HttpResponse.json({ code: "Forms.Catalog.ItemNotFound", detail: "La opción ya no está en el catálogo.",
            errors: { [`deleteItems.${missing}`]: ["La opción ya no está en el catálogo."] } }, { status: 404 });
        }
        const nextVersion = (savedCatalog.version ?? 7) + 1;
        savedItems = savedItems.filter((row) => !body.deleteItems?.includes(row.id)).map((row) => {
          const sent = body.items?.find((candidate) => candidate.itemId === row.id);
          return sent ? { ...row, text: sent.text ?? row.text, detail: sent.detail ?? null } : row;
        });
        savedCatalog = { ...savedCatalog, version: nextVersion, itemCounts: { total: savedItems.length, active: savedItems.filter((row) => row.isActive).length } };
        return HttpResponse.json({ version: nextVersion, itemIdentityMap: [] });
      }),
    );

    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Borrar Reclamo" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Borrar «Reclamo»?" })).getByRole("button", { name: "Borrar opción" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].deleteItems).toEqual(["i-rec"]);

    // Mientras guarda, abre ✎ en otra opción y toca el detalle; entra el guardado y se arrepiente con «Cancelar».
    await user.click(screen.getByRole("button", { name: "Editar Venta nueva" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("textbox", { name: "Detalle" }));
    await user.paste(" urgente");
    releaseFirst();
    expect(await screen.findByText("Guardamos el catálogo.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Queda lo guardado, sin nada pendiente: ni el borrado ni el detalle.
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Texto de Reclamo" })).not.toBeInTheDocument());
    expect(screen.queryByText("Se borra al guardar")).not.toBeInTheDocument();
    expect(textbox("Detalle de Venta nueva")).toHaveValue("Primera visita a un cliente");
    expect(saveButton()).toBeDisabled();

    // El guardado siguiente lleva solo lo nuevo, sin el borrado ya hecho.
    await user.click(textbox("Detalle de Venta nueva"));
    await user.paste(" urgente");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(2));
    expect(puts[1].deleteItems).toBeUndefined();
    expect(puts[1].items).toEqual([
      { itemId: "i-ven", code: "VEN", text: "Venta nueva", detail: "Primera visita a un cliente urgente", value: null, isActive: true },
    ]);
  });
});

describe("CatalogEditorPage, selección entre páginas (KAN-156)", () => {
  const manyItems = (isActive: boolean) => Array.from({ length: 15 }, (_, index) =>
    item(`i-${index + 1}`, index + 1, `Opción ${index + 1}`, `O${index + 1}`, { isActive }));

  function serveMany(rows: FormCatalogItemRow[]) {
    serve({
      detail: catalog({ itemCounts: { total: rows.length, active: rows.filter((row) => row.isActive).length } }),
      items: (url) => { const page = Number(url.searchParams.get("page") ?? "1"); return paged(rows.slice((page - 1) * 10, page * 10), page, rows.length); },
    });
  }

  it("«Dar de baja» alcanza a todas las elegidas entre página 1 y página 2", async () => {
    serveMany(manyItems(true));
    const { user } = mountForms(formsOwner, path);
    await screen.findByRole("textbox", { name: "Texto de Opción 1" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 1" }));
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 2" }));
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 3" }));
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 11" }));
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 12" }));
    const bar = screen.getByText("5 elegidas").parentElement as HTMLElement;
    await user.click(within(bar).getByRole("button", { name: "Dar de baja" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items?.map((entry) => [entry.itemId, entry.isActive]).sort()).toEqual([
      ["i-1", false], ["i-11", false], ["i-12", false], ["i-2", false], ["i-3", false],
    ]);
  });

  it("«Reactivar» alcanza a todas las elegidas entre página 1 y página 2", async () => {
    serveMany(manyItems(false));
    const { user } = mountForms(formsOwner, path);
    await screen.findByRole("textbox", { name: "Texto de Opción 1" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 1" }));
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 2" }));
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir Opción 11" }));
    const bar = screen.getByText("3 elegidas").parentElement as HTMLElement;
    await user.click(within(bar).getByRole("button", { name: "Reactivar" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items?.map((entry) => [entry.itemId, entry.isActive]).sort()).toEqual([
      ["i-1", true], ["i-11", true], ["i-2", true],
    ]);
  });

  it("«Elegir las de esta página» suma la página actual sin pisar la anterior, y al destildarla conserva la otra página", async () => {
    serveMany(manyItems(true));
    const { user } = mountForms(formsOwner, path);
    await screen.findByRole("textbox", { name: "Texto de Opción 1" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir las de esta página" }));
    expect(screen.getByText("10 elegidas")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Página siguiente|Siguiente/ }));
    await screen.findByRole("textbox", { name: "Texto de Opción 11" });
    await user.click(screen.getByRole("checkbox", { name: "Elegir las de esta página" }));
    expect(screen.getByText("15 elegidas")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Elegir las de esta página" }));
    expect(screen.getByText("10 elegidas")).toBeInTheDocument();
    const bar = screen.getByText("10 elegidas").parentElement as HTMLElement;
    await user.click(within(bar).getByRole("button", { name: "Dar de baja" }));
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items).toHaveLength(10);
    expect(puts[0].items?.every((entry) => entry.isActive === false && Number(entry.itemId?.slice(2)) <= 10)).toBe(true);
  });
});

describe("CatalogEditorPage, Tanda 12 (KAN-171, KAN-172, KAN-173, KAN-175, KAN-183)", () => {
  it("«Descargar la plantilla» desde el menú de Opciones manda catalogId en un catálogo guardado (KAN-172)", async () => {
    const templateUrls: URL[] = [];
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:tpl");
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      server.use(http.get(`${base}/template`, ({ request }) => {
        templateUrls.push(new URL(request.url));
        return new HttpResponse(new Blob(["xlsx"]));
      }));
      const { user } = await openEditor();
      await openMenu(user, "Más acciones de las opciones");
      await user.click(await screen.findByRole("menuitem", { name: /Descargar la plantilla/ }));
      await waitFor(() => expect(templateUrls).toHaveLength(1));
      expect(templateUrls[0]!.searchParams.get("catalogId")).toBe("c-motivos");
      expect(templateUrls[0]!.searchParams.get("valueType")).toBe("Text");
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it("marca en la fila y en la tarjeta del teléfono qué opción no entra en el título de WhatsApp, con 44/30 y role=alert (KAN-173)", async () => {
    const longDetail = "Aceros y perfiles laminados para estructuras";
    const rows = [
      item("i-abr", 1, "Abrasivos del Sur", "PRV-0001", { detail: "Abrasivos", presentationIssue: null }),
      item("i-ace", 2, "Aceros Rosario", "PRV-0002", { detail: longDetail, presentationIssue: "TitleTooLong" }),
    ];
    serve({ detail: catalog({ presentation: { title: ["detail"], description: [] } }), items: rows });
    const { container, unmount } = mountForms(formsOwner, path);
    expect(await screen.findByRole("textbox", { name: "Detalle de Aceros Rosario" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("44/30", { selector: "small" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("No entra en el título de WhatsApp.");
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    const restore = asPhone();
    try {
      const mobile = mountForms(formsOwner, path);
      await screen.findByText("Aceros Rosario");
      const cards = screen.getAllByRole("listitem").filter((card) => card.querySelector("dl"));
      expect(cards[0]).not.toHaveClass("bg-[var(--peligro-t)]");
      expect(cards[1]).toHaveClass("bg-[var(--peligro-t)]");
      expect(within(cards[1]!).getByRole("alert")).toHaveTextContent("No entra en el título de WhatsApp.");
      expect(await axe(mobile.container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  it("un 400 en sort.column se muestra en la franja del orden pendiente, y cambiar el tipo en el borrador actualiza el sentido (KAN-171)", async () => {
    const plazo: FormCatalogFieldDetail = { id: "f-plazo", key: "plazo", name: "Plazo de pago", type: "Text",
      required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    serve({
      detail: catalog({ fields: [plazo] }),
      put: () => HttpResponse.json({
        code: "Validation.Failed", status: 400, traceId: "t",
        errors: { "sort.column": ["Ese campo ya no está activo."] },
      }, { status: 400 }),
    });
    const { user } = await openEditor();
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const fieldsDialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(fieldsDialog).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Número entero" }));
    await user.click(within(fieldsDialog).getByRole("button", { name: "Listo" }));

    await openTab(user, "Opciones");
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    const sortDialog = await screen.findByRole("dialog", { name: "Ordenar las opciones" });
    await choose(user, "Columna", "Plazo de pago");
    expect(within(sortDialog).getByRole("button", { name: pickerName("Orden") })).toHaveAccessibleName("Orden De menor a mayor");
    await user.click(within(sortDialog).getByRole("button", { name: "Ordenar" }));
    expect(screen.getByText(/Plazo de pago.*de menor a mayor/i)).toBeInTheDocument();

    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ese campo ya no está activo.");
    await user.click(screen.getByRole("button", { name: "Cancelar orden" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("en un 409 donde otra persona pasó un campo «De un catálogo» a Texto, no manda textos como ids ni muestra GUIDs (KAN-175)", async () => {
    const zonaCatalog: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Catalog",
      sourceCatalogId: "c-zonas", sourceCatalogName: "Zonas", required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
    const zonaText: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Text",
      required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
    const requestedIds: string[] = [];
    let reads = 0;
    serve({
      items: () => paged([item("i-seg", 1, "Seguimiento", "SEG", { fields: { "f-zona": reads > 1 ? "Capital" : "z-cap" } })]),
      put: () => HttpResponse.json({ code: "General.ConcurrencyConflict", status: 409, title: "Conflict" }, { status: 409 }),
    });
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(reads++ === 0 ? catalog({ fields: [zonaCatalog] }) : catalog({ version: 8, fields: [zonaText] }))),
      http.get(`${base}/c-zonas/items`, ({ request }) => {
        requestedIds.push(new URL(request.url).searchParams.get("ids") ?? "");
        return HttpResponse.json(paged([item("z-cap", 1, "Capital", "CAP")]));
      }),
    );
    const { user } = await openEditor();
    await user.clear(textbox("Texto de Seguimiento"));
    await user.paste("Seguimiento programado");
    await user.click(saveButton());
    const dialog = await screen.findByRole("dialog", { name: "Otra persona guardó el catálogo" });
    await waitFor(() => expect(within(dialog).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Campo «Zona»Tus cambios: De un catálogo · ZonasLo guardado ahora: Texto",
      "Opción 1 · TextoTus cambios: Seguimiento programadoLo guardado ahora: Seguimiento",
    ]));
    expect(dialog).not.toHaveTextContent("z-cap");
    expect(requestedIds.every((ids) => !ids.includes("Capital"))).toBe(true);
  });

  // El cálculo en la pantalla (KAN-173): lo que cambia el borrador se mide acá, sin esperar al servidor.
  it("acortar el Detalle de una opción que no entra le saca el aviso, y alargar el de otra lo pone, con N/30 y role=alert (KAN-173)", async () => {
    serve({ detail: catalog({ presentation: { title: ["detail"], description: [] } }), items: [
      item("i-abr", 1, "Abrasivos del Sur", "PRV-0001", { detail: "Abrasivos", presentationIssue: null }),
      item("i-ace", 2, "Aceros Rosario", "PRV-0002", { detail: "Aceros y perfiles laminados para estructuras", presentationIssue: "TitleTooLong" }),
    ] });
    const { user } = mountForms(formsOwner, path);
    const aceros = await screen.findByRole("textbox", { name: "Detalle de Aceros Rosario" });
    expect(aceros).toHaveAttribute("aria-invalid", "true");
    await user.clear(aceros);
    await user.paste("Aceros");
    expect(aceros).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const abrasivos = textbox("Detalle de Abrasivos del Sur");
    await user.clear(abrasivos);
    await user.paste("Abrasivos, lijas y discos de corte.");
    expect(abrasivos).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("35/30", { selector: "small" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("No entra en el título de WhatsApp.");
    expect(abrasivos).toHaveAccessibleDescription("No entra en el título de WhatsApp.");
  });

  it("una opción dada de baja no va a WhatsApp: darla de baja le saca el aviso (KAN-173)", async () => {
    serve({ detail: catalog({ presentation: { title: ["detail"], description: [] } }), items: [
      item("i-ace", 1, "Aceros Rosario", "PRV-0002", { detail: "Aceros y perfiles laminados para estructuras", presentationIssue: "TitleTooLong" }),
      item("i-cob", 2, "Cobranza", "COB", { detail: "Cobrar un pago pendiente de una factura vencida", isActive: false }),
    ] });
    const { user } = mountForms(formsOwner, path);
    expect(await screen.findByRole("alert")).toHaveTextContent("No entra en el título de WhatsApp.");
    expect(textbox("Detalle de Cobranza")).not.toHaveAttribute("aria-invalid");
    await user.click(screen.getByRole("checkbox", { name: "Activa: Aceros Rosario" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(textbox("Detalle de Aceros Rosario")).not.toHaveAttribute("aria-invalid");
  });

  it("una opción nueva no va en rojo antes de intentar guardar; después del intento, sí (formularios, KAN-173)", async () => {
    serve({ detail: catalog({ presentation: { title: ["code"], description: [] } }), items: [item("i-seg", 1, "Seguimiento", "SEG")],
      put: () => HttpResponse.json({ code: "Forms.Catalog.PresentationInvalid", status: 400, traceId: "t",
        errors: { presentation: ["Revisá qué va en el título y en la descripción."] } }, { status: 400 }) });
    const { user } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Agregar opción" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones nuevas de «Motivos de visita»" });
    await user.type(within(dialog).getByRole("textbox", { name: "Texto" }), "Garantía");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    expect(textbox("Código de Garantía")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText("El título queda vacío.")).not.toBeInTheDocument();
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    // El rechazo es de qué va en el título: abre WhatsApp y marca ese campo. En Opciones, la opción que lo causa queda en rojo.
    await waitFor(() => expect(screen.getByRole("tab", { name: "WhatsApp" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.getByText("Revisá qué va en el título y en la descripción.")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Título/ })).toHaveFocus());
    await openTab(user, "Opciones");
    expect(screen.getByText("El título queda vacío.")).toBeVisible();
    expect(textbox("Código de Garantía")).toHaveAttribute("aria-invalid", "true");
  });

  it("quitar «Zona» en «Campos de …» lo saca de «Ordenar por…» (KAN-171)", async () => {
    const zona: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    const plazo: FormCatalogFieldDetail = { id: "f-plazo", key: "plazo", name: "Plazo de pago", type: "WholeNumber", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    serve({ detail: catalog({ fields: [zona, plazo] }) });
    const { user } = await openEditor();
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const fieldsDialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(fieldsDialog).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(screen.getByRole("alertdialog", { name: "Quitar «Zona»" })).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(fieldsDialog).getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await openTab(user, "Opciones");
    await openMenu(user, "Más acciones de las opciones");
    await user.click(await screen.findByRole("menuitem", { name: /Ordenar por…/ }));
    const sortDialog = await screen.findByRole("dialog", { name: "Ordenar las opciones" });
    await user.click(within(sortDialog).getByRole("button", { name: pickerName("Columna") }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Texto", "Código", "Plazo de pago"]);
  });

  it("marca código repetido escrito con acento descompuesto o en navegador en turco antes de guardar (KAN-183)", async () => {
    serve({ items: [item("i-1", 1, "Ámbito", "ÁREA"), item("i-2", 2, "Otro", "CODIGO"), item("i-3", 3, "Tercero", "TER"), item("i-4", 4, "Cuarto", "CUA")] });
    const turkish = vi.spyOn(String.prototype, "toLocaleLowerCase").mockImplementation(function (this: string) {
      return this.replaceAll("I", "ı").toLowerCase();
    });
    try {
      const { user } = mountForms(formsOwner, path);
      await screen.findByRole("textbox", { name: "Texto de Ámbito" });
      await user.clear(textbox("Código de Tercero"));
      await user.paste("A\u0301REA");
      await user.clear(textbox("Código de Cuarto"));
      await user.paste("codigo");
      await user.click(saveButton());
      expect(puts).toHaveLength(0);
      expect((await screen.findAllByText("Ya está en la opción 1.")).length).toBeGreaterThan(0);
      expect(screen.getAllByText("Ya está en la opción 2.").length).toBeGreaterThan(0);
    } finally {
      turkish.mockRestore();
    }
  });
});
