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

const counts = vi.fn((_url: URL) => HttpResponse.json({ all: 4 }));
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
  it("muestra el resumen de filter-counts, cada estado de En WhatsApp (con la (i) si falló con versión activa) y filtra por Estado sin cantidades (262)", async () => {
    serve();
    const { container, router, user } = mountForms(formDesigner, listPath);

    expect(await screen.findByRole("heading", { level: 1, name: "Formularios" })).toBeVisible();
    expect(await screen.findByText("4 formularios")).toBeVisible();
    expect(await screen.findByRole("link", { name: "Control de vehículo" })).toHaveAttribute("href", `${listPath}/f-vehiculo`);
    expect(screen.getByRole("link", { name: "Nuevo formulario" })).toHaveAttribute("href", `${listPath}/nuevo`);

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

    // 262: filtro «Estado» en la pieza, sin cantidades.
    await user.click(screen.getByRole("button", { name: "Estado: todos" }));
    const statuses = await screen.findByRole("listbox");
    expect(within(statuses).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Todos los estados",
      "Publicados",
      "Borradores",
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
    expect(screen.queryByRole("link", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    readOnly.unmount();

    const forbidden = mountForms(catalogsOnlyReader, listPath);
    expect(await screen.findByRole("heading", { level: 1, name: "Formularios" })).toBeVisible();
    expect(screen.getByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    expect(await axe(forbidden.container)).toHaveNoViolations();
  });

  it("vacío, sin coincidencias, error y 429 muestran cada estado del tablero", async () => {
    counts.mockImplementationOnce(() => HttpResponse.json({ all: 0 }));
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
    await expect(screen.findByText("4 formularios", {}, { timeout: 300 })).rejects.toThrow();
    failed.unmount();

    serve();
    server.use(http.get("/api/organization/forms", () => new Promise<never>(() => {})));
    const loading = mountForms(formDesigner, listPath);
    await waitFor(() => expect(counts).toHaveBeenCalled());
    await expect(screen.findByText("4 formularios", {}, { timeout: 300 })).rejects.toThrow();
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
      const { container, unmount } = mountForms(formDesigner, listPath);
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
      expect(screen.getByRole("link", { name: "Nuevo formulario" })).toHaveAttribute("href", `${listPath}/nuevo`);
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    } finally {
      restore390();
    }

    const restore320 = asNarrowPhone320();
    try {
      counts.mockImplementationOnce(() => HttpResponse.json({ all: 0 }));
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

  it("quien solo tiene formrecords.read lee /overview, no pide filter-counts ni ofrece Estado, y tanto el nombre como la cantidad abren Respuestas (275)", async () => {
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
    expect(screen.queryByRole("link", { name: "Nuevo formulario" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Estado/ })).not.toBeInTheDocument();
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
  });

  it("en el teléfono con formrecords.read muestra Respuestas, Recibida y (solo con forms.read) En WhatsApp sin datos unidos con «·» (263)", async () => {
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
        ["Recibida", "12/10/2026, 18:05"],
        ["En WhatsApp", "No se pudo publicar"],
      ]);
      expect(within(cardItem).getByRole("link", { name: "31" })).toHaveAttribute("href", `${listPath}/f-vehiculo/respuestas`);

      const draftCard = screen.getByRole("link", { name: "Reclamo" }).closest("li")!;
      expect(within(draftCard).queryByRole("link", { name: "0" })).not.toBeInTheDocument();
      expect(cardData(draftCard)).toEqual([
        ["Respuestas", "0"],
        ["Recibida", "—"],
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
        ["Recibida", "12/10/2026, 18:05"],
      ]);
      expect(screen.queryByRole("button", { name: "Filtros de formularios" })).not.toBeInTheDocument();
      expect(await axe(recordsOnly.container)).toHaveNoViolations();
    } finally {
      restore390();
    }
  });
});
