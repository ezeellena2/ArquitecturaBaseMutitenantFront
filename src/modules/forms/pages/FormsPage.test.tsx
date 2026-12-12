import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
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
    expect(screen.getByRole("columnheader", { name: "Mis cargas" })).toBeVisible();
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

  it("en el teléfono pone Cargar en la cabecera de la tarjeta propia", async () => {
    const restore = asPhone();
    try {
      server.use(http.get("/api/organization/forms/entry", () => HttpResponse.json({
        items: [{ id: "f-propio", name: "Control de vehículo", ownCount: 0, canLoad: true }],
        page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false,
      })));
      mountForms(formsMember(["formrecords.create"]), listPath);
      const add = await screen.findByRole("link", { name: "Cargar Control de vehículo" });
      expect(add).toHaveAttribute("href", `${listPath}/f-propio/cargar`);
      expect(add).toHaveClass("h-11");
      const card = add.closest("li")!;
      expect(card.lastElementChild).toHaveClass("absolute", "right-1");
      expect(card.lastElementChild).toContainElement(add);
    } finally {
      restore();
    }
  });

  it.each([false, true])("muestra las columnas de Estado y Dónde se completa según la conexión %s", async (whatsAppConnected) => {
    const known = { ...row("f-propio", "Pedido de materiales", { appOnly: true, canLoad: true }), whatsAppConnected };
    serve(() => [known]);
    const { user } = mountForms(formsMember(["forms.read", "formrecords.create"]), listPath);
    await screen.findByRole("link", { name: "Pedido de materiales" });
    if (whatsAppConnected) {
      expect(screen.getByRole("columnheader", { name: "Estado" })).toBeVisible();
      expect(screen.getByText("Solo en la app")).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Dónde se completa" }));
      await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toMatch(/^-?appOnly$/u));
    } else {
      expect(screen.queryByRole("columnheader", { name: "Estado" })).not.toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "Dónde se completa" })).not.toBeInTheDocument();
    }
  });

  it("muestra el resumen de filter-counts, cada estado de En WhatsApp (con la (i) si falló con versión activa) y filtra por Estado sin cantidades (262)", async () => {
    serve();
    const { container, router, user } = mountForms(formDesigner, listPath);

    expect(await screen.findByRole("heading", { level: 1, name: "Formularios" })).toBeVisible();
    expect(await screen.findByText("4 activos")).toBeVisible();
    expect(await screen.findByRole("link", { name: "Control de vehículo" })).toHaveAttribute("href", `${listPath}/f-vehiculo`);
    screen.getByRole("button", { name: "Nuevo formulario" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(await screen.findByRole("menuitem", { name: "Desde cero" })).toHaveAttribute("href", `${listPath}/nuevo`);
    expect(screen.getByRole("menuitem", { name: "Desde una plantilla" })).toHaveAttribute("href", `${listPath}/biblioteca`);
    await user.keyboard("{Escape}");

    const vehiculoRow = screen.getByRole("link", { name: "Control de vehículo" }).closest("tr")!;
    expect(within(vehiculoRow).getByText("No se pudo publicar")).toBeVisible();
    expect(within(vehiculoRow).getByRole("img", { name: "La versión 2 publicada sigue activa." })).toBeVisible();

    const entregaRow = screen.getByRole("link", { name: "Entrega de pedido" }).closest("tr")!;
    expect(within(entregaRow).getByText("Publicado · versión 1")).toBeVisible();
    expect(within(entregaRow).getByText("02/10/2026, 09:15")).toBeVisible();

    const reclamoRow = screen.getByRole("link", { name: "Reclamo" }).closest("tr")!;
    expect(within(reclamoRow).getByText("Borrador")).toBeVisible();

    const visitaRow = screen.getByRole("link", { name: "Visita a cliente" }).closest("tr")!;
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
    const firstFailedRow = screen.getByRole("link", { name: "Alta de cliente" }).closest("tr")!;
    expect(within(firstFailedRow).getByText("No se pudo publicar")).toBeVisible();
    expect(within(firstFailedRow).queryByRole("img")).not.toBeInTheDocument();
  });

  it("cada columna ordena desde su encabezado y desde «Ordenar por», volviendo a la página 1 (264)", async () => {
    serve();
    const { router, user } = mountForms(formDesigner, `${listPath}?page=2`);
    await screen.findByRole("link", { name: "Control de vehículo" });
    expect(requests.at(-1)?.searchParams.get("sort")).toBe("name");
    expect(requests.at(-1)?.searchParams.get("page")).toBe("2");
    expect(screen.getByRole("button", { name: "Ordenar por: Formulario, de la A a la Z" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Preguntas" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-questionCount"));
    expect(requests.at(-1)?.searchParams.get("page")).toBe("1");

    await user.click(screen.getByRole("button", { name: "En WhatsApp" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("status"));

    await user.click(screen.getByRole("button", { name: "Último cambio" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-updatedAtUtc"));
    expect(router.state.location.search).toContain("sort=-updatedAtUtc");
    expect(screen.getByRole("button", { name: "Ordenar por: Último cambio, más reciente primero" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ordenar por: Último cambio, más reciente primero" }));
    const piece = await screen.findByRole("dialog", { name: "Ordenar por" });
    await user.click(within(piece).getByRole("button", { name: /^Columna/ }));
    const columns = await screen.findByRole("listbox", { name: "Columna" });
    expect(within(columns).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Formulario",
      "Preguntas",
      "En WhatsApp",
      "Último cambio",
    ]);
    await user.click(within(columns).getByRole("option", { name: "Formulario" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("name"));
  });

  it("el nombre abre /org/formularios/:id en su pestaña «Diseño» sin barra de pestañas (193 y 275)", async () => {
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
    await user.click(await screen.findByRole("link", { name: "Entrega de pedido" }));

    expect(router.state.location.pathname).toBe(`${listPath}/f-entrega`);
    // Mientras lee la ficha, el esqueleto ya lleva el encabezado con el nombre del listado; con la ficha leída, el editor
    // dibuja el suyo y el del esqueleto sale del documento. Se espera el editor y se busca el encabezado de nuevo.
    expect(await screen.findByRole("textbox", { name: /^Nombre/ })).toHaveValue("Entrega de pedido");
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "Entrega de pedido" })).toBeVisible());
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("con solo «Ver formularios» oculta «Nuevo formulario»; sin «Ver formularios» muestra «No tenés permiso.» dentro del marco (290)", async () => {
    serve();
    const readOnly = mountForms(formReader, listPath);
    expect(await screen.findByRole("link", { name: "Control de vehículo" })).toBeVisible();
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
    expect(await screen.findByRole("link", { name: "Control de vehículo" })).toBeVisible();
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

  it("a 390 px y a 320 px cada formulario es una tarjeta con Preguntas, Último cambio y En WhatsApp, lupa, Filtros y el «+»", async () => {
    const restore390 = asPhone();
    try {
      serve();
      const { container, unmount, user } = mountForms(formDesigner, listPath);
      const card = await screen.findByRole("link", { name: /Control de vehículo/ });
      expect(card).toHaveAttribute("href", `${listPath}/f-vehiculo`);
      expect(cardData(card.closest("li")!).map(([label]) => label)).toEqual([
        "Preguntas",
        "Último cambio",
        "En WhatsApp",
      ]);
      expect(within(card.closest("li")!).getByRole("img", { name: "La versión 2 publicada sigue activa." })).toBeVisible();
      expect(screen.getByRole("button", { name: "Buscar formulario" })).toBeVisible();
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
      expect(screen.getByRole("button", { name: "Buscar formulario" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Filtros de formularios" })).toBeVisible();
      expect(screen.queryByRole("button", { name: /^Ordenar por/ })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore320();
    }
  });

  it("con formrecords.read y forms.read muestra Respuestas, Última respuesta y Recibida, ordena con lo vacío al final en servidor (264) y cada enlace abre su destino (275)", async () => {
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

    expect(await screen.findByRole("link", { name: "Control de vehículo" })).toHaveAttribute("href", `${listPath}/f-vehiculo`);
    expect(screen.queryByRole("columnheader", { name: "Preguntas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Último cambio" })).not.toBeInTheDocument();

    const vehiculoRow = screen.getByRole("link", { name: "Control de vehículo" }).closest("tr")!;
    expect(within(vehiculoRow).getByRole("link", { name: "31" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
    expect(within(vehiculoRow).getByRole("link", { name: "VEH-000031" })).toHaveAttribute(
      "href",
      `${listPath}/f-vehiculo/respuestas?respuesta=rec-31`,
    );
    expect(within(vehiculoRow).getByText("12/10/2026, 18:05")).toBeVisible();

    const entregaRow = screen.getByRole("link", { name: "Entrega de pedido" }).closest("tr")!;
    expect(within(entregaRow).getByRole("link", { name: "1.248" })).toHaveAttribute("href", `${listPath}/f-entrega/respuestas`);

    const reclamoRow = screen.getByRole("link", { name: "Reclamo" }).closest("tr")!;
    expect(within(reclamoRow).queryByRole("link", { name: "0" })).not.toBeInTheDocument();
    expect(within(reclamoRow).getByText("0")).toBeVisible();

    expect(await axe(container)).toHaveNoViolations();

    // 264: primer toque en el sentido útil, vuelve a la página 1.
    await user.click(screen.getByRole("button", { name: "Respuestas" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-recordCount"));
    expect(requests.at(-1)?.searchParams.get("page")).toBe("1");
    expect(screen.getByRole("button", { name: "Ordenar por: Respuestas, de mayor a menor" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Respuestas/ }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("recordCount"));

    await user.click(screen.getByRole("button", { name: "Última respuesta" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-lastRecordNumber"));

    await user.click(screen.getByRole("button", { name: "Recibida" }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-lastRecordAtUtc"));
    expect(router.state.location.search).toContain("sort=-lastRecordAtUtc");
    expect(screen.getByRole("button", { name: "Ordenar por: Recibida, más reciente primero" })).toBeInTheDocument();
  });

  it("quien solo tiene formrecords.read lee /overview, no pide filter-counts, filtra Activos o Dados de baja (E17) y tanto el nombre como la cantidad abren Respuestas (275)", async () => {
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
    expect(screen.queryByRole("columnheader", { name: "En WhatsApp" })).not.toBeInTheDocument();

    const vehiculoLink = screen.getByRole("link", { name: "Control de vehículo" });
    expect(vehiculoLink).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
    const vehiculoRow = vehiculoLink.closest("tr")!;
    expect(within(vehiculoRow).getByRole("link", { name: "31" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
    expect(within(vehiculoRow).getByRole("link", { name: "VEH-000031" })).toHaveAttribute(
      "href",
      `${listPath}/f-vehiculo/respuestas?respuesta=rec-31`,
    );

    const visitaRow = screen.getByRole("link", { name: "Visita a cliente" }).closest("tr")!;
    expect(within(visitaRow).getByRole("link", { name: "0" })).toHaveAttribute("href", `${listPath}/f-visita/respuestas`);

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

  // M-FRM-Formularios-17 reemplaza la «Recibida» de M-FRM-Formularios-15 por «Última respuesta», también para quien solo ve respuestas.
  it("en el teléfono con formrecords.read muestra Respuestas, Última respuesta y (solo con forms.read) En WhatsApp sin datos unidos con «·» (263)", async () => {
    const restore390 = asPhone();
    try {
      serve(() => [
        row("f-vehiculo", "Control de vehículo", {
          prefix: "VEH",
          activeVersionNumber: 2,
          publication: { state: "Failed", versionNumber: 3 },
          recordCount: 31,
          lastRecord: { id: "rec-31", displayNumber: "VEH-000031", submittedAtUtc: "2026-10-12T21:05:00Z" },
        }),
        row("f-reclamo", "Reclamo", {
          prefix: "REC",
          status: "Draft",
          activeVersionNumber: null,
          publishedAtUtc: null,
          publication: null,
          recordCount: 0,
          lastRecord: null,
        }),
      ]);

      const both = mountForms(formsMember(["forms.read", "formrecords.read"]), listPath);
      const card = await screen.findByRole("link", { name: "Control de vehículo" });
      expect(card).toHaveAttribute("href", `${listPath}/f-vehiculo`);
      const cardItem = card.closest("li")!;
      expect(cardData(cardItem)).toEqual([
        ["Respuestas", "31"],
        ["Última respuesta", "VEH-000031"],
        ["En WhatsApp", "No se pudo publicar"],
      ]);
      expect(within(cardItem).getByRole("link", { name: "31" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);

      const draftCard = screen.getByRole("link", { name: "Reclamo" }).closest("li")!;
      expect(within(draftCard).queryByRole("link", { name: "0" })).not.toBeInTheDocument();
      expect(cardData(draftCard)).toEqual([
        ["Respuestas", "0"],
        ["Última respuesta", "—"],
        ["En WhatsApp", "Borrador"],
      ]);
      expect(await axe(both.container)).toHaveNoViolations();
      both.unmount();

      server.use(
        http.get("/api/organization/forms/overview", () =>
          HttpResponse.json({
            items: [
              {
                id: "f-vehiculo",
                name: "Control de vehículo",
                prefix: "VEH",
                recordCount: 31,
                lastRecord: { id: "rec-31", displayNumber: "VEH-000031", submittedAtUtc: "2026-10-12T21:05:00Z" },
              },
            ],
            page: 1,
            pageSize: 10,
            totalCount: 1,
            totalPages: 1,
            hasPrevious: false,
            hasNext: false,
          }),
        ),
      );
      const recordsOnly = mountForms(formsMember(["formrecords.read"]), listPath);
      const recordsCard = await screen.findByRole("link", { name: "Control de vehículo" });
      expect(recordsCard).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);
      expect(cardData(recordsCard.closest("li")!)).toEqual([
        ["Respuestas", "31"],
        ["Última respuesta", "VEH-000031"],
      ]);
      // E17: también quien solo ve respuestas filtra por «Estado» (M-FRM-Formularios-17 «Quien solo ve respuestas: filtros»).
      expect(screen.getByRole("button", { name: "Filtros de formularios" })).toBeVisible();
      expect(await axe(recordsOnly.container)).toHaveNoViolations();
    } finally {
      restore390();
    }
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

      const relevamientoRow = (await screen.findByRole("link", { name: "Relevamiento de obra" })).closest("tr")!;
      expect(within(relevamientoRow).getByText("De baja · versión 2")).toBeVisible();
      expect(within(relevamientoRow).getByRole("img", { name: "Se deprecan en WhatsApp cuando venzan los 2 envíos abiertos." })).toBeVisible();
      expect(await axe(container)).toHaveNoViolations();

      expect(await openRowMenu(user, "Entrega de pedido")).toEqual([["Editar", null], ["Copiar", null], ["Dar de baja", null], ["Borrar", null]]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Inspección de obra")).toEqual([
        ["Editar", null], ["Copiar", null], ["Dar de baja", null], ["Borrar", "Tiene envíos abiertos y no se puede borrar."],
      ]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Reclamo")).toEqual([["Editar", null], ["Copiar", null], ["Borrar", null]]);
      await closeRowMenu(user);
      expect(await openRowMenu(user, "Relevamiento de obra")).toEqual([
        ["Editar", null], ["Reactivar", null], ["Copiar", null], ["Borrar", "Tiene respuestas y no se puede borrar."],
      ]);
      await closeRowMenu(user);
      // Mientras se publica, Dar de baja espera; Borrar dice primero las respuestas, que no se resuelven esperando.
      expect(await openRowMenu(user, "Visita a cliente")).toEqual([
        ["Editar", null], ["Copiar", null], ["Dar de baja", "Se está publicando la versión 4."], ["Borrar", "Tiene respuestas y no se puede borrar."],
      ]);
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      counts.mockImplementation(() => HttpResponse.json({ all: 4, deactivated: 0 }));
    }
  });

  it("sin «Administrar formularios» el ⋮ dice Ver: con «Publicar», Dar de baja y Reactivar; en solo lectura no hay ⋮ y la fila abre el formulario", async () => {
    serve(() => lifecycleFixture);
    const publisher = mountForms(solelyPublisher, listPath);
    await screen.findByRole("link", { name: "Entrega de pedido" });
    expect(screen.queryByRole("button", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    expect(await openRowMenu(publisher.user, "Entrega de pedido")).toEqual([["Ver", null], ["Dar de baja", null]]);
    await closeRowMenu(publisher.user);
    expect(await openRowMenu(publisher.user, "Relevamiento de obra")).toEqual([["Ver", null], ["Reactivar", null]]);
    await closeRowMenu(publisher.user);
    expect(await openRowMenu(publisher.user, "Reclamo")).toEqual([["Ver", null]]);
    publisher.unmount();

    // «Solo lectura» de FRM-Formularios-17: Formulario, Preguntas, En WhatsApp y Último cambio, sin la columna del ⋮, que
    // diría solo «Ver», lo mismo que el nombre.
    const reader = mountForms(formReader, listPath);
    const name = await screen.findByRole("link", { name: "Relevamiento de obra" });
    expect(screen.queryByRole("columnheader", { name: "Acciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Acciones de / })).not.toBeInTheDocument();
    await reader.user.click(name);
    await waitFor(() => expect(reader.router.state.location.pathname).toBe(`${listPath}/f-relevamiento`));
    reader.unmount();

    // En el teléfono, la tarjeta tampoco lleva el ⋮.
    const restore390 = asPhone();
    try {
      mountForms(formReader, listPath);
      expect(await screen.findByRole("link", { name: "Relevamiento de obra" })).toBeVisible();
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
    await screen.findByRole("link", { name: "Relevamiento de obra" });

    // Al reactivar, la etiqueta dice el estado de la publicación (175), y el ⋮ espera a que termine.
    const reactivatingRow = screen.getByRole("link", { name: "Control de vehículo" }).closest("tr")!;
    expect(within(reactivatingRow).getByText("Publicando la versión 3")).toBeVisible();
    expect(await openRowMenu(user, "Control de vehículo")).toEqual([
      ["Editar", null], ["Reactivar", "Se está publicando la versión 3."], ["Copiar", null], ["Borrar", "Se está publicando la versión 3."],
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
    expect(screen.getByRole("textbox", { name: /^Nombre/, hidden: true })).toHaveValue("Relevamiento de obra");
  });

  it("en el teléfono el ⋮ de la tarjeta abre la hoja: Borrar apagado, sin texto debajo, dice su motivo con un toque (211)", async () => {
    const restore = asPhone();
    try {
      serve(() => lifecycleFixture);
      const { container, user } = mountForms(formDesigner, listPath);
      const card = (await screen.findByRole("link", { name: "Relevamiento de obra" })).closest("li")!;
      expect(within(card).getByRole("img", { name: "Se deprecan en WhatsApp cuando venzan los 2 envíos abiertos." })).toBeVisible();

      await user.click(within(card).getByRole("button", { name: "Acciones de Relevamiento de obra" }));
      const sheet = await screen.findByRole("dialog", { name: "Relevamiento de obra" });
      expect(optionsOf(sheet)).toEqual([["Editar", null], ["Reactivar", null], ["Copiar", null], ["Borrar", "Tiene respuestas y no se puede borrar."]]);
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
      expect(await screen.findByRole("link", { name: "Relevamiento de obra" })).toBeVisible();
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
