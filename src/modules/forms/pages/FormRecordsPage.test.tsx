import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { asPhone } from "@/test/utils/phone";
import { clearAccessError } from "@/shared/api/accessErrorStore";
import { createQueryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { server } from "@/test/mocks/server";
import { formRecordsByFormQueryRoot, formRecordsSearchQueryKey } from "../api/records";
import type {
  FormDetailResponse,
  FormRecordColumnsResponse,
  FormRecordFile,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../api/types";
import { clearAllFormRecordStates } from "../hooks/useFormRecordViewState";
import { cachedFormSummary } from "../lib/formTabs";
import { formsMember, mountForms } from "../test/support";

const fieldClient = "00000000-0000-4000-8000-000000000101";
const fieldSale = "00000000-0000-4000-8000-000000000102";
const fieldAmount = "00000000-0000-4000-8000-000000000103";
const fieldFaults = "00000000-0000-4000-8000-000000000104";
const fieldNotes = "00000000-0000-4000-8000-000000000105";
const fieldRetired = "00000000-0000-4000-8000-000000000106";
const catCuitId = "00000000-0000-4000-8000-000000000201";

const formId = "f-visita";
const rec1 = "00000000-0000-4000-8000-000000000301";
const rec2 = "00000000-0000-4000-8000-000000000302";

it("el conteo por canal de la caché no se toma como total del formulario", () => {
  const client = createQueryClient();
  client.setQueryData(formRecordsSearchQueryKey(formId, { page: 1, pageSize: 10, filters: { channel: ["web"] } }), makeRows(false));
  expect(cachedFormSummary(client, formId)).toEqual({ name: undefined, recordCount: undefined });
});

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
    { key: `field:${fieldClient}`, fieldId: fieldClient, label: "Cliente", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldClient}:cuit`, fieldId: fieldClient, label: "Cliente · CUIT", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: { id: catCuitId, key: "cuit", name: "CUIT" } },
    { key: `field:${fieldSale}`, fieldId: fieldSale, label: "¿Se concretó la venta?", type: "YesNo", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldAmount}`, fieldId: fieldAmount, label: "Monto estimado", type: "Number", retired: false, sortable: true, decimals: 2, catalogField: null },
    { key: `field:${fieldFaults}`, fieldId: fieldFaults, label: "Fallas", type: "MultiChoice", retired: false, sortable: false, decimals: null, catalogField: null },
    { key: `field:${fieldNotes}`, fieldId: fieldNotes, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldRetired}`, fieldId: fieldRetired, label: "Contacto en el local", type: "ShortText", retired: true, sortable: true, decimals: null, catalogField: null },
  ],
  versions: [4, 3],
  searchLabels: ["Observaciones"],
};

function makeRows(includeCustomer: boolean): PagedResultOfFormRecordRowResponse {
  return {
    items: [
      {
        id: rec1,
        displayNumber: "VIS-000130",
        versionNumber: 4,
        submittedAtUtc: "2026-10-15T19:20:00Z",
        channel: "whatsapp",
        respondent: { kind: "Member", id: "00000000-0000-4000-8000-000000000401", name: "Paula Méndez" },
        companies: [{ id: "00000000-0000-4000-8000-000000000501", name: "Delta S.A." }],
        values: {
          [fieldClient]: {
            kind: "choices",
            choices: [{
              id: "00000000-0000-4000-8000-000000000601",
              label: "Corralón El Puente",
              code: null,
              detail: null,
              value: null,
              catalogName: "Clientes",
              fields: [{ key: "cuit", name: "CUIT", type: "Text", value: "30-70988123-4", text: null }],
            }],
          },
          [fieldSale]: { kind: "bool", bool: false },
          [fieldAmount]: null,
          [fieldFaults]: {
            kind: "choices",
            choices: [
              { id: "00000000-0000-4000-8000-000000000602", label: "Ruido", code: null, detail: null, value: null, catalogName: null, fields: [] },
              { id: "00000000-0000-4000-8000-000000000603", label: "Frío", code: null, detail: null, value: null, catalogName: null, fields: [] },
            ],
          },
          [fieldNotes]: { kind: "text", text: "Pidieron presupuesto." },
        },
      },
      {
        id: rec2,
        displayNumber: "VIS-000127",
        versionNumber: 3,
        submittedAtUtc: "2026-10-14T12:30:00Z",
        channel: "whatsapp",
        respondent: includeCustomer
          ? { kind: "Contact", id: "00000000-0000-4000-8000-000000000402", name: "Marta Gil" }
          : { kind: "Member", id: null, name: null },
        companies: [],
        values: {
          [fieldClient]: {
            kind: "choices",
            choices: [{
              id: "00000000-0000-4000-8000-000000000604",
              label: "Ferretería Sur",
              code: null,
              detail: null,
              value: null,
              catalogName: "Clientes",
              fields: [],
            }],
          },
          [fieldSale]: { kind: "bool", bool: true },
          [fieldAmount]: { kind: "number", number: "0" },
          [fieldNotes]: null,
          [fieldRetired]: { kind: "text", text: "Juan Ortiz" },
        },
      },
    ],
    page: 1,
    pageSize: 10,
    totalCount: 24,
    totalPages: 3,
    hasPrevious: false,
    hasNext: true,
  };
}

const readerAndExporter = formsMember(["forms.read", "formrecords.read", "formrecords.export"]);

beforeAll(async () => {
  await import("./FormRecordsPage");
});

beforeEach(() => {
  clearAllFormRecordStates();
  window.localStorage.clear();
  window.sessionStorage.clear();
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.get(`/api/organization/forms/${formId}`, () => HttpResponse.json(publishedForm)),
    http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(columnsResponse)),
    http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json({ total: 24, dimensions: [] })),
  );
});

describe("FormRecordsPage (E15 · F3)", () => {
  it.each([false, true])("filtra dos estados y conserva la selección al volver del selector, teléfono %s", async (phone) => {
    const restore = phone ? asPhone() : () => undefined;
    const searches: SearchFormRecordsRequest[] = [];
    const api = `/api/organization/forms/${formId}/records`;
    server.use(
      http.get(api + "/columns", () => HttpResponse.json({ ...columnsResponse, approvals: true })),
      http.post(api + "/search", async ({ request }) => {
        searches.push(await request.json() as SearchFormRecordsRequest);
        return HttpResponse.json(makeRows(false));
      }),
      http.post("/api/organization/forms/documents/facets", () => HttpResponse.json({ total: 0, states: [], companies: [], forms: [] })),
    );
    try {
      const { user, router } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
      await screen.findByText("VIS-000130");
      if (phone) await user.click(screen.getByRole("button", { name: "Filtros de respuestas" }));
      const filters = phone ? screen.getByRole("dialog", { name: "Filtros" }) : screen.getByRole("search");
      await user.click(within(filters).getByRole("button", { name: /^Estado(?: Todos los estados)?$/ }));
      await user.click(await screen.findByRole("option", { name: "Por aprobar" }));
      await user.click(screen.getByRole("option", { name: "Aprobada" }));
      await waitFor(() => expect(searches.at(-1)?.filters?.state).toEqual(["Approved", "PendingApproval"]));
      await user.keyboard("{Escape}");
      if (phone) await user.click(screen.getByRole("button", { name: "Volver" }));
      await user.click(await screen.findByRole("button", { name: "Quitar Estado: Por aprobar" }));
      await waitFor(() => expect(searches.at(-1)?.filters?.state).toEqual(["Approved"]));
      expect(router.state.location.search).toBe("");
    } finally {
      restore();
    }
  });

  it("muestra la baja de las columnas y conserva la versión del historial al cambiar de idioma", async () => {
    const api = `/api/organization/forms/${formId}/records`;
    server.use(
      http.get(`${api}/columns`, () => HttpResponse.json({ ...columnsResponse, deactivatedAtUtc: "2026-10-09T13:12:00Z" })),
      http.post(`${api}/search`, () => HttpResponse.json(makeRows(false))),
    );
    const { client } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.queryByText("Versión 4 publicada")).toBeNull();
    expect(screen.getByText("De baja · versión 4")).toBeVisible();
    try {
      // Al releer el catálogo, la cultura de la cuenta tiene prioridad sobre la del navegador.
      await act(async () => { client.setQueryData(currentUserQueryKey, { ...readerAndExporter, culture: "en-US" }); });
      expect(await screen.findByText("Deactivated · version 4")).toBeVisible();
      expect(screen.queryByText("Responses · version 4 published")).toBeNull();
    } finally {
      await act(async () => { client.setQueryData(currentUserQueryKey, readerAndExporter); });
    }
    expect(await screen.findByText("De baja · versión 4")).toBeVisible();
  });

  it("quien solo carga lee columnas, facetas y planilla propias sin Cargó, exportación ni tablero", async () => {
    const own = `/api/organization/forms/${formId}/own-records`;
    const ownRows = { ...makeRows(false), totalCount: 2, totalPages: 1, hasNext: false };
    const requests: SearchFormRecordsRequest[] = [];
    server.use(
      http.get(`${own}/columns`, () => HttpResponse.json({ ...columnsResponse, canLoad: true })),
      http.post(`${own}/facets`, () => HttpResponse.json({ total: 2, dimensions: [] })),
      http.post(`${own}/search`, async ({ request }) => {
        requests.push(await request.json() as SearchFormRecordsRequest);
        return HttpResponse.json(ownRows);
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"]), `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Empresa" })).toBeInTheDocument();
    expect(document.querySelector("[data-slot=page-cover]")).toHaveTextContent("Mis respuestas · 2 respuestas");
    expect(screen.queryByRole("columnheader", { name: "Cargó" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Tablero" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Exportar a Excel" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agregar respuesta" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Filtros" }));
    expect(screen.queryByRole("tab", { name: "Cargó" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Canal" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    const filterBar = screen.getByRole("search");
    await user.click(within(filterBar).getByRole("button", { name: "Canal" }));
    await user.click(await screen.findByRole("option", { name: "App" }));
    await waitFor(() => expect(requests.at(-1)?.filters).toEqual({ channel: ["web"] }));
  });
  it.each([false, true])("distingue el bloque, sus estados y un cálculo ordenable con modo teléfono %s", async (phone) => {
    const restore = phone ? asPhone() : () => undefined;
    const blockId = "00000000-0000-4000-8000-000000000107";
    const totalId = "00000000-0000-4000-8000-000000000108";
    const page = makeRows(true);
    Object.assign(page.items[0]!.values, {
      [fieldAmount]: { kind: "hidden" },
      [blockId]: { kind: "rows", count: 3 },
      [totalId]: null,
    });
    Object.assign(page.items[1]!.values, { [totalId]: { kind: "money", amount: 2506.5, currency: "ARS" } });
    const requests: SearchFormRecordsRequest[] = [];
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json({
        ...columnsResponse,
        columns: [
          ...columnsResponse.columns,
          { key: `field:${blockId}`, fieldId: blockId, label: "Productos", type: "Rows", retired: false, sortable: false },
          { key: `field:${totalId}`, fieldId: totalId, label: "Total", type: "Calculation", retired: false, sortable: true, decimals: 2, currency: "ARS" },
        ],
      } satisfies FormRecordColumnsResponse)),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        requests.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(page);
      }),
    );
    try {
      const { user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
      const row = await screen.findByRole("link", { name: "VIS-000130" });
      expect(screen.getByText(/\$\s*2\.506,50/)).toBeVisible();
      if (phone) {
        // El importe es el primer cálculo; sin él no va nada, ni «Sin respuesta» ni un guion. El bloque se ve adentro.
        expect(row.closest("li")).toHaveTextContent(/^VIS-000130Recibida\s*Cliente Corralón El Puente$/u);
        expect(screen.getByRole("link", { name: "VIS-000127" }).closest("li")).toHaveTextContent(/Total \$\s*2\.506,50$/u);
        expect(screen.queryByText("3 ítems")).not.toBeInTheDocument();
      } else {
        for (const text of ["No se mostró", "3 ítems", "Sin respuesta"]) {
          expect(within(row.closest("tr")!).getByText(text)).toBeVisible();
        }
        expect(within(screen.getByRole("columnheader", { name: "Productos" })).queryByRole("button")).not.toBeInTheDocument();
        await user.click(within(screen.getByRole("columnheader", { name: "Total" })).getByRole("button", { name: "Total" }));
        await waitFor(() => expect(requests.at(-1)).toMatchObject({ sort: "-field", sortFieldId: totalId }));
      }
    } finally {
      restore();
    }
  });

  async function checkRecordPhotos(scope: "records" | "own-records") {
    const api = `/api/organization/forms/${formId}/${scope}`;
    const photoField = "photo-field";
    const docField = "document-field";
    const files: FormRecordFile[] = [
      { id: "first-photo", fieldId: photoField, name: "fachada.jpg", kind: "Image", mediaType: "image/jpeg", size: 20, hasThumbnail: true },
      { id: "second-photo", fieldId: photoField, name: "local.jpg", kind: "Image", mediaType: "image/jpeg", size: 30, hasThumbnail: true },
    ];
    const page = makeRows(true);
    const submittedAtUtc = "2026-10-15T01:20:00Z";
    page.items[0]!.submittedAtUtc = submittedAtUtc;
    Object.assign(page.items[0]!.values, {
      [photoField]: { kind: "files", files },
      [docField]: { kind: "files", files: [
        { id: "document", fieldId: docField, name: "remito-privado.pdf", kind: "Document", mediaType: "application/pdf", size: 40, hasThumbnail: false },
      ] },
    });
    const thumbnails: string[] = [];
    const originals: string[] = [];
    server.use(
      http.post(`${api}/facets`, () => HttpResponse.json({ total: 2, dimensions: [] })),
      http.get(`${api}/columns`, () => HttpResponse.json({
        ...columnsResponse,
        columns: [...columnsResponse.columns,
          { key: `field:${photoField}`, fieldId: photoField, label: "Fotos de la visita", type: "Photo", retired: false, sortable: true },
          { key: `field:${docField}`, fieldId: docField, label: "Remito firmado", type: "Document", retired: false, sortable: true }],
      })),
      http.post(`${api}/search`, () => HttpResponse.json(page)),
      http.get(`${api}/${rec1}/files/:fileId/thumbnail`, ({ params }) => {
        thumbnails.push(String(params.fileId));
        return new HttpResponse(null, { status: 404 });
      }),
      http.get(`${api}/${rec1}/files/:fileId/content`, ({ params }) => {
        originals.push(String(params.fileId));
        if (originals.length <= 2) return new HttpResponse("foto");
        return HttpResponse.json({ status: 403, code: "Auth.Forbidden" }, { status: 403 });
      }),
    );
    const member = scope === "own-records" ? formsMember(["formrecords.create"]) : readerAndExporter;
    const { user, unmount } = mountForms(member, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByText("2 fotos")).toBeVisible();
    expect(screen.getByText("1 documento")).toBeVisible();
    expect(screen.queryByText("remito-privado.pdf")).not.toBeInTheDocument();
    const headers = ["Fotos de la visita", "Remito firmado"];
    for (const name of headers) {
      expect(within(screen.getByRole("columnheader", { name })).queryByRole("button")).not.toBeInTheDocument();
    }
    expect(originals).toEqual([]);
    await waitFor(() => expect(thumbnails).toEqual(["first-photo"]));
    await user.click(screen.getByRole("button", { name: "Ver las fotos" }));
    const viewer = within(await screen.findByRole("dialog", { name: "Fotos" }));
    for (const [index, file] of files.entries()) {
      if (index > 0) await user.keyboard("{ArrowRight}");
      expect(await viewer.findByRole("img", { name: file.name })).toBeVisible();
      expect(viewer.getAllByRole("term").map((term) => term.textContent)).toContain("Fecha de respuesta");
      expect(viewer.getByText("14/10/2026, 22:20")).toHaveAttribute("datetime", submittedAtUtc);
    }
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(originals).toEqual(["first-photo", "second-photo", "first-photo"]));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Fotos" })).not.toBeInTheDocument());
    unmount();
  }

  it("mantiene la fecha de respuesta en ambas fotos de Respuestas y Mis respuestas y cierra ante un 403", async () => {
    await checkRecordPhotos("records");
    await checkRecordPhotos("own-records");
  });

  it("renderiza columnas fijas con N° pinned, «Es cliente» condicional (206), valores «—» / «Sin respuesta» / 0 / false / varias / subcolumnas y columnas retiradas ocultas por defecto", async () => {
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(makeRows(true))),
    );

    const { container, router, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);

    expect(await screen.findByText("Versión 4 publicada")).toBeVisible();
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toHaveAttribute(
      "href",
      `/org/formularios/${formId}/respuestas?respuesta=${rec1}`,
    );
    // «Exportar a Excel» va en la banda con el permiso y respuestas (F7).
    expect(screen.getByRole("button", { name: "Exportar a Excel" })).toBeEnabled();

    const headers = screen.getAllByRole("columnheader").map((head) => head.textContent?.replace(/[↑↓]/g, "").trim());
    expect(headers).toEqual([
      "N°",
      "Recibida",
      "Cargó",
      "Es cliente",
      "Canal",
      "Empresas",
      "Cliente",
      "Cliente · CUIT",
      "¿Se concretó la venta?",
      "Monto estimado",
      "Fallas",
      "Observaciones",
    ]);
    expect(screen.getByRole("columnheader", { name: "N°" })).toHaveAttribute("data-pinned", "left");

    // 206: Marta Gil no tiene insignia pegada al nombre; «Es cliente» va después de Cargó con «Sí» y «—».
    const rows = screen.getAllByRole("row");
    const row1Cells = within(rows[1]!).getAllByRole("cell");
    const row2Cells = within(rows[2]!).getAllByRole("cell");
    expect(row1Cells[2]).toHaveTextContent(/^Paula Méndez$/);
    expect(row1Cells[3]).toHaveTextContent("—");
    expect(row1Cells[7]).toHaveTextContent("30-70988123-4");
    expect(row1Cells[8]).toHaveTextContent("No");
    expect(row1Cells[9]).toHaveTextContent("Sin respuesta");
    expect(row1Cells[10]).toHaveTextContent("Ruido, Frío");

    expect(row2Cells[2]).toHaveTextContent(/^Marta Gil$/);
    expect(row2Cells[3]).toHaveTextContent("Sí");
    expect(row2Cells[7]).toHaveTextContent("—");
    expect(row2Cells[9]).toHaveTextContent("0,00");
    expect(row2Cells[10]).toHaveTextContent("—");

    // Prender la columna retirada en «Columnas» guarda solo esa diferencia en la URL y muestra su valor histórico.
    await user.click(screen.getByRole("button", { name: "Columnas" }));
    const listbox = await screen.findByRole("listbox", { name: "Columnas" });
    await user.click(within(listbox).getByRole("option", { name: "Contacto en el local" }));
    await user.keyboard("{Escape}");

    expect(new URLSearchParams(router.state.location.search).get("columns")).toBe(`field:${fieldRetired}`);
    expect(await screen.findByRole("columnheader", { name: "Contacto en el local" })).toBeVisible();
    expect(screen.getByText("Juan Ortiz")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("omite la columna «Es cliente» si ninguna fila de la página es de un cliente y muestra «Persona sin información»", async () => {
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(makeRows(false))),
    );

    mountForms(formsMember(["formrecords.read"]), `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: "Es cliente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Exportar a Excel" })).not.toBeInTheDocument();
    expect(screen.getByText("Persona sin información")).toBeVisible();
  });

  it("ordena al primer toque en el sentido útil desde el encabezado y «Ordenar por», vuelve a la página 1, conserva el orden al limpiar y nunca filtra lo privado a la URL", async () => {
    const requests: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        requests.push(body);
        return HttpResponse.json({
          ...makeRows(true),
          page: body.page ?? 1,
        });
      }),
    );

    const { router, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();

    const sortBy = screen.getByRole("button", { name: "Ordenar por: Recibida, más reciente primero" });
    expect(sortBy.parentElement?.lastElementChild).toBe(sortBy);

    // Ir a la página 2 y ordenar por «Monto estimado» (número -> mayor a menor al primer toque) vuelve a la página 1.
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2));

    await user.click(screen.getByRole("button", { name: "Monto estimado" }));
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        page: 1,
        sort: "-field",
        sortFieldId: fieldAmount,
      }),
    );
    expect(screen.getByRole("button", { name: "Ordenar por: Monto estimado, de mayor a menor" })).toBeVisible();

    // Ordenar desde «Ordenar por» por la subcolumna «Cliente · CUIT» (texto -> de la A a la Z).
    await user.click(screen.getByRole("button", { name: /^Ordenar por:/ }));
    const sortDialog = await screen.findByRole("dialog", { name: "Ordenar por" });
    await user.click(within(sortDialog).getByRole("button", { name: /^Columna/ }));
    await user.click(await screen.findByRole("option", { name: "Cliente · CUIT" }));
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        page: 1,
        sort: "catalogField",
        sortFieldId: fieldClient,
        sortCatalogFieldId: catCuitId,
      }),
    );

    // Escribir en el buscador privado nunca pasa a la URL ni al storage, y «Limpiar» conserva el orden elegido.
    const searchInput = screen.getByRole("searchbox", { name: "Buscar en textos largos" });
    await user.type(searchInput, "compresor secreto");
    await waitFor(() => expect(requests.at(-1)?.filters?.search).toBe("compresor secreto"));
    expect(router.state.location.search).toBe(`?sort=field%3A${fieldClient}%3Acuit`);
    expect(router.state.location.search).not.toContain("compresor");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await user.click(screen.getByRole("button", { name: /^Limpiar/ }));
    await waitFor(() => expect(requests.at(-1)?.filters?.search).toBeUndefined());
    expect(requests.at(-1)).toMatchObject({
      sort: "catalogField",
      sortFieldId: fieldClient,
      sortCatalogFieldId: catCuitId,
    });
  });

  it("atenúa las filas mientras relee (115) y ante un 403 retira todos los datos en pantalla y limpia lo privado en memoria", async () => {
    let releaseRefetch!: () => void;
    let mode: "ok" | "hang" | "forbidden" = "ok";

    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async () => {
        if (mode === "hang") {
          await new Promise<void>((resolve) => {
            releaseRefetch = resolve;
          });
          return HttpResponse.json(makeRows(true));
        }
        if (mode === "forbidden") {
          return HttpResponse.json(
            { status: 403, code: "Authorization.Forbidden", title: "Prohibido", detail: "No tenés permiso." },
            { status: 403 },
          );
        }
        return HttpResponse.json(makeRows(true));
      }),
    );

    const { container, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();

    // 115: mientras relee, la tabla queda atenuada con tabla-relee e inert.
    mode = "hang";
    await user.click(screen.getByRole("button", { name: "Cliente" }));
    await waitFor(() => expect(container.querySelector("thead")).toHaveClass("tabla-relee"));
    expect(container.querySelector("tbody")).toHaveClass("opacity-50");
    expect(container.querySelector("tbody")).toHaveAttribute("inert");
    releaseRefetch();
    await waitFor(() => expect(container.querySelector("thead")).not.toHaveClass("tabla-relee"));

    // Un 403 al releer retira toda fila previa (nada de keepPreviousData visible) y muestra «No tenés permiso.».
    mode = "forbidden";
    await user.click(screen.getByRole("button", { name: "Cliente" }));
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.queryByText("VIS-000130")).not.toBeInTheDocument();
    expect(screen.queryByText("Paula Méndez")).not.toBeInTheDocument();
  });

  it("en el teléfono cada respuesta va en dos líneas, abre su pantalla completa y pasa vitest-axe", async () => {
    const restore = asPhone();
    try {
      server.use(
        http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(makeRows(true))),
      );

      const { container } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
      const cardLink = await screen.findByRole("link", { name: "VIS-000130" });
      // En el teléfono, «Exportar a Excel» va en «Acciones» (F7).
      expect(screen.getByRole("button", { name: "Acciones de Visita a cliente" })).toBeVisible();
      expect(cardLink).toHaveAttribute("href", `/org/formularios/${formId}/respuestas/${rec1}/completa`);
      expect(cardLink.closest("li")).toHaveTextContent(/^VIS-000130Recibida\s*Cliente Corralón El Puente$/u);
      // Si la respondió un cliente, es él.
      expect(screen.getByRole("link", { name: "VIS-000127" }).closest("li")).toHaveTextContent(/^VIS-000127Recibida\s*Cliente Marta Gil$/u);
      expect(document.querySelector("[data-slot=page-cover]")).toHaveTextContent("Versión 4 publicada · 24 respuestas");
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  it("al pasar a otro formulario en la misma ruta arranca de cero, sin la búsqueda que esperaba del anterior", async () => {
    const otherId = "f-otro";
    const ownSearches: SearchFormRecordsRequest[] = [];
    const otherSearches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        ownSearches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(makeRows(true));
      }),
      http.get(`/api/organization/forms/${otherId}/records/columns`, () => HttpResponse.json({ ...columnsResponse, formName: "Pedir repuesto" })),
      http.post(`/api/organization/forms/${otherId}/records/facets`, () => HttpResponse.json({ total: 0, dimensions: [] })),
      http.post(`/api/organization/forms/${otherId}/records/search`, async ({ request }) => {
        otherSearches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false });
      }),
    );

    const { router, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await user.type(screen.getByRole("searchbox", { name: "Buscar en textos largos" }), "compresor secreto");
    await waitFor(() => expect(ownSearches.at(-1)?.filters?.search).toBe("compresor secreto"));

    await act(() => router.navigate(`/org/formularios/${otherId}/respuestas`));
    expect(await screen.findByRole("heading", { level: 1, name: "Pedir repuesto" })).toBeVisible();
    await waitFor(() => expect(otherSearches.length).toBeGreaterThan(0));
    expect(otherSearches.map((body) => body.filters?.search)).not.toContain("compresor secreto");
  });

  it("ante un 403 que cambia la pantalla entera retira lo privado y las filas guardadas del formulario", async () => {
    let forbidden = false;
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, () => forbidden
        ? HttpResponse.json({ status: 403, code: "Authorization.Forbidden", title: "Prohibido", detail: "No tenés permiso." }, { status: 403 })
        : HttpResponse.json(makeRows(true))),
    );

    const { client, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await user.type(screen.getByRole("searchbox", { name: "Buscar en textos largos" }), "compresor secreto");
    await waitFor(() => expect(screen.getByRole("searchbox", { name: "Buscar en textos largos" })).toHaveValue("compresor secreto"));

    forbidden = true;
    await user.click(screen.getByRole("button", { name: "Cliente" }));
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(client.getQueryCache().findAll({ queryKey: formRecordsByFormQueryRoot(formId) })).toEqual([]);

    // Con el permiso de vuelta, la planilla arranca sin la búsqueda privada de antes del 403.
    forbidden = false;
    act(() => clearAccessError());
    expect(await screen.findByRole("searchbox", { name: "Buscar en textos largos" })).toHaveValue("");
  });

  it("si falla una página nueva conserva las filas de antes con su aviso, y el paginador no se mueve mientras espera ni sobre las de antes", async () => {
    let release!: () => void;
    let mode: "ok" | "hang" | "fail" = "ok";
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        if (mode === "hang") {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        if (mode === "fail") return HttpResponse.json({ status: 500, title: "Error" }, { status: 500 });
        return HttpResponse.json({ ...makeRows(true), page: body.page ?? 1, hasPrevious: (body.page ?? 1) > 1 });
      }),
    );

    const { user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();

    // Mientras llega la página 2, lo que se ve es la 1: el paginador no deja pedir otra desde ahí.
    mode = "hang";
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled());
    mode = "ok";
    release();
    await waitFor(() => expect(screen.getByRole("button", { name: "Página anterior" })).toBeEnabled());

    // FRM-Respuestas: si la página 3 no llega, siguen las filas de antes con el aviso, no el error de la primera carga.
    mode = "fail";
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("No pudimos actualizar las respuestas. Siguen las de antes.")).toBeVisible();
    expect(screen.getByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.queryByText("No pudimos cargar las respuestas.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });

  it("las filas de antes salen de la caché: si se retiran de ahí, dejan de verse", async () => {
    let fail = false;
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        if (fail) return HttpResponse.json({ status: 500, title: "Error" }, { status: 500 });
        return HttpResponse.json({ ...makeRows(true), page: body.page ?? 1, hasPrevious: (body.page ?? 1) > 1 });
      }),
    );

    const { client, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    fail = true;
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(await screen.findByText("No pudimos actualizar las respuestas. Siguen las de antes.")).toBeVisible();
    expect(screen.getByRole("link", { name: "VIS-000130" })).toBeVisible();

    act(() => {
      client.removeQueries({ queryKey: formRecordsSearchQueryKey(formId, { page: 1, pageSize: 10, sort: "-submittedAtUtc" }), exact: true });
    });
    await act(() => client.refetchQueries({ queryKey: formRecordsByFormQueryRoot(formId), type: "active" }));
    expect(await screen.findByText("No pudimos cargar las respuestas.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "VIS-000130" })).not.toBeInTheDocument();
  });

  it("decide que el formulario no tiene respuestas solo con un resultado sin filtros: borrar una búsqueda sin resultados deja la barra", async () => {
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        return body.filters?.search
          ? HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })
          : HttpResponse.json(makeRows(true));
      }),
    );

    const { user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    const search = screen.getByRole("searchbox", { name: "Buscar en textos largos" });
    await user.type(search, "zzz");
    expect(await screen.findByText("Ninguna respuesta coincide con la búsqueda.")).toBeVisible();

    // La búsqueda se borra enseguida, pero el pedido sin ella sale después: mientras tanto el vacío sigue siendo de la búsqueda.
    await user.clear(search);
    expect(screen.getByRole("searchbox", { name: "Buscar en textos largos" })).toBe(search);
    expect(screen.queryByText("Todavía no llegaron respuestas.")).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
  });

  it("«Ordenar por» dice el orden fijo activo aunque su columna no se vea", async () => {
    server.use(
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(makeRows(false))),
    );

    // «Recibida» oculta en «Columnas», con el orden por omisión.
    const hiddenReceived = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas?columns=submittedAtUtc`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: /Recibida/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ordenar por: Recibida, más reciente primero" })).toBeVisible();
    hiddenReceived.unmount();

    // «Es cliente» sin clientes en la página (206): la columna no va, pero el orden sigue diciéndose.
    const noCustomers = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas?sort=-respondentKind`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: /Es cliente/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Ordenar por: Es cliente, / })).toBeVisible();
    noCustomers.unmount();
  });
});

describe("FormRecordsPage (E16 · F6)", () => {
  const catZonaId = "00000000-0000-4000-8000-000000000202";
  const zonaKey = `field:${fieldClient}:zona`;
  const withFilterColumn: FormRecordColumnsResponse = {
    ...columnsResponse,
    columns: columnsResponse.columns.flatMap((col) =>
      col.key === `field:${fieldClient}:cuit`
        ? [
            { ...col, catalogField: { id: catCuitId, key: "cuit", name: "CUIT", role: "Data" as const } },
            { ...col, key: zonaKey, label: "Cliente · Zona", catalogField: { id: catZonaId, key: "zona", name: "Zona", role: "Filter" as const } },
          ]
        : [col],
    ),
  };
  const rowsWithZona = (): PagedResultOfFormRecordRowResponse => {
    const page = makeRows(true);
    const [first, ...rest] = page.items;
    const client = first!.values[fieldClient];
    return {
      ...page,
      items: [
        {
          ...first!,
          values: {
            ...first!.values,
            [fieldClient]: client?.kind === "choices"
              ? {
                  ...client,
                  choices: client.choices.map((choice) => ({
                    ...choice,
                    fields: [...choice.fields, { key: "zona", name: "Zona", type: "Catalog", value: "z-centro", text: "Centro" }],
                  })),
                }
              : client,
          },
        },
        ...rest,
      ],
    };
  };

  beforeEach(() => {
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(withFilterColumn)),
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(rowsWithZona())),
    );
  });

  it("las subcolumnas de un filtro salen apagadas en «Columnas» y se prenden guardando solo esa diferencia en la URL", async () => {
    const { container, router, user } = mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
    await screen.findByRole("link", { name: "VIS-000130" });

    expect(screen.getByRole("columnheader", { name: "Cliente · CUIT" })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: "Cliente · Zona" })).not.toBeInTheDocument();
    expect(screen.queryByText("Centro")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Columnas" }));
    const listbox = await screen.findByRole("listbox", { name: "Columnas" });
    expect(within(listbox).getByRole("option", { name: "Cliente · CUIT" })).toHaveAttribute("aria-selected", "true");
    const zona = within(listbox).getByRole("option", { name: "Cliente · Zona" });
    expect(zona).toHaveAttribute("aria-selected", "false");
    await user.click(zona);
    await user.keyboard("{Escape}");

    expect(new URLSearchParams(router.state.location.search).get("columns")).toBe(zonaKey);
    expect(await screen.findByRole("columnheader", { name: "Cliente · Zona" })).toBeVisible();
    expect(screen.getByText("Centro")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en el teléfono no hay «Columnas» y la fila no trae la subcolumna del filtro", async () => {
    const restore = asPhone();
    try {
      mountForms(readerAndExporter, `/org/formularios/${formId}/respuestas`);
      const cardLink = await screen.findByRole("link", { name: "VIS-000130" });
      expect(screen.queryByRole("button", { name: "Columnas" })).not.toBeInTheDocument();
      expect(cardLink.closest("li")).not.toHaveTextContent("Cliente · Zona");
      expect(screen.queryByText("Centro")).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });
});
