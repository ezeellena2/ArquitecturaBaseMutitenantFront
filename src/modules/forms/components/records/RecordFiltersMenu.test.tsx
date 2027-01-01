import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type {
  FormDetailResponse,
  FormRecordColumnsResponse,
  FormRecordFacetOptionsRequest,
  FormRecordFacetsResponse,
  PagedResultOfFormRecordRowResponse,
  SearchFormRecordsRequest,
} from "../../api/types";
import { clearAllFormRecordStates } from "../../hooks/useFormRecordViewState";
import { formsMember, mountForms } from "../../test/support";
import "./RecordFiltersMenu";

const fieldSupplier = "00000000-0000-4000-8000-000000000701";
const fieldVisitDate = "00000000-0000-4000-8000-000000000702";
const fieldSale = "00000000-0000-4000-8000-000000000703";
const fieldAmount = "00000000-0000-4000-8000-000000000704";
const fieldReason = "00000000-0000-4000-8000-000000000705";
const fieldFaults = "00000000-0000-4000-8000-000000000706";
const fieldNotes = "00000000-0000-4000-8000-000000000707";
const catCuitId = "00000000-0000-4000-8000-000000000799";

const formId = "f-visita";
const rec1 = "00000000-0000-4000-8000-000000000801";
const companyDelta = "00000000-0000-4000-8000-000000000851";
const memberAna = "00000000-0000-4000-8000-000000000861";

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
    { key: `field:${fieldSupplier}`, fieldId: fieldSupplier, label: "Proveedor", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldSupplier}:cuit`, fieldId: fieldSupplier, label: "Proveedor · CUIT", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: { id: catCuitId, key: "cuit", name: "CUIT" } },
    { key: `field:${fieldVisitDate}`, fieldId: fieldVisitDate, label: "Fecha de la visita", type: "Date", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldSale}`, fieldId: fieldSale, label: "¿Se concretó la venta?", type: "YesNo", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldAmount}`, fieldId: fieldAmount, label: "Monto estimado", type: "Number", retired: false, sortable: true, decimals: 2, catalogField: null },
    { key: `field:${fieldReason}`, fieldId: fieldReason, label: "Motivo", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldFaults}`, fieldId: fieldFaults, label: "Fallas", type: "MultiChoice", retired: false, sortable: false, decimals: null, catalogField: null },
    { key: `field:${fieldNotes}`, fieldId: fieldNotes, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
  ],
  versions: [4, 3],
  searchLabels: ["Observaciones"],
};

const sampleRows: PagedResultOfFormRecordRowResponse = {
  items: [
    {
      id: rec1,
      displayNumber: "VIS-000130",
      versionNumber: 4,
      submittedAtUtc: "2026-10-15T19:20:00Z",
      channel: "whatsapp",
      respondent: { kind: "Member", id: memberAna, name: "Ana Gómez" },
      companies: [{ id: companyDelta, name: "Delta S.A." }],
      values: {
        [fieldSupplier]: {
          kind: "choices",
          choices: [{
            id: "opt-puente",
            label: "Corralón El Puente",
            code: null,
            detail: null,
            value: null,
            catalogName: "Proveedores",
            fields: [{ key: "cuit", name: "CUIT", type: "Text", value: "30-70988123-4", text: null }],
          }],
        },
        [fieldVisitDate]: { kind: "date", date: "2026-10-15" },
        [fieldSale]: { kind: "bool", bool: true },
        [fieldAmount]: { kind: "number", number: "950000" },
        [fieldReason]: {
          kind: "choices",
          choices: [{ id: "opt-venta", label: "Venta nueva", code: null, detail: null, value: null, catalogName: null, fields: [] }],
        },
        [fieldFaults]: {
          kind: "choices",
          choices: [{ id: "opt-ruido", label: "Ruido", code: null, detail: null, value: null, catalogName: null, fields: [] }],
        },
        [fieldNotes]: { kind: "text", text: "Entrega confirmada." },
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

function makeFacets(): FormRecordFacetsResponse {
  const firstPageSuppliers = Array.from({ length: 20 }, (_, i) => ({
    value: `sup-${i + 1}`,
    label: `Proveedor ${String(i + 1).padStart(2, "0")}`,
    count: 5,
    retired: false,
  }));
  return {
    total: 24,
    dimensions: [
      {
        key: "company",
        hasMore: false,
        options: [
          { value: companyDelta, label: "Delta S.A.", count: 18, retired: false },
          { value: "none", label: "Sin empresa", count: 6, retired: false },
        ],
      },
      {
        key: "respondent",
        hasMore: false,
        options: [
          { value: `Member:${memberAna}`, label: "Ana Gómez", count: 12, retired: false },
        ],
      },
      {
        key: `field:${fieldSupplier}`,
        hasMore: true,
        options: firstPageSuppliers,
      },
      {
        key: `field:${fieldReason}`,
        hasMore: false,
        options: [
          { value: "opt-seguimiento", label: "Seguimiento", count: 9, retired: false },
          { value: "opt-venta", label: "Venta nueva", count: 11, retired: false },
          { value: "opt-reclamo", label: "Reclamo", count: 4, retired: false },
        ],
      },
      {
        key: `field:${fieldFaults}`,
        hasMore: false,
        options: [
          { value: "opt-frio", label: "Frío", count: 7, retired: false },
          { value: "opt-ruido", label: "Ruido", count: 8, retired: false },
        ],
      },
    ],
  };
}

beforeAll(async () => {
  await import("../../pages/FormRecordsPage");
});

beforeEach(() => {
  clearAllFormRecordStates();
  localStorage.clear();
  sessionStorage.clear();
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.post("/api/organization/forms/documents/facets", () => HttpResponse.json({ total: 0, states: [], companies: [], forms: [] })),
    http.get(`/api/organization/forms/${formId}`, () => HttpResponse.json(publishedForm)),
    http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(columnsResponse)),
  );
});

describe("RecordFiltersMenu y chips de respuestas (E15 · F4)", () => {
  it("conserva dos valores de una pregunta en una condición, los cruza con empresa y permite quitar uno", async () => {
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(makeFacets())),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        searches.push(await request.json() as SearchFormRecordsRequest);
        return HttpResponse.json(sampleRows);
      }),
    );
    const { user, router } = mountForms(formsMember(["formrecords.read"]), `/org/formularios/${formId}/respuestas?sort=number`);
    await screen.findByRole("link", { name: "VIS-000130" });
    await user.click(screen.getByRole("button", { name: /^Empresa/ }));
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    if (screen.queryByRole("listbox")) await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    await user.click(within(dialog).getByRole("tab", { name: "Fallas" }));
    await user.click(within(dialog).getByRole("button", { name: /Fallas/ }));
    await user.click(await screen.findByRole("option", { name: "Ruido" }));
    await user.click(screen.getByRole("option", { name: "Frío" }));
    await waitFor(() => expect(searches.at(-1)?.filters).toEqual({
      companies: [companyDelta],
      conditions: [{ fieldId: fieldFaults, operator: "anyOf", values: ["opt-frio", "opt-ruido"] }],
    }));
    expect(router.state.location.search).toBe("?sort=number");
    await user.keyboard("{Escape}{Escape}");
    await user.click(await screen.findByRole("button", { name: "Quitar Fallas: Ruido" }));
    await waitFor(() => expect(searches.at(-1)?.filters).toEqual({
      companies: [companyDelta], conditions: [{ fieldId: fieldFaults, operator: "anyOf", values: ["opt-frio"] }],
    }));
    expect(screen.getByText("Fallas: Frío")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Limpiar todo" }));
    await waitFor(() => expect(searches.at(-1)?.filters).toBeUndefined());
  });

  it("con más de cien preguntas entre versiones pide solo facetas acotadas y permite elegir la última", async () => {
    const dimensions: string[][] = [];
    const extra = Array.from({ length: 101 }, (_, index) => {
      const fieldId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      return { ...columnsResponse.columns[0]!, key: `field:${fieldId}`, fieldId, label: `Anterior ${index + 1}`, retired: true };
    });
    const last = extra[100]!;
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json({
        ...columnsResponse, columns: [...columnsResponse.columns, ...extra],
      })),
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(sampleRows)),
      http.post(`/api/organization/forms/${formId}/records/facets`, async ({ request }) => {
        const body = await request.json() as { dimensions: string[] };
        dimensions.push(body.dimensions);
        const facets = makeFacets();
        if (body.dimensions.includes(last.key)) facets.dimensions.push({
          key: last.key, hasMore: false, options: [{ value: "old", label: "Anterior visible", count: 1, retired: true }],
        });
        return HttpResponse.json(facets);
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.read"]), `/org/formularios/${formId}/respuestas`);
    await screen.findByRole("link", { name: "VIS-000130" });
    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    await user.click(within(dialog).getByRole("tab", { name: last.label }));
    await waitFor(() => expect(dimensions.some((keys) => keys.includes(last.key))).toBe(true));
    expect(Math.max(...dimensions.map((keys) => keys.length))).toBeLessThanOrEqual(100);
    await user.click(within(dialog).getByRole("button", { name: /Anterior 101/ }));
    expect(await screen.findByRole("option", { name: /Anterior visible/ })).toBeVisible();
  });

  it("filtra la ubicación por presencia, sin valores ni orden por coordenadas", async () => {
    const fieldId = "00000000-0000-4000-8000-000000000708";
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json({ ...columnsResponse, columns: [
        { key: `field:${fieldId}`, fieldId, label: "Ubicación de la visita", type: "Location", retired: false, sortable: true },
      ] } satisfies FormRecordColumnsResponse)),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        searches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(sampleRows);
      }),
    );
    const { user } = mountForms(formsMember(["forms.read", "formrecords.read"]), `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("columnheader", { name: "Ubicación de la visita" })).not.toHaveAttribute("aria-sort");
    await user.click(screen.getByRole("button", { name: "Filtros" }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    await user.click(within(dialog).getByRole("tab", { name: "Ubicación de la visita" }));
    await user.click(within(dialog).getByRole("button", { name: /^Ubicación de la visita/ }));
    expect(await screen.findByRole("option", { name: "No se preguntó" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "No se mostró" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "No se preguntó" }));
    await waitFor(() => expect(searches.at(-1)?.filters?.conditions).toEqual([{ fieldId, operator: "notAsked", values: [] }]));
    await user.keyboard("{Escape}");
    expect(screen.getByText("Ubicación de la visita: No se preguntó")).toBeVisible();
  });

  it("agrupa las preguntas del bloque, filtra dos de un mismo ítem y nombra su ámbito en cada chip", async () => {
    const blockId = "00000000-0000-4000-8000-000000000720";
    const quantityId = "00000000-0000-4000-8000-000000000721";
    const supplier = { ...columnsResponse.columns[0]!, label: "Producto" };
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json({
        ...columnsResponse,
        columns: [{ key: `field:${blockId}`, fieldId: blockId, label: "Productos", type: "Rows", retired: false, sortable: false,
          questions: [supplier, { key: `field:${quantityId}`, fieldId: quantityId, label: "Cantidad", type: "Calculation", retired: false, sortable: false }] }],
      } satisfies FormRecordColumnsResponse)),
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json({
        total: 24,
        dimensions: [{ key: `field:${fieldSupplier}`, hasMore: false, options: [{ value: "caño", label: "Caño", count: 2, retired: false }] }],
      } satisfies FormRecordFacetsResponse)),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        searches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(sampleRows);
      }),
    );
    const { user, router } = mountForms(formsMember(["forms.read", "formrecords.read"]), `/org/formularios/${formId}/respuestas`);
    await screen.findByRole("link", { name: "VIS-000130" });
    await user.click(screen.getByRole("button", { name: "Filtros" }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    expect(within(dialog).getByText("Productos")).toBeVisible();
    expect(within(dialog).queryByRole("tab", { name: "Productos" })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("tab", { name: "Producto" }));
    await user.click(within(dialog).getByRole("button", { name: "Producto Todas" }));
    await user.click(await screen.findByRole("option", { name: "Caño" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("tab", { name: "Cantidad" }));
    await user.type(within(dialog).getByLabelText("Desde"), "10");
    await waitFor(() => expect(searches.at(-1)?.filters?.conditions).toEqual([
      { fieldId: fieldSupplier, operator: "in", values: ["caño"] },
      { fieldId: quantityId, operator: "gte", values: ["10"] },
    ]));
    await user.keyboard("{Escape}");
    expect(screen.getByText("Producto: Caño (en algún ítem de Productos)")).toBeVisible();
    expect(screen.getByText("Cantidad: desde 10 (en algún ítem de Productos)")).toBeVisible();
    expect(router.state.location.search).toBe("");
  });

  it("despliega «Filtros» en dos columnas (sin subcolumnas selladas), aplica cada cambio enseguida volviendo a página 1 y conserva orden/columnas al limpiar todo", async () => {
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(makeFacets())),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        searches.push(body);
        return HttpResponse.json({ ...sampleRows, page: body.page ?? 1, hasPrevious: (body.page ?? 1) > 1 });
      }),
    );

    const { container, router, user } = mountForms(
      formsMember(["forms.read", "formrecords.read"]),
      `/org/formularios/${formId}/respuestas?sort=number&columns=channel`,
    );

    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();

    // Avanza a la página 2 para comprobar que cualquier filtro vuelve enseguida a la página 1.
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(searches.at(-1)?.page).toBe(2));

    // Abre «Filtros» y verifica el orden exacto de las dimensiones (sin «Proveedor · CUIT»).
    const filtersTrigger = screen.getByRole("button", { name: /^Filtros/ });
    await user.click(filtersTrigger);

    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    const tabs = within(dialog).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      "Recibida",
      "Proveedor",
      "Fecha de la visita",
      "¿Se concretó la venta?",
      "Monto estimado",
      "Motivo",
      "Fallas",
      "Observaciones",
      "Cargó",
      "Estado",
      "Versión del formulario",
    ]);

    // 1) Recibida -> Últimos 7 días: aplica enseguida y vuelve a página 1.
    const receivedPicker = within(dialog).getByRole("button", { name: /Recibida/ });
    await user.click(receivedPicker);
    const receivedList = await screen.findByRole("listbox", { name: "Recibida" });
    await user.click(within(receivedList).getByRole("option", { name: "Últimos 7 días" }));

    await waitFor(() => {
      expect(searches.at(-1)?.page).toBe(1);
      expect(searches.at(-1)?.filters?.received).toEqual({ preset: "Last7Days" });
    });

    // 2) Monto estimado -> Desde 900.000: aplica enseguida y valida rango invertido sin mandar condición inválida.
    await user.click(within(dialog).getByRole("tab", { name: "Monto estimado" }));
    const fromInput = within(dialog).getByLabelText("Desde");
    const toInput = within(dialog).getByLabelText("Hasta");
    await user.type(fromInput, "900000");

    await waitFor(() => {
      expect(searches.at(-1)?.filters?.conditions).toContainEqual({
        fieldId: fieldAmount,
        operator: "gte",
        values: ["900000"],
      });
    });

    await user.type(toInput, "100000");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("El mínimo no puede ser mayor que el máximo.");
    await user.clear(toInput);

    // 3) Fallas (elegir varias) usa el operador anyOf.
    await user.click(within(dialog).getByRole("tab", { name: "Fallas" }));
    await user.click(within(dialog).getByRole("button", { name: /Fallas/ }));
    const faultsList = await screen.findByRole("listbox", { name: "Fallas" });
    await user.click(within(faultsList).getByRole("option", { name: "Ruido" }));

    await waitFor(() => {
      expect(searches.at(-1)?.filters?.conditions).toContainEqual({
        fieldId: fieldFaults,
        operator: "anyOf",
        values: ["opt-ruido"],
      });
    });

    // 4) Cargó y Versión del formulario.
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("tab", { name: "Cargó" }));
    await user.click(within(dialog).getByRole("button", { name: /Cargó/ }));
    const respondentList = await screen.findByRole("listbox", { name: "Cargó" });
    await user.click(within(respondentList).getByRole("option", { name: "Ana Gómez" }));

    await waitFor(() => {
      expect(searches.at(-1)?.filters?.respondents).toEqual([{ kind: "Member", id: memberAna }]);
    });

    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("tab", { name: "Versión del formulario" }));
    await user.click(within(dialog).getByRole("button", { name: /Versión del formulario/ }));
    const versionList = await screen.findByRole("listbox", { name: "Versión del formulario" });
    await user.click(within(versionList).getByRole("option", { name: "Versión 3" }));

    await waitFor(() => {
      expect(router.state.location.search).toContain("versions=3");
      expect(router.state.location.search).not.toContain(memberAna);
      expect(router.state.location.search).not.toContain("900000");
    });

    // Cierra «Filtros» y verifica los chips y el contador del botón.
    await user.keyboard("{Escape}{Escape}");
    expect(screen.getByText("Recibida: últimos 7 días")).toBeVisible();
    expect(screen.getByText("Monto estimado: desde 900.000")).toBeVisible();
    expect(screen.getByText("Fallas: Ruido")).toBeVisible();
    expect(screen.getByText("Cargó: Ana Gómez")).toBeVisible();
    expect(screen.getByText("Versión: 3")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    // «Limpiar todo» limpia filtros privados y versions, pero conserva sort y columns.
    await user.click(screen.getByRole("button", { name: "Limpiar todo" }));
    await waitFor(() => {
      expect(searches.at(-1)?.filters).toBeUndefined();
      expect(router.state.location.search).toBe("?sort=number&columns=channel");
    });
  });

  it("muestra opciones sin cantidades, buscador interno con «Mostrar 20 más» en facetas del servidor, y chip con knownItems fuera de la página", async () => {
    const facetOptionCalls: FormRecordFacetOptionsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(makeFacets())),
      http.post(`/api/organization/forms/${formId}/records/search`, () => HttpResponse.json(sampleRows)),
      http.post(`/api/organization/forms/${formId}/records/facet-options`, async ({ request }) => {
        const body = (await request.json()) as FormRecordFacetOptionsRequest;
        facetOptionCalls.push(body);
        const query = (body.search ?? "").trim().toLowerCase();
        if (query === "aceros") {
          return HttpResponse.json({
            items: [{ value: "sup-aceros", label: "Aceros Rosario", count: 3, retired: false }],
            page: 1,
            pageSize: 20,
            totalCount: 1,
            totalPages: 1,
            hasPrevious: false,
            hasNext: false,
          });
        }
        const page = body.page ?? 1;
        const start = (page - 1) * 20;
        const items = Array.from({ length: page === 1 ? 20 : 5 }, (_, idx) => ({
          value: `sup-${start + idx + 1}`,
          label: `Proveedor ${String(start + idx + 1).padStart(2, "0")}`,
          count: 5,
          retired: false,
        }));
        return HttpResponse.json({
          items,
          page,
          pageSize: 20,
          totalCount: 25,
          totalPages: 2,
          hasPrevious: page > 1,
          hasNext: page === 1,
        });
      }),
    );

    const { user } = mountForms(
      formsMember(["forms.read", "formrecords.read"]),
      `/org/formularios/${formId}/respuestas`,
    );

    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });

    // 1) La selección múltiple también se busca con pocas opciones, sin cantidades por opción.
    await user.click(within(dialog).getByRole("tab", { name: "Motivo" }));
    await user.click(within(dialog).getByRole("button", { name: /Motivo/ }));
    const reasonList = await screen.findByRole("listbox", { name: "Motivo" });
    expect(reasonList).not.toHaveTextContent(/\d/);
    expect(screen.getByRole("combobox", { name: /Buscar en Motivo/ })).toBeVisible();
    await user.keyboard("{Escape}");

    // 2) Pregunta del servidor con hasMore («Proveedor»): buscador interno, «25 opciones» y «Mostrar 20 más».
    await user.click(within(dialog).getByRole("tab", { name: "Proveedor" }));
    await user.click(within(dialog).getByRole("button", { name: /Proveedor/ }));
    const supplierSearch = await screen.findByRole("combobox", { name: "Buscar en Proveedor" });
    expect(await screen.findByText("25 opciones")).toBeVisible();

    // Ninguna opción individual muestra su cantidad (`count: 5` no aparece al lado del nombre).
    const firstOpt = screen.getByRole("option", { name: "Proveedor 01" });
    expect(firstOpt).not.toHaveTextContent("5");

    const loadMoreBtn = screen.getByRole("button", { name: "Mostrar 20 más" });
    await user.click(loadMoreBtn);
    expect(await screen.findByRole("option", { name: "Proveedor 25" })).toBeVisible();
    expect(facetOptionCalls.some((c) => c.page === 2)).toBe(true);

    // 3) Busca «Aceros» y elige «Aceros Rosario» (que no está en las filas ni en la primera página sin buscar).
    await user.type(supplierSearch, "aceros");
    const acerosOption = await screen.findByRole("option", { name: "Aceros Rosario" });
    await user.click(acerosOption);

    // Cierra «Filtros»: el chip nombra «Proveedor: Aceros Rosario» gracias a knownItems.
    await user.keyboard("{Escape}{Escape}");
    expect(await screen.findByText("Proveedor: Aceros Rosario")).toBeVisible();
    expect(screen.getByRole("button", { name: "Quitar Proveedor: Aceros Rosario" })).toBeVisible();
  });

  it("nombra en «Cargó» a quien llega sin nombre (B6): «Persona sin información» si es una persona y «Cliente» si es un contacto, también en el chip", async () => {
    const unnamedMember = "00000000-0000-4000-8000-000000000862";
    const unnamedContact = "00000000-0000-4000-8000-000000000863";
    const facets = makeFacets();
    const respondentFacet = facets.dimensions.find((dim) => dim.key === "respondent")!;
    respondentFacet.options = [
      { value: `Member:${unnamedMember}`, label: "", count: 3, retired: false },
      { value: `Contact:${unnamedContact}`, label: "", count: 2, retired: false },
    ];
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(facets)),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        searches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(sampleRows);
      }),
    );

    const { user } = mountForms(
      formsMember(["forms.read", "formrecords.read"]),
      `/org/formularios/${formId}/respuestas`,
    );

    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });
    await user.click(within(dialog).getByRole("tab", { name: "Cargó" }));
    await user.click(within(dialog).getByRole("button", { name: /Cargó/ }));
    const respondentList = await screen.findByRole("listbox", { name: "Cargó" });
    expect(within(respondentList).getByRole("option", { name: "Cliente" })).toBeVisible();
    await user.click(within(respondentList).getByRole("option", { name: "Persona sin información" }));

    await waitFor(() => {
      expect(searches.at(-1)?.filters?.respondents).toEqual([{ kind: "Member", id: unnamedMember }]);
    });
    await user.keyboard("{Escape}");
    expect(within(dialog).getByRole("button", { name: /Cargó/ })).toHaveTextContent("Persona sin información");

    await user.keyboard("{Escape}");
    expect(await screen.findByText("Cargó: Persona sin información")).toBeVisible();
  });

  it("nombra «Empresa no disponible» a una empresa borrada, que llega sin nombre, en la lista de «Empresa» y en su botón", async () => {
    const deletedCompany = "00000000-0000-4000-8000-000000000864";
    const facets = makeFacets();
    facets.dimensions.find((dim) => dim.key === "company")!.options.push({ value: deletedCompany, label: "", count: 2, retired: false });
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(facets)),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        searches.push((await request.json()) as SearchFormRecordsRequest);
        return HttpResponse.json(sampleRows);
      }),
    );

    const { user } = mountForms(formsMember(["forms.read", "formrecords.read"]), `/org/formularios/${formId}/respuestas`);
    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Empresa/ }));
    const companyList = await screen.findByRole("listbox", { name: "Empresa" });
    await user.click(within(companyList).getByRole("option", { name: "Empresa no disponible" }));

    await waitFor(() => expect(searches.at(-1)?.filters?.companies).toEqual([deletedCompany]));
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: /^Empresa · Empresa no disponible/ })).toBeVisible();
  });

  it("no frena aplicar ni limpiar filtros válidos cuando fallan las facetas del servidor, y funciona a pantalla completa en teléfono", async () => {
    const searches: SearchFormRecordsRequest[] = [];
    server.use(
      http.post(`/api/organization/forms/${formId}/records/facets`, () =>
        HttpResponse.json({ status: 500, title: "Error" }, { status: 500 }),
      ),
      http.post(`/api/organization/forms/${formId}/records/facet-options`, () =>
        HttpResponse.json({ status: 500, title: "Error" }, { status: 500 }),
      ),
      http.post(`/api/organization/forms/${formId}/records/search`, async ({ request }) => {
        const body = (await request.json()) as SearchFormRecordsRequest;
        searches.push(body);
        return HttpResponse.json(sampleRows);
      }),
    );

    // Escritorio con facetas caídas: Sí/No y Recibida siguen aplicando filtros normalmente, y Proveedor ofrece Reintentar.
    const desktop = mountForms(
      formsMember(["forms.read", "formrecords.read"]),
      `/org/formularios/${formId}/respuestas`,
    );

    expect(await screen.findByRole("link", { name: "VIS-000130" })).toBeVisible();
    await desktop.user.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dialog = await screen.findByRole("dialog", { name: "Filtros" });

    await desktop.user.click(within(dialog).getByRole("tab", { name: "¿Se concretó la venta?" }));
    await desktop.user.click(within(dialog).getByRole("button", { name: /¿Se concretó la venta\?/ }));
    const saleList = await screen.findByRole("listbox", { name: "¿Se concretó la venta?" });
    await desktop.user.click(within(saleList).getByRole("option", { name: "Sí" }));

    await waitFor(() => {
      expect(searches.at(-1)?.filters?.conditions).toEqual([
        { fieldId: fieldSale, operator: "in", values: ["true"] },
      ]);
    });

    await desktop.user.click(within(dialog).getByRole("tab", { name: "Proveedor" }));
    await desktop.user.click(within(dialog).getByRole("button", { name: /Proveedor/ }));
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
    await desktop.user.keyboard("{Escape}");
    desktop.unmount();

    // Teléfono (M-FRM-Respuestas): «Filtros» ocupa toda la pantalla con sus controles y axe limpio.
    const restoreViewport = asPhone();
    try {
      server.use(
        http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json(makeFacets())),
      );
      const mobile = mountForms(
        formsMember(["forms.read", "formrecords.read"]),
        `/org/formularios/${formId}/respuestas`,
      );

      expect(await screen.findByText("VIS-000130")).toBeVisible();
      await mobile.user.click(screen.getByRole("button", { name: "Filtros de respuestas" }));

      const mobileScreen = await screen.findByRole("dialog", { name: "Filtros" });
      expect(mobileScreen).toHaveAttribute("data-slot", "filters-screen");
      expect(within(mobileScreen).getByText("Empresa")).toBeVisible();
      expect(within(mobileScreen).getByText("Recibida")).toBeVisible();
      expect(within(mobileScreen).getByText("Monto estimado")).toBeVisible();
      expect(within(mobileScreen).getByText("Cargó")).toBeVisible();
      expect(within(mobileScreen).getByText("Versión del formulario")).toBeVisible();
      // Apiladas, «Desde» y «Hasta» se repiten: cada par va en un grupo con el nombre de su pregunta.
      for (const question of ["Monto estimado", "Fecha de la visita"]) {
        const range = within(mobileScreen).getByRole("group", { name: question });
        expect(within(range).getByLabelText("Desde")).toBeInTheDocument();
        expect(within(range).getByLabelText("Hasta")).toBeInTheDocument();
      }
      expect(await axe(mobileScreen)).toHaveNoViolations();
      mobile.unmount();
    } finally {
      restoreViewport();
    }
  });
});
