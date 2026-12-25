import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { assistantProposalQueryKey } from "@/shared/assistant-actions";
import { server } from "@/test/mocks/server";
import type { FormCatalogItemRow, FormCatalogResponse, UpdateFormCatalogRequest } from "../api/types";
import { formsOwner, mountForms, withoutFields } from "../test/support";

// FRM-Catalogo-Opciones-Propuesta y su M-: el editor abierto desde una propuesta del asistente (catalogoptions.edit@1).
const base = "/api/organization/forms/catalogs";
const proposalUrl = "/api/organization/assistant/proposals/p-1";
const path = "/org/formularios/catalogos/c-motivos?proposal=p-1";
const catalog = (extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse => ({
  id: "c-motivos", name: "Motivos de visita", description: "Por qué se visita a un cliente.", source: "Manual", valueType: "Text",
  isActive: true, usable: true, canManage: true, itemCounts: { total: 4, active: 4 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 7, ...withoutFields(), ...extra,
});
const item = (id: string, position: number, text: string, code: string, detail: string): FormCatalogItemRow =>
  ({ id, position, text, code, detail, value: null, isActive: true, textRepeated: false, fields: {} });
const motivos = [
  item("i-seg", 1, "Seguimiento", "SEG", "Visita programada a un cliente actual"),
  item("i-ven", 2, "Venta nueva", "VEN", "Primera visita a un cliente"),
  item("i-vma", 3, "Venta mayorista", "VMA", "Visita a un cliente que compra por mayor"),
  item("i-rec", 4, "Reclamo", "REC", "Hay un problema para resolver"),
];
// Una opción de otra página: la propuesta la cambia y se ve igual.
const lejana = item("i-pos", 11, "Posventa", "POS", "Después de la venta");

function proposal(extra: Partial<AssistantProposalResponse> = {}): AssistantProposalResponse {
  return {
    id: "p-1", conversationId: "c-1", kind: "action", action: "catalogoptions.edit", version: 1, state: "new",
    target: { id: "c-motivos", label: "Motivos de visita", version: 7 }, baseVersion: 7,
    values: [
      { field: "options", value: { op: "add", key: "GAR", row: { code: "GAR", text: "Garantía", detail: "Revisar un equipo en garantía" } } },
      { field: "options", value: { op: "add", key: "INS", row: { code: "INS", text: "Instalación", detail: "Instalar un equipo vendido" } } },
      { field: "options", value: { op: "change", key: "i-ven", row: { detail: "Primera visita a un cliente nuevo" } }, label: "Venta nueva", doubt: "Assistant.Action.Doubt.Similar" },
      { field: "options", value: { op: "remove", key: "i-rec" }, label: "Reclamo" },
    ],
    ...extra,
  };
}

let puts: UpdateFormCatalogRequest[] = [];
let applied: unknown[] = [];
function serve(response: AssistantProposalResponse = proposal(), detail = catalog()) {
  puts = [];
  applied = [];
  server.use(
    http.get(`${base}/c-motivos`, () => HttpResponse.json(detail)),
    http.get(`${base}/c-motivos/items`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const ids = params.getAll("ids");
      if (ids.length) {
        const items = [...motivos, lejana].filter((row) => ids.includes(row.id));
        return HttpResponse.json({ items, page: 1, pageSize: 100, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
      }
      const search = params.get("search")?.toLowerCase();
      const items = search ? [...motivos, lejana].filter((row) => row.text.toLowerCase().includes(search) || row.code.toLowerCase().includes(search)) : motivos;
      return HttpResponse.json({ items, page: 1, pageSize: search ? 100 : 10, totalCount: search ? items.length : 11, totalPages: search ? 1 : 2, hasPrevious: false, hasNext: !search });
    }),
    http.put(`${base}/c-motivos`, async ({ request }) => {
      puts.push(await request.json() as UpdateFormCatalogRequest);
      return HttpResponse.json({ version: 8, itemIdentityMap: [{ localId: "proposal-GAR", itemId: "i-gar" }, { localId: "proposal-INS", itemId: "i-ins" }] });
    }),
    http.get(proposalUrl, () => HttpResponse.json(response)),
    http.post(`${proposalUrl}/applied`, async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json(proposal({ state: "applied" }));
    }),
  );
}

async function openProposal() {
  const mounted = mountForms(formsOwner, path);
  await screen.findByRole("textbox", { name: "Texto de Garantía" });
  return mounted;
}

const changes = () => within(screen.getByRole("table", { name: "Lo que cambia" }));
const saveButton = () => screen.getByRole("button", { name: "Guardar cambios" });

beforeAll(async () => { await import("./CatalogEditorPage"); });

describe("la propuesta del asistente en el editor de un catálogo (FRM-Catalogo-Opciones-Propuesta)", () => {
  it("todo lo propuesto se ve: la marca, «Lo que cambia» con lo que se suma, cambia y quita, las filas cargadas sin guardar y «Revisá»", async () => {
    serve();
    const { container } = await openProposal();
    expect(screen.getByText("Propuesta del asistente")).toBeInTheDocument();
    const [, row] = changes().getAllByRole("row");
    const [added, changed, removed] = within(row).getAllByRole("cell");
    expect(added).toHaveTextContent("Garantía,Instalación");
    expect(changed).toHaveTextContent("Detalle de Venta nuevaRevisá");
    expect(removed).toHaveTextContent("Reclamo");
    expect(screen.getByRole("textbox", { name: "Detalle de Instalación" })).toHaveValue("Instalar un equipo vendido");
    expect(screen.getByRole("textbox", { name: "Detalle de Venta nueva" })).toHaveValue("Primera visita a un cliente nuevo");
    expect(screen.getByText("Se borra al guardar")).toBeInTheDocument();
    expect(screen.getByText("Hay más de una opción parecida.")).toBeInTheDocument();
    expect(screen.queryByText(/cambió desde la propuesta/)).not.toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("se manda lo que se ve, con lo que la persona cambió después, y la propuesta pasa a aplicada con la versión nueva", async () => {
    serve();
    const { user } = await openProposal();
    const text = screen.getByRole("textbox", { name: "Texto de Instalación" });
    await user.clear(text);
    await user.type(text, "Instalación nueva");
    expect(changes().getAllByRole("cell")[0]).toHaveTextContent("Garantía,Instalación nueva");
    await user.click(saveButton());
    await waitFor(() => expect(applied).toEqual([{ version: 8 }]));
    expect(puts).toHaveLength(1);
    expect(puts[0]).toEqual({
      version: 7, isActive: true, name: "Motivos de visita", description: "Por qué se visita a un cliente.",
      items: [
        { itemId: "i-ven", code: "VEN", text: "Venta nueva", detail: "Primera visita a un cliente nuevo", value: null, isActive: true },
        { localId: "proposal-GAR", code: "GAR", text: "Garantía", detail: "Revisar un equipo en garantía", value: null, isActive: true },
        { localId: "proposal-INS", code: "INS", text: "Instalación nueva", detail: "Instalar un equipo vendido", value: null, isActive: true },
      ],
      deleteItems: ["i-rec"],
    });
    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());
  });

  it("una opción de otra página que cambia se ve en la tabla y viaja en el guardado", async () => {
    serve(proposal({ values: [{ field: "options", value: { op: "change", key: "i-pos", row: { text: "Posventa técnica" } }, label: "Posventa" }] }));
    const { user } = mountForms(formsOwner, path);
    expect(await screen.findByRole("textbox", { name: "Texto de Posventa técnica" })).toBeInTheDocument();
    expect(changes().getAllByRole("cell")[1]).toHaveTextContent("Texto de Posventa");
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items).toEqual([{ itemId: "i-pos", code: "POS", text: "Posventa técnica", detail: "Después de la venta", value: null, isActive: true }]);
  });

  it("si el catálogo cambió desde la propuesta, lo dice arriba", async () => {
    serve(proposal({ baseVersion: 6 }));
    await openProposal();
    expect(screen.getByText("El catálogo Motivos de visita cambió desde la propuesta.")).toBeInTheDocument();
  });

  it("«Descartar» vuelve a lo guardado y descarta la propuesta", async () => {
    serve();
    const { user, router } = await openProposal();
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Texto de Garantía" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Detalle de Venta nueva" })).toHaveValue("Primera visita a un cliente");
  });

  // E13: cada campo activo del catálogo es una columna de la fila, con su clave como nombre (spec 13, «Acciones del asistente»).
  it("una propuesta con un campo se ve entera: su columna en la nueva y en la que cambia, «Lo que cambia» con el campo, y viaja en el PUT", async () => {
    const plazo = { id: "f-plazo", key: "plazo", name: "Plazo de pago", type: "WholeNumber" as const, required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    serve(proposal({ values: [
      { field: "options", value: { op: "add", key: "GAR", row: { code: "GAR", text: "Garantía", plazo: 30 } } },
      { field: "options", value: { op: "change", key: "i-ven", row: { plazo: 1500 } }, label: "Venta nueva" },
    ] }), catalog({ fields: [plazo] }));
    const { user, container } = await openProposal();
    expect(screen.getByRole("textbox", { name: "Plazo de pago de Garantía" })).toHaveValue("30");
    expect(screen.getByRole("textbox", { name: "Plazo de pago de Venta nueva" })).toHaveValue("1500");
    const [added, changed] = changes().getAllByRole("cell");
    expect(added).toHaveTextContent("Garantía");
    expect(changed).toHaveTextContent("Plazo de pago de Venta nueva");
    expect(await axe(container)).toHaveNoViolations();
    await user.click(saveButton());
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].items).toEqual([
      { itemId: "i-ven", code: "VEN", text: "Venta nueva", detail: "Primera visita a un cliente", value: null, isActive: true, fields: { "f-plazo": "1500" } },
      { localId: "proposal-GAR", code: "GAR", text: "Garantía", detail: null, value: null, isActive: true, fields: { "f-plazo": "30" } },
    ]);
  });

  const notFound = () => HttpResponse.json({ status: 404, code: "Assistant.Proposal.NotFound", title: "No encontrado", detail: "No encontramos la propuesta." }, { status: 404 });
  it.each([
    { name: "lista", answer: () => HttpResponse.json(proposal()), status: "success", shown: "Texto de Garantía" },
    { name: "que no se pudo leer", answer: notFound, status: "error", shown: "Texto de Seguimiento" },
  ] as const)("con la ficha más lenta que la propuesta $name, abrir el editor la pide una sola vez", async ({ answer, status, shown }) => {
    serve();
    let proposalReads = 0;
    let release = () => {};
    const slowDetail = new Promise<void>((resolve) => { release = resolve; });
    server.use(
      http.get(proposalUrl, () => { proposalReads += 1; return answer(); }),
      http.get(`${base}/c-motivos`, async () => { await slowDetail; return HttpResponse.json(catalog()); }),
    );
    const { client } = mountForms(formsOwner, `${path}&tab=options`);
    const proposalKey = assistantProposalQueryKey("p-1");
    // La propuesta ya respondió y la ficha todavía no: el editor se arma después, con las dos leídas.
    await waitFor(() => expect(client.getQueryState(proposalKey)?.status).toBe(status));
    release();
    await screen.findByRole("textbox", { name: shown });
    await waitFor(() => expect(client.isFetching({ queryKey: proposalKey })).toBe(0));
    expect(proposalReads).toBe(1);
  });

  it("una propuesta de otro catálogo no se abre: el editor sigue como siempre", async () => {
    serve(proposal({ target: { id: "c-otro", label: "Otro", version: 1 } }));
    mountForms(formsOwner, `${path}&tab=options`);
    await screen.findByRole("textbox", { name: "Texto de Seguimiento" });
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Texto de Garantía" })).not.toBeInTheDocument();
    expect(screen.queryByText(/ya no está disponible/)).not.toBeInTheDocument();
  });

  it("si falta una opción que la propuesta cambia, avisa que ya no está disponible y no la aplica (KAN-149)", async () => {
    serve(proposal({ values: [
      { field: "options", value: { op: "add", key: "GAR", row: { code: "GAR", text: "Garantía" } } },
      { field: "options", value: { op: "change", key: "i-borrada", row: { detail: "Nuevo" } }, label: "Borrada" },
    ] }));
    const { container } = mountForms(formsOwner, path);
    expect(await screen.findByText(/Esta propuesta ya no está disponible/)).toBeVisible();
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Texto de Garantía" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("si falla la lectura de las opciones de la propuesta, avisa con «Reintentar» y al reintentar se abre (KAN-149)", async () => {
    serve();
    let failedOnce = false;
    server.use(http.get(`${base}/c-motivos/items`, ({ request }) => {
      const ids = new URL(request.url).searchParams.getAll("ids");
      if (ids.length) {
        if (!failedOnce) {
          failedOnce = true;
          return HttpResponse.json({ status: 500, title: "Server Error" }, { status: 500 });
        }
        const items = [...motivos, lejana].filter((row) => ids.includes(row.id));
        return HttpResponse.json({ items, page: 1, pageSize: 100, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
      }
      return HttpResponse.json({ items: motivos, page: 1, pageSize: 10, totalCount: 11, totalPages: 2, hasPrevious: false, hasNext: true });
    }));
    const { user, container } = mountForms(formsOwner, path);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No pudimos cargar las opciones de la propuesta del asistente.");
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("textbox", { name: "Texto de Garantía" })).toBeInTheDocument();
    expect(screen.getByText("Propuesta del asistente")).toBeInTheDocument();
    expect(screen.queryByText("No pudimos cargar las opciones de la propuesta del asistente.")).not.toBeInTheDocument();
  });
});

describe("la propuesta en el editor, lo que se ve (FRM-Catalogo-Opciones-Propuesta, verificación de la E12)", () => {
  it("«Revisá» va adentro del campo de texto de la opción dudosa, junto a su contador", async () => {
    serve();
    await openProposal();
    const warning = screen.getByText("Hay más de una opción parecida.");
    const cell = warning.parentElement as HTMLElement;
    const field = cell.querySelector("div.relative") as HTMLElement;
    expect(within(field).getByRole("textbox")).toBeInTheDocument();
    expect(within(field).getByText("Revisá")).toBeInTheDocument();
    expect(within(field).getByText(/\/30$/)).toBeInTheDocument();
  });
});
