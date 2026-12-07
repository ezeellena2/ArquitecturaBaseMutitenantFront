import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { asPhone } from "@/test/utils/phone";
import { server } from "@/test/mocks/server";
import type {
  FormDetailResponse,
  FormRecordColumnsResponse,
  FormRecordDetailResponse,
  FormRecordNavigationRequest,
  FormRecordNavigationResponse,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../../api/types";
import { formRecordDetailQueryKey } from "../../api/records";
import { clearAllFormRecordStates } from "../../hooks/useFormRecordViewState";
import { formsMember, mountForms } from "../../test/support";

const formId = "f-visita";
const rec1 = "00000000-0000-4000-8000-000000000301";
const rec2 = "00000000-0000-4000-8000-000000000302";
const rec3 = "00000000-0000-4000-8000-000000000303";
const recMissing = "00000000-0000-4000-8000-000000000399";
const convCustomers = "00000000-0000-4000-8000-000000000801";
const convInternal = "00000000-0000-4000-8000-000000000802";

const qClient = "00000000-0000-4000-8000-000000000101";
const qDate = "00000000-0000-4000-8000-000000000102";
const qSale = "00000000-0000-4000-8000-000000000103";
const qAmount = "00000000-0000-4000-8000-000000000104";
const qSupplier = "00000000-0000-4000-8000-000000000105";
const qFaults = "00000000-0000-4000-8000-000000000106";
const qNotes = "00000000-0000-4000-8000-000000000107";
const titleResult = "00000000-0000-4000-8000-000000000701";
const catCuit = "00000000-0000-4000-8000-000000000201";
const catTerms = "00000000-0000-4000-8000-000000000202";
const catExtra = "00000000-0000-4000-8000-000000000203";

const publishedForm: FormDetailResponse = {
  id: formId,
  name: "Visita a cliente",
  prefix: "VIS",
  prefixLocked: true,
  audience: "Both",
  submitLabel: "Enviar",
  questions: [],
  titles: [],
  activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" },
  publication: null,
  canManage: true,
  canPublish: true,
  hasConnectedNumber: true,
  hasRecords: false,
  modifiedAtUtc: "2026-10-08T17:20:00Z",
  modifiedBy: "Lucía Fernández",
  version: 4,
};

const columnsResponse: FormRecordColumnsResponse = {
  formName: "Visita a cliente",
  prefix: "VIS",
  activeVersionNumber: 4,
  columns: [
    { key: `field:${qClient}`, fieldId: qClient, label: "Cliente", type: "ShortText", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${qNotes}`, fieldId: qNotes, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
  ],
  versions: [4, 3],
  searchLabels: ["Observaciones"],
};

const rowsResponse: PagedResultOfFormRecordRowResponse = {
  items: [
    {
      id: rec1,
      displayNumber: "VIS-000130",
      versionNumber: 4,
      submittedAtUtc: "2026-10-15T19:20:00Z",
      channel: "whatsapp",
      respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000401", name: "Paula Méndez" },
      companies: [{ id: "00000000-0000-4000-8000-000000000501", name: "Delta S.A." }],
      values: { [qClient]: { kind: "text", text: "Corralón El Puente" }, [qNotes]: { kind: "text", text: "Presupuesto." } },
    },
    {
      id: rec2,
      displayNumber: "VIS-000126",
      versionNumber: 4,
      submittedAtUtc: "2026-10-13T18:30:00Z",
      channel: "whatsapp",
      respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000402", name: "Tomás Acosta" },
      companies: [{ id: "00000000-0000-4000-8000-000000000501", name: "Delta S.A." }],
      values: { [qClient]: { kind: "text", text: "Ferretería Rosales" }, [qNotes]: { kind: "text", text: "Cerramos el pedido de octubre." } },
    },
    {
      id: rec3,
      displayNumber: "VIS-000123",
      versionNumber: 3,
      submittedAtUtc: "2026-10-13T14:04:00Z",
      channel: "whatsapp",
      respondent: { kind: "Contact", id: "00000000-0000-4000-8000-000000000403", name: "Marta Gil" },
      companies: [],
      values: { [qClient]: { kind: "text", text: "Ferretería Sur" }, [qNotes]: null },
    },
  ],
  page: 1,
  pageSize: 10,
  totalCount: 4,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
};

function makeDetail(overrides: Partial<FormRecordDetailResponse> = {}): FormRecordDetailResponse {
  return {
    id: rec2,
    displayNumber: "VIS-000126",
    versionNumber: 4,
    submittedAtUtc: "2026-10-13T18:30:00Z",
    channel: "whatsapp",
    respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000402", name: "Tomás Acosta" },
    companies: [{ id: "00000000-0000-4000-8000-000000000501", name: "Delta S.A." }],
    formName: "Visita a cliente",
    questions: [
      { fieldId: qClient, type: "ShortText", label: "Cliente", maxLength: 80, decimals: null, catalogFields: null },
      { fieldId: qDate, type: "Date", label: "Fecha de la visita", maxLength: null, decimals: null, catalogFields: null },
      { fieldId: qSale, type: "YesNo", label: "¿Se concretó la venta?", maxLength: null, decimals: null, catalogFields: null },
      { fieldId: qAmount, type: "Number", label: "Monto estimado", maxLength: null, decimals: 2, catalogFields: null },
      {
        fieldId: qSupplier,
        type: "Choice",
        label: "Proveedor",
        maxLength: null,
        decimals: null,
        catalogFields: [
          { id: catCuit, key: "cuit", name: "CUIT" },
          { id: catTerms, key: "plazo", name: "Plazo de pago" },
          { id: catExtra, key: "rubro", name: "Rubro" },
        ],
      },
      { fieldId: qFaults, type: "MultiChoice", label: "Fallas", maxLength: null, decimals: null, catalogFields: null },
      { fieldId: qNotes, type: "LongText", label: "Observaciones", maxLength: null, decimals: null, catalogFields: null },
    ],
    titles: [{ titleId: titleResult, text: "Resultado de la visita", start: 2 }],
    values: {
      [qClient]: { kind: "text", text: "Ferretería Rosales" },
      [qDate]: { kind: "date", date: "2026-10-13" },
      [qSale]: { kind: "bool", bool: true },
      [qAmount]: null,
      [qSupplier]: {
        kind: "choices",
        choices: [
          {
            id: "00000000-0000-4000-8000-000000000601",
            label: "Aceros Rosario",
            code: "ACE",
            detail: "Mayorista",
            value: null,
            catalogName: "Proveedores",
            fields: [
              { key: "cuit", name: "CUIT", type: "Text", value: "30-70988123-4", text: null },
              { key: "plazo", name: "Plazo de pago", type: "Text", value: "30 días", text: null },
            ],
          },
        ],
      },
      [qFaults]: {
        kind: "choices",
        choices: [
          { id: "00000000-0000-4000-8000-000000000611", label: "Frío en cámara principal", code: null, detail: null, value: null, catalogName: null, fields: [] },
          { id: "00000000-0000-4000-8000-000000000612", label: "Ruido en compresor trasero", code: null, detail: null, value: null, catalogName: null, fields: [] },
          { id: "00000000-0000-4000-8000-000000000613", label: "Vibración en válvula lateral", code: null, detail: null, value: null, catalogName: null, fields: [] },
        ],
      },
      [qNotes]: { kind: "text", text: "Cerramos el pedido de octubre." },
    },
    sentBy: { name: "Lucía Fernández", atUtc: "2026-10-13T14:20:00Z" },
    conversationId: convInternal,
    conversationInbox: "internal",
    ...overrides,
  };
}

const detailsById: Record<string, FormRecordDetailResponse> = {
  [rec1]: makeDetail({
    id: rec1,
    displayNumber: "VIS-000130",
    submittedAtUtc: "2026-10-15T19:20:00Z",
    respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000401", name: "Paula Méndez" },
    conversationId: null,
    conversationInbox: null,
  }),
  [rec2]: makeDetail(),
  [rec3]: makeDetail({
    id: rec3,
    displayNumber: "VIS-000123",
    versionNumber: 3,
    submittedAtUtc: "2026-10-13T14:04:00Z",
    respondent: { kind: "Contact", id: "00000000-0000-4000-8000-000000000403", name: "Marta Gil" },
    conversationId: convCustomers,
    conversationInbox: "customers",
  }),
};

const navById: Record<string, FormRecordNavigationResponse> = {
  [rec1]: { previousId: null, nextId: rec2, position: 1, total: 4 },
  [rec2]: { previousId: rec1, nextId: rec3, position: 2, total: 4 },
  [rec3]: { previousId: rec2, nextId: null, position: 3, total: 4 },
};

const originalResizeObserver = globalThis.ResizeObserver;
const resizeListeners = new Set<(widthPx: number) => void>();
let currentObservedWidth = 0;

class ControlledResizeObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element) {
    const notify = (widthPx: number) => {
      if (widthPx <= 0) return;
      this.callback(
        [
          {
            target,
            contentRect: { width: widthPx } as DOMRectReadOnly,
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
          },
        ],
        this,
      );
    };
    resizeListeners.add(notify);
    if (currentObservedWidth > 0) notify(currentObservedWidth);
  }
  unobserve() {}
  disconnect() {}
}

function emitZoneWidth(widthPx: number) {
  currentObservedWidth = widthPx;
  for (const listener of resizeListeners) listener(widthPx);
}

const notFoundBody = { status: 404, code: "Forms.Record.NotFound", detail: "No existe." };

/** El detalle de cada respuesta del fixture, o un 404 como el de una ausente, ajena o excluida. */
function detailResponse(recordId: string): Response {
  const found = detailsById[recordId];
  return found ? HttpResponse.json(found) : HttpResponse.json(notFoundBody, { status: 404 });
}

/**
 * La planilla y las dos rutas de B7 con los esquemas del contrato (todavía 501 en el back). `detail` reemplaza la lectura
 * de una respuesta (una que llega tarde); `onSearch` y `onNavigation` reciben el cuerpo de cada pedido.
 */
function setupHandlers({ onSearch, onNavigation, detail = detailResponse }: {
  onSearch?: (body: SearchFormRecordsRequest) => void;
  onNavigation?: (recordId: string, body: FormRecordNavigationRequest) => void;
  detail?: (recordId: string) => Response | Promise<Response>;
} = {}) {
  server.use(
    http.get(`/api/organization/forms/${formId}`, () => HttpResponse.json(publishedForm)),
    http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(columnsResponse)),
    http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json({ total: 24, dimensions: [] })),
    http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
      onSearch?.((await request.json()) as SearchFormRecordsRequest);
      return HttpResponse.json(rowsResponse);
    }),
    http.get(`/api/organization/forms/${formId}/records/:recordId`, ({ params }) => detail(String(params.recordId))),
    http.post(`/api/organization/forms/${formId}/records/:recordId/navigation`, async ({ params, request }) => {
      const recordId = String(params.recordId);
      onNavigation?.(recordId, (await request.json()) as FormRecordNavigationRequest);
      const nav = navById[recordId];
      return nav ? HttpResponse.json(nav) : HttpResponse.json(notFoundBody, { status: 404 });
    }),
  );
}

beforeEach(() => {
  currentObservedWidth = 0;
  resizeListeners.clear();
  globalThis.ResizeObserver = ControlledResizeObserver as unknown as typeof ResizeObserver;
  clearAllFormRecordStates();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  globalThis.ResizeObserver = originalResizeObserver;
});

const reader = formsMember(["forms.read", "formrecords.read"]);

describe("La vista rápida de una respuesta (E15 · F5 · KAN-361)", () => {
  it("lee la respuesta como el formulario: zonas plegables, tres, dos y una columna según la zona y cada dato del catálogo en el renglón de su pregunta", async () => {
    const navCalls: Array<{ recordId: string; body: FormRecordNavigationRequest }> = [];
    setupHandlers({ onNavigation: (recordId, body) => navCalls.push({ recordId, body }) });
    const { container, router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?versions=4`);

    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    // La URL lleva solo la respuesta abierta además de lo público; el foco pasa al panel, que el lector nombra.
    expect(new URLSearchParams(router.state.location.search).get("respuesta")).toBe(rec2);
    expect(dialog).toHaveFocus();
    expect(within(dialog).getByText("Versión 4")).toBeInTheDocument();
    expect(within(dialog).getByText("La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30")).toBeInTheDocument();
    expect(await within(dialog).findByText("2 de 4")).toBeInTheDocument();
    expect(navCalls.some((call) => call.recordId === rec2 && call.body.filters?.versions?.[0] === 4)).toBe(true);

    // Elegir varias se lee entera, sin «y N más» (174 y 266).
    expect(within(dialog).getByRole("button", {
      name: "Fallas Frío en cámara principal, Ruido en compresor trasero, Vibración en válvula lateral",
    })).toHaveTextContent("Frío en cámara principal, Ruido en compresor trasero, Vibración en válvula lateral");

    // Lo que no aporta no va: el dato que ninguna opción selló («Rubro») ni el nombre del catálogo.
    expect(within(dialog).getByText("30-70988123-4")).toBeInTheDocument();
    expect(within(dialog).queryByText("Proveedor · Rubro")).not.toBeInTheDocument();
    expect(within(dialog).queryByText("Proveedores")).not.toBeInTheDocument();

    const resultZone = within(dialog).getByRole("region", { name: "Resultado de la visita" });
    const zoneRows = () => [...resultZone.querySelectorAll<HTMLElement>("[data-zone-row]")];

    // Sin medir todavía, una columna; después, las que entran en la zona y no en la pantalla.
    expect(zoneRows()).toHaveLength(7);
    act(() => emitZoneWidth(800)); // 50 rem: tres columnas, y Proveedor empieza otro renglón para ir con sus dos datos.
    const rowsAt3 = zoneRows();
    expect(rowsAt3.map((row) => row.getAttribute("data-columns"))).toEqual(["3", "3", "3", "3"]);
    expect(rowsAt3.map((row) => row.children.length)).toEqual([2, 3, 1, 1]);
    expect(within(rowsAt3[1]!).getByText("Proveedor")).toBeInTheDocument();
    expect(within(rowsAt3[1]!).getByText("Proveedor · CUIT")).toBeInTheDocument();
    expect(within(rowsAt3[1]!).getByText("Proveedor · Plazo de pago")).toBeInTheDocument();

    act(() => emitZoneWidth(520)); // 32,5 rem: dos columnas; Proveedor con su CUIT, y el plazo baja de renglón.
    const rowsAt2 = zoneRows();
    expect(rowsAt2.map((row) => row.getAttribute("data-columns"))).toEqual(["2", "2", "2", "2"]);
    expect(within(rowsAt2[1]!).getByText("Proveedor · CUIT")).toBeInTheDocument();
    expect(within(rowsAt2[2]!).getByText("Proveedor · Plazo de pago")).toBeInTheDocument();

    act(() => emitZoneWidth(360)); // 22,5 rem: una columna, en el orden del autor.
    expect(zoneRows().map((row) => row.getAttribute("data-columns"))).toEqual(["1", "1", "1", "1", "1", "1", "1"]);

    // Plegada, la banda dice cuántas se respondieron (Monto quedó sin respuesta).
    await user.click(within(resultZone).getByRole("button", { name: "Plegar Resultado de la visita" }));
    expect(within(resultZone).getByText("4 de 5 respondidas")).toBeInTheDocument();
    expect(within(resultZone).queryByText("Cerramos el pedido de octubre.")).not.toBeInTheDocument();
    await user.click(within(resultZone).getByRole("button", { name: "Expandir Resultado de la visita" }));
    expect(within(resultZone).getByText("Cerramos el pedido de octubre.")).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra la actividad en recuadros y las acciones como íconos con su tooltip", async () => {
    setupHandlers();
    const { container, user } = mountForms(reader, `/org/formularios/${formId}/respuestas`);
    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });

    await user.click(within(dialog).getByRole("tab", { name: "Actividad" }));
    expect(within(dialog).getByText("Al recibirla")).toBeInTheDocument();
    // Un recuadro por renglón (267): «Qué pasó» arriba y los demás datos con su nombre.
    expect(within(dialog).getByText("La mandó")).toBeInTheDocument();
    expect(within(dialog).getByText("La respondió")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("term").map((term) => term.textContent)).toEqual([
      "Fecha", "Hora", "Quién", "Canal", "Detalle", "Estado",
      "Fecha", "Hora", "Quién", "Canal", "Detalle", "Estado",
    ]);
    expect(within(dialog).getByText("Lucía Fernández")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Hecho")).toHaveLength(2);
    expect(await axe(container)).toHaveNoViolations();

    await user.hover(within(dialog).getByRole("link", { name: "Abrir en pantalla completa" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Abrir en pantalla completa");
    await user.hover(within(dialog).getByRole("button", { name: "Respuesta siguiente" }));
    await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent("Siguiente (↓)"));
  });

  it("recorre con ↑ ↓ del teclado, ofrece «Abrir conversación» en su bandeja solo con la conversación y cierra con Esc devolviendo el foco a la fila", async () => {
    setupHandlers();
    const { router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?sort=number&versions=4`);

    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog2 = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    expect(within(dialog2).getByRole("link", { name: "Abrir en pantalla completa" }))
      .toHaveAttribute("href", `/org/formularios/${formId}/respuestas/${rec2}/completa?sort=number&versions=4`);
    expect(within(dialog2).getByRole("link", { name: "Abrir conversación" }))
      .toHaveAttribute("href", `/org/whatsapp/chats/${convInternal}?inbox=internal`);
    await within(dialog2).findByText("2 de 4");

    await user.keyboard("{ArrowUp}");
    const dialog1 = await screen.findByRole("dialog", { name: "Respuesta VIS-000130" });
    expect(await within(dialog1).findByText("1 de 4")).toBeInTheDocument();
    // Sin conversación no hay «Abrir conversación»; en el borde, la anterior se apaga sin soltar el foco.
    expect(within(dialog1).queryByRole("link", { name: "Abrir conversación" })).not.toBeInTheDocument();
    expect(within(dialog1).getByRole("button", { name: "Respuesta anterior" })).toHaveAttribute("aria-disabled", "true");

    await user.keyboard("{ArrowDown}");
    await within(await screen.findByRole("dialog", { name: "Respuesta VIS-000126" })).findByText("2 de 4");
    await user.keyboard("{ArrowDown}");
    const dialog3 = await screen.findByRole("dialog", { name: "Respuesta VIS-000123" });
    expect(within(dialog3).getByRole("link", { name: "Abrir conversación" }))
      .toHaveAttribute("href", `/org/whatsapp/chats/${convCustomers}?inbox=customers`);
    expect(new URLSearchParams(router.state.location.search).get("respuesta")).toBe(rec3);

    // ↓ con el foco en la flecha: recorre y la flecha sigue con el foco.
    const previous = within(dialog3).getByRole("button", { name: "Respuesta anterior" });
    await within(dialog3).findByText("3 de 4");
    previous.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    expect(previous).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    await screen.findByRole("dialog", { name: "Respuesta VIS-000123" });

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("?sort=number&versions=4");
    expect(screen.getByRole("link", { name: "VIS-000123" })).toHaveFocus();
  });

  it("lleva lo privado solo en el cuerpo de los pedidos, nunca a la URL ni al storage, y la flecha del buscador es del buscador", async () => {
    const searches: SearchFormRecordsRequest[] = [];
    const navCalls: FormRecordNavigationRequest[] = [];
    setupHandlers({ onSearch: (body) => searches.push(body), onNavigation: (_, body) => navCalls.push(body) });
    const { router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?sort=number`);

    const searchInput = await screen.findByRole("searchbox", { name: "Buscar en textos largos" });
    await user.type(searchInput, "compresor secreto");
    await waitFor(() => expect(searches.at(-1)?.filters?.search).toBe("compresor secreto"));

    await user.click(screen.getByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    await waitFor(() => expect(navCalls.at(-1)?.filters?.search).toBe("compresor secreto"));
    expect(navCalls.at(-1)?.sort).toBe("number");
    expect(router.state.location.search).toBe(`?sort=number&respuesta=${rec2}`);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await within(dialog).findByText("2 de 4");
    await user.click(searchInput);
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).toBeInTheDocument();
  });

  it("si no pudo ubicar la respuesta en la lista, la sigue mostrando y ofrece «Reintentar» junto a ↑ ↓", async () => {
    let navigationFails = true;
    setupHandlers();
    server.use(http.post(`/api/organization/forms/${formId}/records/:recordId/navigation`, ({ params }) => navigationFails
      ? HttpResponse.json({ status: 500, code: "General.Unexpected", detail: "Falló." }, { status: 500 })
      : HttpResponse.json(navById[String(params.recordId)])));
    const { client, user } = mountForms(reader, `/org/formularios/${formId}/respuestas?sort=number&versions=4`);

    await user.click(await screen.findByRole("link", { name: "VIS-000126" }));
    const dialog = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    const notice = await within(dialog).findByRole("alert");
    expect(notice).toHaveTextContent("No pudimos cargar la anterior y la siguiente.");
    expect(within(dialog).getByText("Ferretería Rosales")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Respuesta anterior" })).toHaveAttribute("aria-disabled", "true");
    expect(within(dialog).getByRole("button", { name: "Respuesta siguiente" })).toHaveAttribute("aria-disabled", "true");
    expect(await axe(document.body)).toHaveNoViolations();

    navigationFails = false;
    await user.click(within(notice).getByRole("button", { name: "Reintentar" }));
    expect(await within(dialog).findByText("2 de 4")).toBeInTheDocument();
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Respuesta anterior" })).not.toHaveAttribute("aria-disabled");

    // Una respuesta que los filtros dejan afuera (404) no tiene anterior ni siguiente: reintentar no cambiaría nada.
    let outside = 0;
    server.use(http.post(`/api/organization/forms/${formId}/records/:recordId/navigation`, () => {
      outside += 1;
      return HttpResponse.json(notFoundBody, { status: 404 });
    }));
    await user.click(screen.getByRole("link", { name: "VIS-000123" }));
    const other = await screen.findByRole("dialog", { name: "Respuesta VIS-000123" });
    await waitFor(() => {
      expect(outside).toBe(1);
      expect(client.isFetching()).toBe(0);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(within(other).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(other).getByRole("button", { name: "Respuesta siguiente" })).toHaveAttribute("aria-disabled", "true");
  });

  it("descarta lo que llega tarde de otra fila y dice «No encontramos esta respuesta.» con un 404", async () => {
    let resolveLate: (() => void) | null = null;
    setupHandlers({
      detail: (recordId) => recordId === rec1
        ? new Promise<Response>((resolve) => { resolveLate = () => resolve(detailResponse(rec1)); })
        : detailResponse(recordId),
    });
    const { router, user } = mountForms(reader, `/org/formularios/${formId}/respuestas`);

    await user.click(await screen.findByRole("link", { name: "VIS-000130" }));
    // Mientras carga, la banda ya dice el número de la fila.
    const loading = await screen.findByRole("dialog", { name: "Respuesta" });
    expect(within(loading).getByText("VIS-000130")).toBeInTheDocument();
    expect(within(loading).getByRole("status", { name: "Cargando…" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "VIS-000126" }));
    const current = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    expect(within(current).getByText("Ferretería Rosales")).toBeInTheDocument();

    await act(async () => resolveLate?.());
    expect(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).toBeInTheDocument();
    expect(screen.queryByText(/La respondió Paula Méndez/)).not.toBeInTheDocument();

    await act(async () => {
      await router.navigate(`/org/formularios/${formId}/respuestas?respuesta=${recMissing}`);
    });
    const notFound = await screen.findByRole("dialog", { name: "Respuesta" });
    expect(await within(notFound).findByText("No encontramos esta respuesta.")).toBeInTheDocument();
    expect(within(notFound).queryByRole("button", { name: "Respuesta siguiente" })).not.toBeInTheDocument();
    await user.click(within(notFound).getByRole("button", { name: "Volver a la planilla" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");

    // Una dirección escrita a mano que cae en otra ruta del back no queda cargando.
    await act(async () => {
      await router.navigate(`/org/formularios/${formId}/respuestas?respuesta=columns`);
    });
    expect(await within(await screen.findByRole("dialog", { name: "Respuesta" })).findByText("No encontramos esta respuesta.")).toBeInTheDocument();
  });

  it("si al volver a leerla responde 404, deja de mostrar lo leído y dice «No encontramos esta respuesta.»", async () => {
    let gone = false;
    setupHandlers({ detail: (recordId) => gone && recordId === rec2 ? HttpResponse.json(notFoundBody, { status: 404 }) : detailResponse(recordId) });
    const { client } = mountForms(reader, `/org/formularios/${formId}/respuestas?respuesta=${rec2}`);

    const read = await screen.findByRole("dialog", { name: "Respuesta VIS-000126" });
    expect(within(read).getByText("Ferretería Rosales")).toBeInTheDocument();

    gone = true;
    await act(async () => {
      await client.refetchQueries({ queryKey: formRecordDetailQueryKey(formId, rec2) });
    });
    const notFound = await screen.findByRole("dialog", { name: "Respuesta" });
    expect(await within(notFound).findByText("No encontramos esta respuesta.")).toBeInTheDocument();
    expect(within(notFound).queryByText("Ferretería Rosales")).not.toBeInTheDocument();
    expect(within(notFound).queryByRole("button", { name: "Respuesta siguiente" })).not.toBeInTheDocument();
  });

  it("en el teléfono no hay vista rápida: un enlace con ?respuesta= abre la respuesta en su pantalla", async () => {
    const undoPhone = asPhone();
    try {
      setupHandlers();
      const { container, router } = mountForms(reader, `/org/formularios/${formId}/respuestas?sort=number&respuesta=${rec2}`);
      await waitFor(() => {
        expect(router.state.location.pathname).toBe(`/org/formularios/${formId}/respuestas/${rec2}/completa`);
        expect(router.state.location.search).toBe("?sort=number");
      });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      undoPhone();
    }
  });
});
