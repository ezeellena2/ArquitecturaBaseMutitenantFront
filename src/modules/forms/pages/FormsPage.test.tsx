import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormDetailResponse, FormSummaryResponse } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const listPath = "/org/formularios";

const formDesigner = formsMember(["forms.read", "forms.manage", "forms.publish"]);
const formReader = formsMember(["forms.read"]);
const catalogsOnlyReader = formsMember(["formcatalogs.read"]);

const row = (id: string, name: string, extra: Partial<FormSummaryResponse> = {}): FormSummaryResponse => ({
  id,
  name,
  prefix: "FRM",
  audience: "Employees",
  status: "Published",
  questionCount: 5,
  updatedAtUtc: "2026-10-02T12:15:00Z",
  activeVersionNumber: 1,
  publishedAtUtc: "2026-10-02T12:15:00Z",
  publication: null,
  hasRecords: false,
  ...extra,
});

// Tablero FRM-Formularios: los cuatro formularios con sus estados en WhatsApp.
const formsFixture: FormSummaryResponse[] = [
  row("f-vehiculo", "Control de vehículo", {
    prefix: "VEH",
    questionCount: 7,
    updatedAtUtc: "2026-10-12T20:40:00Z",
    activeVersionNumber: 2,
    publication: { state: "Failed", versionNumber: 3 },
  }),
  row("f-entrega", "Entrega de pedido", {
    prefix: "ENT",
    questionCount: 5,
    updatedAtUtc: "2026-10-02T12:15:00Z",
    activeVersionNumber: 1,
    publication: null,
  }),
  row("f-reclamo", "Reclamo", {
    prefix: "REC",
    status: "Draft",
    questionCount: 4,
    updatedAtUtc: "2026-10-14T14:05:00Z",
    activeVersionNumber: null,
    publishedAtUtc: null,
    publication: null,
  }),
  row("f-visita", "Visita a cliente", {
    prefix: "VIS",
    questionCount: 7,
    updatedAtUtc: "2026-10-08T17:20:00Z",
    activeVersionNumber: 3,
    publication: { state: "Publishing", versionNumber: 4 },
  }),
];

const paged = (items: FormSummaryResponse[], totalCount = items.length) => ({
  items,
  page: 1,
  pageSize: 10,
  totalCount,
  totalPages: Math.max(1, Math.ceil(totalCount / 10)),
  hasPrevious: false,
  hasNext: totalCount > 10,
});

const counts = vi.fn((_url: URL) => HttpResponse.json({ all: 4, deactivated: 0 }));
let requests: URL[] = [];

function serve(items: (url: URL) => FormSummaryResponse[] | Response = () => formsFixture) {
  requests = [];
  server.use(
    http.get("/api/organization/forms", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      const result = items(url);
      return result instanceof Response ? result : HttpResponse.json(paged(result));
    }),
    http.get("/api/organization/forms/filter-counts", ({ request }) => counts(new URL(request.url))),
  );
}

it("ordena por tareas pendientes y deja incluir un formulario dado de baja al filtrar", async () => {
  serve(() => [row("f-baja", "Formulario anterior", { pending: 3, deactivatedAtUtc: "2026-12-11T13:00:00Z" })]);
  const { user } = mountForms(formsMember(["forms.read", "formapprovals.decide"]), listPath);
  expect(await screen.findByRole("link", { name: "3 por aprobar" })).toHaveAttribute("href", "/org/formularios/f-baja/respuestas?vista=por-aprobar");
  expect(requests[0].searchParams.get("sort")).toBe("-pending");
  await user.click(screen.getByRole("button", { name: "Estado" }));
  await user.click(await screen.findByRole("option", { name: "Con algo por aprobar" }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("pendingApproval"));
  expect(await screen.findByText("1 formulario con algo por aprobar")).toBeVisible();
});

/** Las celdas de la fila de un formulario, como se leen. */
async function rowCells(name: string) {
  const row = (await screen.findByRole("button", { name })).closest("tr")!;
  return within(row).getAllByRole("cell").map((cell) => cell.textContent);
}

/** La ficha breve: sus datos, por rótulo. */
async function openCard(user: ReturnType<typeof mountForms>["user"], name: string) {
  await user.click(await screen.findByRole("button", { name }));
  const dialog = await screen.findByRole("dialog", { name: "Formulario" });
  await within(dialog).findByText("Para quién es");
  const data = Object.fromEntries(Array.from(dialog.querySelectorAll("dl > div")).map((item) => [item.querySelector("dt")!.textContent, item.querySelector("dd")!.textContent]));
  return { data, card: within(dialog) };
}

async function sortOptions(user: ReturnType<typeof mountForms>["user"]) {
  await user.click(screen.getByRole("button", { name: /^Ordenar por:/ }));
  const piece = within(await screen.findByRole("dialog", { name: "Ordenar por" }));
  await user.click(piece.getByRole("button", { name: /^Columna/ }));
  return within(await screen.findByRole("listbox", { name: "Columna" })).getAllByRole("option");
}

function asNarrowPhone320(): () => void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(max-width: 767px)" || query === "(max-width: 359px)",
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  return () => vi.unstubAllGlobals();
}

beforeAll(async () => {
  await import("./FormsPage");
  await import("./FormPage");
});

beforeEach(() => {
  counts.mockClear();
  server.use(http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })));
});

describe("Formularios (FRM-Formularios y M-FRM-Formularios)", () => {
  it("quien solo carga ve sus cantidades y un formulario solo para clientes apagado", async () => {
    const ownResponse = { id: "f-propio", name: "Control de vehículo", ownCount: 0, canLoad: true };
    const customers = { id: "f-clientes", name: "Encuesta de clientes", ownCount: 0, canLoad: false };
    server.use(http.get("/api/organization/forms/entry", () => HttpResponse.json({
      items: [ownResponse, customers], page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false,
    })));
    const { user } = mountForms(formsMember(["formrecords.create"]), listPath);
    const link = await screen.findByRole("link", { name: "Control de vehículo" });
    expect(link).toHaveAttribute("href", `${listPath}/f-propio/respuestas`);
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Formulario↑", "Mi última carga", "Acciones"]);
    // Sin leer el diseño no hay ficha breve: el nombre es un enlace a sus cargas.
    expect(screen.queryByRole("button", { name: "Control de vehículo" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Todavía no cargaste")).toHaveLength(2);
    expect(screen.queryByRole("columnheader", { name: "Respuestas" })).not.toBeInTheDocument();
    screen.getByRole("button", { name: "Acciones de Encuesta de clientes" }).focus();
    await user.keyboard("{Enter}");
    const load = await screen.findByRole("menuitem", { name: "Cargar" });
    expect(load).toHaveAttribute("aria-disabled", "true");
    expect(load).toHaveAccessibleDescription("Es solo para clientes: se responde por WhatsApp.");
    // El foco abre la ayuda del motivo. Escape la cierra primero y después sale del menú.
    await user.keyboard("{Escape}{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("quien solo carga puede seguir escribiendo después de borrar una búsqueda sin resultados", async () => {
    server.use(http.get("/api/organization/forms/entry", ({ request }) => {
      const query = new URL(request.url).searchParams;
      const items = query.get("search") || query.get("status") ? [] : [{ id: "f-propio", name: "Control de vehículo", ownCount: 0, canLoad: true }];
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }));
    const { user } = mountForms(formsMember(["formrecords.create"]), listPath);
    await screen.findByRole("link", { name: "Control de vehículo" });
    const search = screen.getByRole("searchbox", { name: "Buscar formulario" });
    await user.type(search, "zzz");
    expect(await screen.findByText("Ningún formulario coincide con los filtros.")).toBeVisible();
    await user.clear(search);
    // Hasta que sale la consulta nueva, la lista todavía muestra la búsqueda anterior: no es que no haya formularios.
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 150)); });
    await user.type(search, "Stock");
    expect(screen.getByRole("searchbox", { name: "Buscar formulario" })).toHaveValue("Stock");
  });

  it("en el teléfono, quien solo carga llega a Cargar desde el ⋮ de la fila", async () => {
    const restore = asPhone();
    try {
      server.use(http.get("/api/organization/forms/entry", () => HttpResponse.json({
        items: [{ id: "f-propio", name: "Control de vehículo", ownCount: 2, canLoad: true, lastOwn: { id: "r-2", displayNumber: "VEH-000002", submittedAtUtc: "2026-10-02T12:15:00Z" } }],
        page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false,
      })), http.get("/api/organization/forms/f-propio/entry", () => new HttpResponse(null, { status: 404 })));
      const { container, router, user } = mountForms(formsMember(["formrecords.create"]), listPath);
      expect(await screen.findByRole("link", { name: "Control de vehículo" })).toHaveAttribute("href", `${listPath}/f-propio/respuestas`);
      expect(screen.getByRole("link", { name: "VEH-000002" })).toHaveAttribute("href", `${listPath}/f-propio/respuestas?respuesta=r-2`);
      expect(await axe(container)).toHaveNoViolations();
      await user.click(screen.getByRole("button", { name: "Acciones de Control de vehículo" }));
      await user.click(await screen.findByRole("menuitem", { name: "Cargar" }));
      await waitFor(() => expect(router.state.location.pathname).toBe(`${listPath}/f-propio/cargar`));
    } finally {
      restore();
    }
  });

  it.each([false, true])("la ficha dice dónde se completa, y se puede ordenar por eso, solo con un número conectado (%s)", async (whatsAppConnected) => {
    const known = { ...row("f-propio", "Pedido de materiales", { appOnly: true, canLoad: true }), whatsAppConnected };
    serve(() => [known]);
    const { user } = mountForms(formsMember(["forms.read", "formrecords.create"]), listPath);
    const { data, card } = await openCard(user, "Pedido de materiales");
    expect(data["Dónde se completa"]).toBe(whatsAppConnected ? "Solo en la app" : undefined);
    expect(data["Estado"]).toBe("Publicado · versión 1");
    await user.click(card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect((await sortOptions(user)).map((option) => option.textContent))
      .toEqual(["Formulario", "Preguntas", "Estado", ...(whatsAppConnected ? ["Dónde se completa"] : []), "Último cambio"]);
    if (!whatsAppConnected) return;
    await user.click(screen.getByRole("option", { name: "Dónde se completa" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toMatch(/^-?appOnly$/u));
  });

  it("muestra el resumen de filter-counts, cada estado de En WhatsApp (con la (i) si falló con versión activa) y filtra por Estado sin cantidades (262)", async () => {
    serve();
    const { container, router, user } = mountForms(formDesigner, listPath);

    expect(await screen.findByRole("heading", { level: 1, name: "Formularios" })).toBeVisible();
    expect(await screen.findByText("4 activos")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Control de vehículo" })).toBeVisible();
    screen.getByRole("button", { name: "Nuevo formulario" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(await screen.findByRole("menuitem", { name: "Desde cero" })).toHaveAttribute("href", `${listPath}/nuevo`);
    expect(screen.getByRole("menuitem", { name: "Desde una plantilla" })).toHaveAttribute("href", `${listPath}/biblioteca`);
    await user.keyboard("{Escape}");

    const vehiculoRow = screen.getByRole("button", { name: "Control de vehículo" }).closest("tr")!;
    expect(within(vehiculoRow).getByText("No se pudo publicar")).toBeVisible();
    expect(within(vehiculoRow).getByRole("img", { name: "La versión 2 publicada sigue activa." })).toBeVisible();

    // Publicado es lo habitual: el punto al lado del nombre y la versión. Lo demás se escribe.
    expect(await rowCells("Entrega de pedido")).toEqual(["Entrega de pedido\u00a0Publicado", "Versión 1", ""]);
    expect(await rowCells("Reclamo")).toEqual(["Reclamo", "Borrador", ""]);

    const visitaRow = screen.getByRole("button", { name: "Visita a cliente" }).closest("tr")!;
    expect(within(visitaRow).getByText("Publicando la versión 4")).toBeVisible();
    // Tablero FRM-Formularios: mientras se publica, el punto va en ámbar (atención), no en el celeste de «pendiente».
    expect(within(visitaRow).getByText("Publicando la versión 4").parentElement!.querySelector('[data-slot="status-dot"]'))
      .toHaveClass("bg-[var(--punto-alerta)]");

    expect(await axe(container)).toHaveNoViolations();

    // 262: filtro «Estado» en la pieza, sin cantidades, con «Dados de baja» (E17, FRM-Formularios-17).
    await user.click(screen.getByRole("button", { name: "Estado" }));
    const statuses = await screen.findByRole("listbox");
    expect(within(statuses).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Activos",
      "Publicados",
      "Borradores",
      "Dados de baja",
    ]);
    await user.click(within(statuses).getByRole("option", { name: "Publicados" }));
    await waitFor(() => expect(router.state.location.search).toContain("status=Published"));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Published"));

    await user.click(screen.getByRole("button", { name: "Publicados" }));
    const statusesAgain = await screen.findByRole("listbox");
    await user.click(within(statusesAgain).getByRole("option", { name: "Borradores" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("status")).toBe("Drafts"));
    expect(counts).toHaveBeenCalledTimes(1);
    expect([...counts.mock.calls[0]![0].searchParams.keys()]).toEqual([]);
  });

  it("muestra Sin confirmar y Necesita revisión, y no pone la (i) si falló sin versión activa previa", async () => {
    serve(() => [
      row("f-unconfirmed", "Relevamiento", { activeVersionNumber: null, status: "Draft", publication: { state: "Unconfirmed", versionNumber: 1 } }),
      row("f-review", "Inspección", { activeVersionNumber: 1, publication: { state: "NeedsReview", versionNumber: 2 } }),
      row("f-failed-first", "Alta de cliente", { activeVersionNumber: null, status: "Draft", publication: { state: "Failed", versionNumber: 1 } }),
    ]);
    mountForms(formDesigner, listPath);

    expect(await screen.findByText("Sin confirmar · versión 1")).toBeVisible();
    expect(screen.getByText("Necesita revisión · versión 2")).toBeVisible();
    const firstFailedRow = screen.getByRole("button", { name: "Alta de cliente" }).closest("tr")!;
    expect(within(firstFailedRow).getByText("No se pudo publicar")).toBeVisible();
    expect(within(firstFailedRow).queryByRole("img")).not.toBeInTheDocument();
  });

  it("ordena por el nombre desde su encabezado y por lo demás desde «Ordenar por», volviendo a la página 1 (264)", async () => {
    serve();
    const { router, user } = mountForms(formDesigner, `${listPath}?page=2`);
    await screen.findByRole("button", { name: "Control de vehículo" });
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("name");
    expect(requests.at(-1)?.searchParams.get("page")).toBe("2");
    expect((await sortOptions(user)).map((option) => option.textContent)).toEqual(["Formulario", "Preguntas", "Estado", "Último cambio"]);
    await user.click(screen.getByRole("option", { name: "Último cambio" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-updatedAtUtc"));
    expect(requests.at(-1)?.searchParams.get("page")).toBe("1");
    expect(router.state.location.search).toContain("sort=-updatedAtUtc");
    expect(screen.getByRole("button", { name: "Ordenar por: Último cambio, más reciente primero", hidden: true })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(await screen.findByRole("button", { name: "Formulario" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("name"));
  });

  it("la ficha relee la fila y, si ya no está, avisa y vuelve a leer la lista", async () => {
    let gone = false;
    serve(() => gone ? formsFixture.slice(1) : formsFixture);
    const { container, user } = mountForms(formDesigner, listPath);
    const name = await screen.findByRole("button", { name: "Entrega de pedido" });
    const { data, card } = await openCard(user, "Entrega de pedido");
    expect(data).toEqual({ Estado: "Publicado · versión 1", "Para quién es": "Empleados", Preguntas: "5", "Último cambio": "02/10/2026, 09:15" });
    expect(card.getByRole("link", { name: "Editar" })).toHaveAttribute("href", `${listPath}/f-entrega`);
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();
    await user.click(card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    await waitFor(() => expect(name).toHaveFocus());

    gone = true;
    await user.click(screen.getByRole("button", { name: "Control de vehículo" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Control de vehículo" })).not.toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("dos formularios con el mismo nombre se distinguen por su prefijo en la fila, el ⋮ y la ficha", async () => {
    serve(() => [row("a", "Visita", { prefix: "VIS" }), row("b", "Visita", { prefix: "OBR" })]);
    const { user } = mountForms(formDesigner, listPath);
    expect(await screen.findByRole("button", { name: "Acciones de Visita · OBR" })).toBeVisible();
    const { card } = await openCard(user, "Visita · OBR");
    expect(card.getByText("Visita · OBR")).toBeVisible();
    expect(card.getByRole("link", { name: "Editar" })).toHaveAttribute("href", `${listPath}/b`);
  });

  it("la ficha lleva a /org/formularios/:id en su pestaña «Diseño» sin barra de pestañas (193 y 275)", async () => {
    const detail: FormDetailResponse = {
      id: "f-entrega",
      name: "Entrega de pedido",
      prefix: "ENT",
      prefixLocked: true,
      audience: "Customers",
      submitLabel: "Enviar",
      questions: [],
      titles: [],
      activeVersion: { id: "v-1", number: 1, publishedAtUtc: "2026-10-02T12:15:00Z" },
      publication: null,
      canManage: true,
      canPublish: true,
      hasConnectedNumber: true,
      hasRecords: false,
      modifiedAtUtc: "2026-10-02T12:15:00Z",
      modifiedBy: "Lucía Fernández",
      version: 1,
    };
    serve();
    server.use(http.get("/api/organization/forms/f-entrega", () => HttpResponse.json(detail)));

    const { router, user } = mountForms(formDesigner, listPath);
    const { card } = await openCard(user, "Entrega de pedido");
    await user.click(card.getByRole("link", { name: "Editar" }));

    expect(router.state.location.pathname).toBe(`${listPath}/f-entrega`);
    // Mientras lee la ficha, el esqueleto ya lleva el encabezado con el nombre del listado; con la ficha leída, el editor
    // dibuja el suyo y el del esqueleto sale del documento: se busca de nuevo en cada intento, con el editor ya a la vista.
    expect(await screen.findByRole("group", { name: "Partes del diseño" })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Entrega de pedido" })).toBeVisible());
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("con solo «Ver formularios» oculta «Nuevo formulario»; sin «Ver formularios» muestra «No tenés permiso.» dentro del marco (290)", async () => {
    serve();
    const readOnly = mountForms(formReader, listPath);
    expect(await screen.findByRole("button", { name: "Control de vehículo" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    readOnly.unmount();

    const forbidden = mountForms(catalogsOnlyReader, listPath);
    expect(await screen.findByRole("heading", { level: 1, name: "Formularios" })).toBeVisible();
    expect(screen.getByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    expect(await axe(forbidden.container)).toHaveNoViolations();
  });

  it("vacío, sin coincidencias, error y 429 muestran cada estado del tablero", async () => {
    counts.mockImplementationOnce(() => HttpResponse.json({ all: 0, deactivated: 0 }));
    serve(() => []);
    const empty = mountForms(formDesigner, listPath);
    expect(await screen.findByText("Todavía no hay formularios.")).toBeVisible();
    expect(await screen.findByText("Sin formularios")).toBeVisible();
    expect(screen.queryByRole("searchbox", { name: "Buscar formulario" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Paginado" })).not.toBeInTheDocument();
    empty.unmount();

    serve((url) => (url.searchParams.get("search") ? [] : formsFixture));
    const noMatches = mountForms(formDesigner, `${listPath}?search=inspeccion`);
    expect(await screen.findByText("Ningún formulario coincide con los filtros.")).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Buscar formulario" })).toBeVisible();
    await noMatches.user.click(screen.getAllByRole("button", { name: "Limpiar filtros" }).at(-1)!);
    expect(await screen.findByRole("button", { name: "Control de vehículo" })).toBeVisible();
    noMatches.unmount();

    serve(() => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 }));
    const failed = mountForms(formDesigner, listPath);
    expect(await screen.findByText("No pudimos cargar los formularios.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeVisible();
    // Tablero FRM-Formularios «Error» y «Cargando»: la banda va sin resumen, aunque filter-counts haya respondido.
    await expect(screen.findByText("4 activos", {}, { timeout: 300 })).rejects.toThrow();
    failed.unmount();

    serve();
    server.use(http.get("/api/organization/forms", () => new Promise<never>(() => {})));
    const loading = mountForms(formDesigner, listPath);
    await waitFor(() => expect(counts).toHaveBeenCalled());
    await expect(screen.findByText("4 activos", {}, { timeout: 300 })).rejects.toThrow();
    loading.unmount();

    serve(() => HttpResponse.json(
      { status: 429, code: "Security.RateLimit.Exceeded", title: "Too Many Requests", detail: "Hiciste muchos pedidos." },
      { status: 429, headers: { "Retry-After": "30" } },
    ));
    mountForms(formDesigner, listPath);
    expect(await screen.findByRole("button", { name: /^Reintentá en 0:[23]\d$/ })).toBeDisabled();
  });

  it("en el teléfono la fila lleva el nombre y su versión o estado; «Nuevo formulario» va en la banda, y a 320 px vacío quedan el buscador y «Filtros»", async () => {
    const restore390 = asPhone();
    try {
      serve();
      const { container, unmount, user } = mountForms(formDesigner, listPath);
      const item = (await screen.findByRole("button", { name: "Control de vehículo" })).closest("li")!;
      expect(within(item).getByText("No se pudo publicar")).toBeVisible();
      expect(within(item).getByRole("img", { name: "La versión 2 publicada sigue activa." })).toBeVisible();
      expect(within(screen.getByRole("button", { name: "Entrega de pedido" }).closest("li")!).getByText("Versión 1")).toBeVisible();
      expect(screen.getByRole("searchbox", { name: "Buscar formulario" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Filtros de formularios" })).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Nuevo formulario" }));
      const create = within(await screen.findByRole("dialog", { name: "Nuevo formulario" }));
      expect(create.getByRole("link", { name: "Desde cero" })).toHaveAttribute("href", `${listPath}/nuevo`);
      expect(create.getByRole("link", { name: "Desde una plantilla" })).toHaveAttribute("href", `${listPath}/biblioteca`);
      await user.keyboard("{Escape}");
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    } finally {
      restore390();
    }

    const restore320 = asNarrowPhone320();
    try {
      counts.mockImplementationOnce(() => HttpResponse.json({ all: 0, deactivated: 0 }));
      serve(() => []);
      const { container } = mountForms(formDesigner, listPath);
      expect(await screen.findByText("Todavía no hay formularios.")).toBeVisible();
      expect(screen.getByRole("searchbox", { name: "Buscar formulario" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Filtros de formularios" })).toBeVisible();
      expect(screen.queryByRole("button", { name: /^Ordenar por/ })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore320();
    }
  });

  it("con formrecords.read y forms.read la ficha muestra Respuestas, Última respuesta y Recibida, cada enlace abre su destino (275) y se ordena por ellas (264)", async () => {
    const withRecordsFixture: FormSummaryResponse[] = [
      row("f-vehiculo", "Control de vehículo", {
        prefix: "VEH",
        questionCount: 7,
        updatedAtUtc: "2026-10-12T20:40:00Z",
        activeVersionNumber: 2,
        publication: { state: "Failed", versionNumber: 3 },
        recordCount: 31,
        lastRecord: { id: "rec-31", displayNumber: "VEH-000031", submittedAtUtc: "2026-10-12T21:05:00Z" },
      }),
      row("f-entrega", "Entrega de pedido", {
        prefix: "ENT",
        questionCount: 5,
        updatedAtUtc: "2026-10-02T12:15:00Z",
        activeVersionNumber: 1,
        publication: null,
        recordCount: 1248,
        lastRecord: { id: "rec-48", displayNumber: "ENT-000048", submittedAtUtc: "2026-10-14T13:05:00Z" },
      }),
      row("f-reclamo", "Reclamo", {
        prefix: "REC",
        status: "Draft",
        questionCount: 4,
        updatedAtUtc: "2026-10-14T14:05:00Z",
        activeVersionNumber: null,
        publishedAtUtc: null,
        publication: null,
        recordCount: 0,
        lastRecord: null,
      }),
    ];
    serve(() => withRecordsFixture);
    const fullDesigner = formsMember(["forms.read", "forms.manage", "formrecords.read"]);
    const { container, router, user } = mountForms(fullDesigner, `${listPath}?page=2`);

    const { data, card } = await openCard(user, "Control de vehículo");
    expect(data).toMatchObject({ Respuestas: "31", "Última respuesta": "VEH-000031", Recibida: "12/10/2026, 18:05" });
    expect(card.getByRole("link", { name: "31" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
    expect(card.getByRole("link", { name: "VEH-000031" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas?respuesta=rec-31`);
    expect(await axe(container.ownerDocument.body)).toHaveNoViolations();
    await user.click(card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);

    // Un borrador no tiene planilla: la cantidad va sin enlace.
    const draft = await openCard(user, "Reclamo");
    expect(draft.data).toMatchObject({ Respuestas: "0", "Última respuesta": "—", Recibida: "—" });
    expect(draft.card.queryByRole("link", { name: "0" })).not.toBeInTheDocument();
    await user.click(draft.card.getAllByRole("button", { name: "Cerrar" }).at(-1)!);

    // 264: el sentido útil primero, y vuelve a la página 1.
    expect((await sortOptions(user)).map((option) => option.textContent)).toEqual(["Formulario", "Estado", "Respuestas", "Última respuesta", "Recibida"]);
    await user.click(screen.getByRole("option", { name: "Recibida" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-lastRecordAtUtc"));
    expect(requests.at(-1)?.searchParams.get("page")).toBe("1");
    expect(router.state.location.search).toContain("sort=-lastRecordAtUtc");
  });

  it("quien solo tiene formrecords.read lee /overview, no pide filter-counts, filtra Activos o Dados de baja (E17) y el nombre abre Respuestas sin pedir el formulario (275)", async () => {
    const overviewCalls: URL[] = [];
    const formsCalls = vi.fn();
    server.use(
      http.get("/api/organization/forms", () => {
        formsCalls();
        return HttpResponse.json({ status: 403, title: "Forbidden" }, { status: 403 });
      }),
      http.get("/api/organization/forms/overview", ({ request }) => {
        const url = new URL(request.url);
        overviewCalls.push(url);
        return HttpResponse.json({
          items: [
            {
              id: "f-vehiculo",
              name: "Control de vehículo",
              prefix: "VEH",
              recordCount: 31,
              lastRecord: { id: "rec-31", displayNumber: "VEH-000031", submittedAtUtc: "2026-10-12T21:05:00Z" },
            },
            {
              id: "f-entrega",
              name: "Entrega de pedido",
              prefix: "ENT",
              recordCount: 48,
              lastRecord: { id: "rec-48", displayNumber: "ENT-000048", submittedAtUtc: "2026-10-14T13:05:00Z" },
            },
            {
              id: "f-visita",
              name: "Visita a cliente",
              prefix: "VIS",
              recordCount: 0,
              lastRecord: null,
            },
          ],
          page: 1,
          pageSize: 10,
          totalCount: 3,
          totalPages: 1,
          hasPrevious: false,
          hasNext: false,
        });
      }),
    );

    const recordsOnlyReader = formsMember(["formrecords.read"]);
    const { container, user } = mountForms(recordsOnlyReader, `${listPath}?sort=status`);

    expect(await screen.findByText("3 activos")).toBeVisible();
    expect(overviewCalls.at(0)?.searchParams.get("sort")).toBe("name");
    expect(formsCalls).not.toHaveBeenCalled();
    expect(counts).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Formulario↑", "Respuestas"]);

    const vehiculoLink = screen.getByRole("link", { name: "Control de vehículo" });
    expect(vehiculoLink).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
    const vehiculoRow = vehiculoLink.closest("tr")!;
    expect(within(vehiculoRow).getByText("31")).toBeVisible();

    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Respuestas" }));
    await waitFor(() => expect(overviewCalls.at(-1)?.searchParams.get("sort")).toBe("-recordCount"));
    expect(overviewCalls.every((url) => !url.searchParams.has("status"))).toBe(true);

    // E17 (FRM-Formularios-17 «Quien solo ve respuestas: dados de baja»): sin «Estado» no llegaría a las respuestas de un
    // dado de baja; solo Activos y Dados de baja, porque no ve si un formulario está publicado o en borrador.
    await user.click(screen.getByRole("button", { name: "Estado" }));
    const statuses = await screen.findByRole("listbox");
    expect(within(statuses).getAllByRole("option").map((option) => option.textContent)).toEqual(["Activos", "Dados de baja"]);
    await user.click(within(statuses).getByRole("option", { name: "Dados de baja" }));
    await waitFor(() => expect(overviewCalls.at(-1)?.searchParams.get("status")).toBe("Deactivated"));
    expect(await screen.findByText("3 dados de baja")).toBeVisible();
    expect(counts).not.toHaveBeenCalled();
  });

  it("en el teléfono, quien solo ve respuestas va directo a la planilla, con cuántas hay", async () => {
    const restore390 = asPhone();
    try {
      server.use(http.get("/api/organization/forms/overview", () => HttpResponse.json({
        items: [{ id: "f-vehiculo", name: "Control de vehículo", prefix: "VEH", recordCount: 31,
          lastRecord: { id: "rec-31", displayNumber: "VEH-000031", submittedAtUtc: "2026-10-12T21:05:00Z" } }],
        page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false,
      })));
      const { container } = mountForms(formsMember(["formrecords.read"]), listPath);
      const link = await screen.findByRole("link", { name: "Control de vehículo" });
      expect(link).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
      expect(within(link.closest("li")!).getByText("31 respuestas")).toBeVisible();
      // E17: también quien solo ve respuestas filtra por «Estado».
      expect(screen.getByRole("button", { name: "Filtros de formularios" })).toBeVisible();
      expect(screen.queryByRole("button", { name: /^Acciones de / })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore390();
    }
  });
});

// responsive.md: en el teléfono la banda guarda su lugar mientras carga y no se dibuja sin nada adentro.
describe("Formularios: la banda del teléfono de quien no crea", () => {
  const band = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-slot=page-cover]");
  const failure = () => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 });
  const ownForms = [{ id: "f-visita", name: "Visita a cliente", ownCount: 2, canLoad: true }, { id: "f-propio", name: "Control de vehículo", ownCount: 0, canLoad: true }];
  let restore: () => void;
  beforeEach(() => { restore = asPhone(); });
  afterEach(() => restore());

  it.each([
    ["ve los formularios", ["forms.read"], "forms"],
    ["solo ve respuestas", ["formrecords.read"], "forms/overview"],
    ["solo carga", ["formrecords.create"], "forms/entry"],
    ["solo aprueba", ["formapprovals.decide"], "forms/pending"],
  ] as const)("si la lista no carga, a quien %s no le queda una vacía", async (_who, permissions, path) => {
    serve();
    server.use(http.get(`/api/organization/${path}`, failure));
    const { container } = mountForms(formsMember(permissions), listPath);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
    expect(band(container)).toBeNull();
  });

  it("si solo falla la cuenta, la lista se ve sin una banda vacía", async () => {
    serve();
    server.use(http.get("/api/organization/forms/filter-counts", failure));
    const { container } = mountForms(formReader, listPath);
    expect(await screen.findByRole("button", { name: "Control de vehículo" })).toBeVisible();
    await waitFor(() => expect(band(container)).toBeNull());
  });

  it("quien solo aprueba ve la lista sin banda, tampoco mientras carga", async () => {
    let answer!: () => void;
    const waiting = new Promise<void>((resolve) => { answer = resolve; });
    server.use(http.get("/api/organization/forms/pending", async () => {
      await waiting;
      return HttpResponse.json({ items: [{ id: "f-visita", name: "Visita a cliente", pending: 1 }], page: 1, pageSize: 10, totalCount: 1,
        totalPages: 1, hasPrevious: false, hasNext: false });
    }));
    const { container } = mountForms(formsMember(["formapprovals.decide"]), listPath);
    expect(await screen.findByRole("searchbox", { name: "Buscar formulario" })).toBeVisible();
    expect(band(container)).toBeNull();
    answer();
    expect(await screen.findByText("1 por aprobar")).toBeVisible();
    expect(band(container)).toBeNull();
  });

  it("quien solo carga sigue leyendo cuántos hay mientras busca, y sin esa cuenta no queda una banda vacía", async () => {
    let countFails = false;
    server.use(http.get("/api/organization/forms/entry", ({ request }) => {
      const search = new URL(request.url).searchParams.get("search");
      if (!search && countFails) return failure();
      const items = ownForms.filter(({ name }) => name.toLowerCase().includes(search ?? ""));
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }));
    const me = formsMember(["formrecords.create"]);
    const { container, unmount, user } = mountForms(me, listPath);
    await waitFor(() => expect(band(container)).toHaveTextContent("2 activos"));
    await user.type(screen.getByRole("searchbox", { name: "Buscar formulario" }), "visita");
    await waitFor(() => expect(screen.queryByRole("link", { name: "Control de vehículo" })).not.toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Visita a cliente" })).toBeVisible();
    expect(band(container)).toHaveTextContent("2 activos");
    unmount();

    // Sin lo que ya había leído, la cuenta puede fallar.
    countFails = true;
    const searched = mountForms(me, `${listPath}?search=visita`);
    expect(await screen.findByRole("link", { name: "Visita a cliente" })).toBeVisible();
    await waitFor(() => expect(band(searched.container)).toBeNull());
  });

  it("quien aprueba sigue leyendo cuántos esperan mientras busca entre ellos, y no se cuentan de más en otro estado", async () => {
    serve((url) => (url.searchParams.get("search") ? [] : [row("f-visita", "Visita a cliente", { pending: 1 })]));
    const me = formsMember(["forms.read", "formapprovals.decide"]);
    const { container, unmount, user } = mountForms(me, `${listPath}?status=pendingApproval`);
    await waitFor(() => expect(band(container)).toHaveTextContent("1 formulario con algo por aprobar"));
    await user.type(screen.getByRole("searchbox", { name: "Buscar formulario" }), "zona");
    expect(await screen.findByText("Ningún formulario coincide con los filtros.")).toBeVisible();
    expect(band(container)).toHaveTextContent("1 formulario con algo por aprobar");
    unmount();

    requests = [];
    const active = mountForms(me, `${listPath}?search=zona`);
    expect(await screen.findByText("Ningún formulario coincide con los filtros.")).toBeVisible();
    await waitFor(() => expect(band(active.container)).toHaveTextContent("4 activos"));
    expect(requests.map((url) => url.searchParams.get("search"))).toEqual(["zona"]);
  });
});

// E17 F2 (tableros FRM-Formularios-17 y M-FRM-Formularios-17): «Dados de baja» en «Estado», «De baja · versión 2» con su (i)
// y el ⋮ de cada fila, por estado y permiso.
describe("Formularios: el ciclo de vida en la lista (E17)", () => {
  const lifecycleFixture: FormSummaryResponse[] = [
    row("f-entrega", "Entrega de pedido", { prefix: "ENT", openSends: 0 }),
    row("f-inspeccion", "Inspección de obra", { prefix: "INS", openSends: 2 }),
    row("f-reclamo", "Reclamo", { prefix: "REC", status: "Draft", activeVersionNumber: null, publishedAtUtc: null }),
    row("f-relevamiento", "Relevamiento de obra", {
      prefix: "REL",
      activeVersionNumber: 2,
      deactivatedAtUtc: "2026-10-09T13:12:00Z",
      hasRecords: true,
      openSends: 2,
      retirement: { state: "Pending" },
    }),
    row("f-visita", "Visita a cliente", {
      prefix: "VIS",
      activeVersionNumber: 3,
      hasRecords: true,
      openSends: 0,
      publication: { state: "Publishing", versionNumber: 4 },
    }),
  ];

  const solelyPublisher = formsMember(["forms.read", "forms.publish"]);

  /** El nombre de cada opción del menú y, si va apagada, su motivo (su descripción); si no, `null`. */
  const optionsOf = (menu: HTMLElement) => within(menu).getAllByRole("menuitem").map((item) => [
    item.getAttribute("aria-label"),
    item.getAttribute("aria-disabled") === "true" ? document.getElementById(item.getAttribute("aria-describedby") ?? "")?.textContent ?? "" : null,
  ]);

  /** Abre el ⋮ de una fila con el teclado y devuelve sus opciones. */
  async function openRowMenu(user: ReturnType<typeof mountForms>["user"], name: string) {
    screen.getByRole("button", { name: `Acciones de ${name}` }).focus();
    await user.keyboard("{Enter}");
    return optionsOf(await screen.findByRole("menu"));
  }

  async function closeRowMenu(user: ReturnType<typeof mountForms>["user"]) {
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  }

  it("con «Administrar» y «Publicar»: cada fila ofrece lo suyo, apaga Borrar y Dar de baja con su motivo (43 y 132), dice la baja con su (i) y resume «5 activos · 1 dado de baja»", async () => {
    counts.mockImplementation(() => HttpResponse.json({ all: 5, deactivated: 1 }));
    try {
      serve(() => lifecycleFixture);
      const { container, user } = mountForms(formDesigner, listPath);

      expect(await screen.findByText("5 activos")).toBeVisible();
      expect(screen.getByText("1 dado de baja")).toBeVisible();

      const relevamientoRow = (await screen.findByRole("button", { name: "Relevamiento de obra" })).closest("tr")!;
      expect(within(relevamientoRow).getByText("De baja · versión 2")).toBeVisible();
      expect(within(relevamientoRow).getByRole("img", { name: "Se deprecan en WhatsApp cuando venzan los 2 envíos abiertos." })).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();

      expect(await openRowMenu(user, "Entrega de pedido")).toEqual([["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Copiar", null], ["Dar de baja", null], ["Borrar", null]]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Inspección de obra")).toEqual([
        ["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Copiar", null], ["Dar de baja", null], ["Borrar", "Tiene envíos abiertos y no se puede borrar."],
      ]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Reclamo")).toEqual([["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Copiar", null], ["Borrar", null]]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Relevamiento de obra")).toEqual([
        ["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Reactivar", null], ["Copiar", null], ["Borrar", "Tiene respuestas y no se puede borrar."],
      ]);
      await closeRowMenu(user);
      // Mientras se publica, Dar de baja espera; Borrar dice primero las respuestas, que no se resuelven esperando.
      expect(await openRowMenu(user, "Visita a cliente")).toEqual([
        ["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Copiar", null], ["Dar de baja", "Se está publicando la versión 4."], ["Borrar", "Tiene respuestas y no se puede borrar."],
      ]);
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      counts.mockImplementation(() => HttpResponse.json({ all: 4, deactivated: 0 }));
    }
  });

  it("sin «Administrar formularios» el ⋮ dice Ver: con «Publicar», Dar de baja y Reactivar; en solo lectura no hay ⋮ y la ficha lleva al formulario", async () => {
    serve(() => lifecycleFixture);
    const publisher = mountForms(solelyPublisher, listPath);
    await screen.findByRole("button", { name: "Entrega de pedido" });
    expect(screen.queryByRole("button", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    expect(await openRowMenu(publisher.user, "Entrega de pedido")).toEqual([["Ver detalle", null], ["Ver formulario", null], ["Dar de baja", null]]);
    await closeRowMenu(publisher.user);
    expect(await openRowMenu(publisher.user, "Relevamiento de obra")).toEqual([["Ver detalle", null], ["Ver formulario", null], ["Reactivar", null]]);
    await closeRowMenu(publisher.user);
    expect(await openRowMenu(publisher.user, "Reclamo")).toEqual([["Ver detalle", null], ["Ver formulario", null]]);
    publisher.unmount();

    // En solo lectura no va la columna del ⋮: la consulta ya está en el nombre.
    const reader = mountForms(formReader, listPath);
    const name = await screen.findByRole("button", { name: "Relevamiento de obra" });
    expect(screen.queryByRole("columnheader", { name: "Acciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Acciones de / })).not.toBeInTheDocument();
    await reader.user.click(name);
    await reader.user.click(await screen.findByRole("link", { name: "Ver formulario" }));
    await waitFor(() => expect(reader.router.state.location.pathname).toBe(`${listPath}/f-relevamiento`));
    reader.unmount();

    // En el teléfono, la tarjeta tampoco lleva el ⋮.
    const restore390 = asPhone();
    try {
      mountForms(formReader, listPath);
      expect(await screen.findByRole("button", { name: "Relevamiento de obra" })).toBeVisible();
      expect(screen.queryByRole("button", { name: /^Acciones de / })).not.toBeInTheDocument();
    } finally {
      restore390();
    }
  });

  it("«Reactivar» lleva al formulario y pide abrir ahí su diálogo (131); mientras se reactiva, espera a la publicación", async () => {
    const detail: FormDetailResponse = {
      id: "f-relevamiento",
      name: "Relevamiento de obra",
      prefix: "REL",
      prefixLocked: true,
      audience: "Employees",
      submitLabel: "Enviar",
      questions: [],
      titles: [],
      activeVersion: { id: "v-2", number: 2, publishedAtUtc: "2026-09-30T13:15:00Z" },
      publication: null,
      canManage: true,
      canPublish: true,
      hasConnectedNumber: true,
      hasRecords: true,
      deactivated: { byName: "Lucía Fernández", atUtc: "2026-10-09T13:12:00Z" },
      retirement: { state: "Pending" },
      modifiedAtUtc: "2026-10-09T19:30:00Z",
      modifiedBy: "Lucía Fernández",
      version: 4,
    };
    const reactivating = row("f-reactivando", "Control de vehículo", {
      prefix: "VEH",
      activeVersionNumber: 2,
      deactivatedAtUtc: "2026-10-09T13:12:00Z",
      publication: { state: "Publishing", versionNumber: 3 },
    });
    serve(() => [...lifecycleFixture, reactivating]);
    server.use(
      http.get("/api/organization/forms/f-relevamiento", () => HttpResponse.json(detail)),
      http.post("/api/organization/forms/f-relevamiento/publication-checks", () => HttpResponse.json({
        contentHash: "hash-v3", canPublish: true, nextVersionNumber: 3, hasConnectedNumber: true, hasAccountWithoutFlow: false,
        issues: [], changes: [], warnings: [], nextRecordNumber: "REL-000013", reactivates: true,
      })),
    );
    const { router, user } = mountForms(formDesigner, listPath);
    await screen.findByRole("button", { name: "Relevamiento de obra" });

    // Al reactivar, la etiqueta dice el estado de la publicación (175), y el ⋮ espera a que termine.
    const reactivatingRow = screen.getByRole("button", { name: "Control de vehículo" }).closest("tr")!;
    expect(within(reactivatingRow).getByText("Publicando la versión 3")).toBeVisible();
    expect(await openRowMenu(user, "Control de vehículo")).toEqual([
      ["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Reactivar", "Se está publicando la versión 3."], ["Copiar", null], ["Borrar", "Se está publicando la versión 3."],
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Reactivar" }));
    expect(router.state.location.pathname).toBe(listPath);
    await user.keyboard("{Escape}");
    await closeRowMenu(user);

    await openRowMenu(user, "Relevamiento de obra");
    await user.click(screen.getByRole("menuitem", { name: "Reactivar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${listPath}/f-relevamiento`));
    // El editor abre ahí «Reactivar «…»» (E17 · F5) y saca el pedido de la dirección, para que volver no lo repita.
    expect(await screen.findByRole("dialog", { name: "Reactivar «Relevamiento de obra»" })).toBeVisible();
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.getByRole("heading", { level: 1, name: "Relevamiento de obra", hidden: true })).toBeInTheDocument();
  });

  it("en el teléfono el ⋮ de la tarjeta abre la hoja: Borrar apagado, sin texto debajo, dice su motivo con un toque (211)", async () => {
    const restore = asPhone();
    try {
      serve(() => lifecycleFixture);
      const { container, user } = mountForms(formDesigner, listPath);
      const card = (await screen.findByRole("button", { name: "Relevamiento de obra" })).closest("li")!;
      expect(within(card).getByRole("img", { name: "Se deprecan en WhatsApp cuando venzan los 2 envíos abiertos." })).toBeVisible();

      await user.click(within(card).getByRole("button", { name: "Acciones de Relevamiento de obra" }));
      const sheet = await screen.findByRole("dialog", { name: "Relevamiento de obra" });
      expect(optionsOf(sheet)).toEqual([["Ver detalle", null], ["Editar", null], ["Carpetas…", null], ["Reactivar", null], ["Copiar", null], ["Borrar", "Tiene respuestas y no se puede borrar."]]);
      const remove = within(sheet).getByRole("menuitem", { name: "Borrar" });
      expect(remove).toHaveAttribute("aria-disabled", "true");
      expect(remove).toHaveAccessibleDescription("Tiene respuestas y no se puede borrar.");
      expect(screen.queryByText("Tiene respuestas y no se puede borrar.")).not.toBeVisible();
      await user.click(remove);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Tiene respuestas y no se puede borrar.");
      expect(sheet).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  it("«Dados de baja» filtra en el servidor y dice cuántos hay; sin activos pero con dados de baja, la barra queda para llegar a ellos", async () => {
    counts.mockImplementation(() => HttpResponse.json({ all: 0, deactivated: 1 }));
    try {
      const deactivatedOnly = lifecycleFixture.filter((form) => form.deactivatedAtUtc);
      serve((url) => (url.searchParams.get("status") === "Deactivated" ? deactivatedOnly : []));
      const { router, user } = mountForms(formDesigner, listPath);

      expect(await screen.findByText("Todavía no hay formularios.")).toBeVisible();
      expect(screen.getByText("0 activos")).toBeVisible();
      expect(screen.getByRole("searchbox", { name: "Buscar formulario" })).toBeVisible();

      await user.click(screen.getByRole("button", { name: "Estado" }));
      await user.click(within(await screen.findByRole("listbox")).getByRole("option", { name: "Dados de baja" }));
      await waitFor(() => expect(router.state.location.search).toContain("status=Deactivated"));
      expect(await screen.findByRole("button", { name: "Relevamiento de obra" })).toBeVisible();
      expect(requests.at(-1)?.searchParams.get("status")).toBe("Deactivated");
      expect(screen.getByText("1 dado de baja")).toBeVisible();
      expect(screen.queryByText("0 activos")).not.toBeInTheDocument();
    } finally {
      counts.mockImplementation(() => HttpResponse.json({ all: 4, deactivated: 0 }));
    }
  });

  it("quien solo ve respuestas y no tiene activos sigue viendo «Estado» si hay dados de baja", async () => {
    const overviewCalls: URL[] = [];
    server.use(http.get("/api/organization/forms/overview", ({ request }) => {
      const url = new URL(request.url);
      overviewCalls.push(url);
      const items = url.searchParams.get("status") === "Deactivated"
        ? [{ id: "f-relevamiento", name: "Relevamiento de obra", prefix: "REL", recordCount: 12, deactivatedAtUtc: "2026-10-09T13:12:00Z",
          lastRecord: { id: "rec-12", displayNumber: "REL-000012", submittedAtUtc: "2026-09-30T13:15:00Z" } }]
        : [];
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }));
    const { user } = mountForms(formsMember(["formrecords.read"]), listPath);

    expect(await screen.findByText("Todavía no hay formularios.")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Estado" })).toBeVisible();
    expect(screen.getByText("0 activos")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Estado" }));
    await user.click(within(await screen.findByRole("listbox")).getByRole("option", { name: "Dados de baja" }));
    expect(await screen.findByRole("link", { name: "Relevamiento de obra" })).toHaveAttribute("href", `${listPath}/f-relevamiento/respuestas`);
    expect(screen.getByText("1 dado de baja")).toBeVisible();
    expect(counts).not.toHaveBeenCalled();
  });
});
