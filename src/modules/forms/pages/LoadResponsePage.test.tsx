import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { emulatedScreen } from "@/test/utils/printMedia";
import type { FormEntry, FormEntrySubmitted, FormRecordDetailResponse, FormRecordNavigationRequest, SearchFormRecordsRequest } from "../api/types";
import { clearAllFormRecordStates } from "../hooks/useFormRecordViewState";
import { formsMember, mountForms } from "../test/support";

const id = "10000000-0000-4000-8000-000000000005";
const notes = "10000000-0000-4000-8000-000000000006";
const versionId = "10000000-0000-4000-8000-000000000007";
const newVersionId = "10000000-0000-4000-8000-000000000008";
const amount = "10000000-0000-4000-8000-000000000011";
const supplier = "10000000-0000-4000-8000-000000000012";
const path = `/org/formularios/${id}`;
const api = `/api/organization/forms/${id}`;
const entry: FormEntry = {
  versionId, name: "Pedido de materiales", versionNumber: 4, submitLabel: "Enviar", maxFileBytes: 5000000, titles: [],
  questions: [{ fieldId: notes, label: "Observaciones", type: "ShortText", required: true }],
};

function setupRecords() {
  const own = `${api}/own-records`;
  server.use(
    http.get(`${own}/columns`, () => HttpResponse.json({ formName: entry.name, prefix: "PED", activeVersionNumber: 4,
      canLoad: true, columns: [], versions: [4], searchLabels: [] })),
    http.post(`${own}/facets`, () => HttpResponse.json({ total: 0, dimensions: [] })),
    http.post(`${own}/search`, () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0,
      hasNext: false, hasPrevious: false })),
  );
}

describe("carga de una respuesta · F8", () => {
  afterEach(() => { clearAllFormRecordStates(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("mantiene lo escrito al pasar del panel a la página y pregunta antes de salir", async () => {
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)));
    const { container, user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(router.state.location.state).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByRole("heading", { name: "¿Salir sin enviar?" })).toBeVisible();
  });

  it("mantiene la carga abierta al pasar del panel al ancho del teléfono", async () => {
    const viewport = emulatedScreen(1440);
    setupRecords();
    const keys: (string | null)[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({
          recordId: "record-3", displayNumber: "PED-000003", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    expect(await within(panel).findByText(/Revisá la conexión/)).toBeVisible();
    viewport.resize(390);
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(screen.queryByRole("heading", { name: "¿Salir sin enviar?" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBeNull();
    expect(keys[1]).toBe(keys[0]);
  });

  it("abre la respuesta fuera del filtro en la vista rápida y mantiene el filtro de la planilla", async () => {
    setupRecords();
    const recordId = "10000000-0000-4000-8000-000000000013";
    const displayNumber = "PED-000013";
    const submittedAtUtc = "2026-12-11T12:20:00Z";
    const own = `${api}/own-records`;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => HttpResponse.json({ recordId, displayNumber, submittedAtUtc, calculations: [] }, { status: 201 })),
      http.post(`${own}/${recordId}/navigation`, () => HttpResponse.json({ code: "Forms.Record.NotFound" }, { status: 404 })),
      http.get(`${own}/${recordId}`, () => HttpResponse.json({ id: recordId, displayNumber, submittedAtUtc, versionNumber: 4,
        channel: "web", respondent: { kind: "Member" }, companies: [], formName: entry.name, questions: [], titles: [], values: {},
      } satisfies FormRecordDetailResponse)),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas?versions=3`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    const detail = await screen.findByRole("dialog", { name: new RegExp(displayNumber) });
    expect(within(detail).queryByText(/\d+ de \d+/)).not.toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get("versions")).toBe("3");
    expect(screen.queryByRole("link", { name: displayNumber })).not.toBeInTheDocument();
  });

  it("vuelve a la posición de la respuesta nueva en la planilla con el orden y los filtros vigentes", async () => {
    setupRecords();
    const own = `${api}/own-records`;
    const created = { recordId: "record-11", displayNumber: "PED-000011", submittedAtUtc: "2026-12-11T12:20:00Z",
      calculations: [] } satisfies FormEntrySubmitted;
    const requests: FormRecordNavigationRequest[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => HttpResponse.json(created, { status: 201 })),
      http.post(`${own}/${created.recordId}/navigation`, async ({ request }) => {
        requests.push(await request.json() as FormRecordNavigationRequest);
        return HttpResponse.json({ position: 11, total: 11 });
      }),
      http.post(`${own}/search`, async ({ request }) => {
        const { page, pageSize } = await request.json() as SearchFormRecordsRequest;
        const items = page === 2 ? [{ id: created.recordId, displayNumber: created.displayNumber, versionNumber: 4,
          submittedAtUtc: created.submittedAtUtc, channel: "web", respondent: { kind: "Member" }, companies: [], values: {} }] : [];
        return HttpResponse.json({ items, page, pageSize, totalCount: 11, totalPages: 2, hasNext: page === 1, hasPrevious: page === 2 });
      }),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas?sort=submittedAtUtc&versions=4`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    const returned = await screen.findByRole("link", { name: created.displayNumber });
    expect(requests).toEqual([{ sort: "submittedAtUtc", filters: { versions: [4] } }]);
    expect(router.state.location.search).toBe("?sort=submittedAtUtc&versions=4");
    await waitFor(() => expect(returned).toHaveFocus());
  });

  it("marca un campo obligatorio y conserva la respuesta al adoptar otra versión", async () => {
    let active = entry;
    const versions: FormDataEntryValue[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(active)),
      http.post(`${api}/records`, async ({ request }) => {
        const data = await request.formData();
        versions.push(data.get("versionId")!);
        if (versions.length === 1) {
          active = { ...entry, versionId: newVersionId, versionNumber: 5 };
          return HttpResponse.json({ code: "Forms.Entry.VersionChanged" }, { status: 409 });
        }
        expect(JSON.parse(String(data.get("answers")))).toEqual([{ fieldId: notes, value: "Retiro" }]);
        return HttpResponse.json({ recordId: "record-1", displayNumber: "PED-000001", submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [] } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const input = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveFocus();
    await user.type(input, "Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await user.click(await screen.findByRole("button", { name: "Pasar a la versión nueva" }));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver en la planilla" })).toHaveAttribute("href", `${path}/respuestas?respuesta=record-1`);
    expect(versions).toEqual([versionId, newVersionId]);
  });

  it("conserva inválida una respuesta numérica ambigua al adoptar la versión nueva", async () => {
    const original: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: amount, label: "Importe", type: "Number", required: false, decimals: 2 },
    ] };
    let active = original;
    let sends = 0;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(active)),
      http.post(`${api}/records`, () => {
        sends++;
        active = { ...original, versionId: newVersionId, versionNumber: 5 };
        return HttpResponse.json({ code: "Forms.Entry.VersionChanged" }, { status: 409 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    await user.type(await screen.findByRole("textbox", { name: /Observaciones/ }), "Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    const adopt = await screen.findByRole("button", { name: "Pasar a la versión nueva" });
    await user.type(screen.getByRole("textbox", { name: /Importe/ }), "1.500");
    await user.click(adopt);
    await screen.findByText(/versión 5/i);
    const input = await screen.findByRole("textbox", { name: /Importe/ });
    expect(input).toHaveValue("1.500");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(sends).toBe(1);
  });
  it("repite el envío incierto con la misma clave al pasar a pantalla completa", async () => {
    setupRecords();
    const keys: (string | null)[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({
          recordId: "record-3", displayNumber: "PED-000003", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    expect(await within(panel).findByText(/Revisá la conexión/)).toBeVisible();
    await user.click(within(panel).getByRole("button", { name: "Pantalla completa" }));
    await user.click(await screen.findByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBeNull();
    expect(keys[1]).toBe(keys[0]);
  });

  it("Mantener crea una nueva respuesta y Enviada lee el cálculo sellado de cada ítem", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    const block = "10000000-0000-4000-8000-000000000009";
    const calc = "10000000-0000-4000-8000-000000000010";
    const keys: (string | null)[] = [];
    const completeEntry: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: block, label: "Productos", type: "Rows", required: true, rows: { minRows: 2, maxRows: 3 } },
      { fieldId: calc, label: "Importe", type: "Calculation", required: false, rowsOf: block },
    ] };
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(completeEntry)),
      http.post(`${api}/records`, async ({ request }) => {
        const raw = await request.formData();
        expect(JSON.parse(String(raw.get("answers")))).toMatchObject([{ fieldId: notes, value: "Retira" }, { fieldId: block, rows: [[], []] }]);
        keys.push(request.headers.get("idempotency-key"));
        return HttpResponse.json({ recordId: `record-${keys.length}`, displayNumber: `PED-00000${keys.length}`, submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [{ fieldId: calc, rowIndex: 1, value: { kind: "number", number: "46" } },
            { fieldId: calc, rowIndex: 0, value: { kind: "number", number: "25" } }],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const input = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(input, "Retira");
    const keep = screen.getByRole("checkbox", { name: /Mantener las respuestas/ });
    await user.click(keep);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue("Retira");
    expect(screen.getByRole("button", { name: "Agregar ítem" })).toBeVisible();
    await user.click(keep);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    const product = screen.getByRole("table", { name: "Productos" });
    const [, first, second] = within(product).getAllByRole("row");
    expect(await within(first).findByText("25")).toBeVisible();
    expect(within(second).getByText("46")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Agregar ítem" })).not.toBeInTheDocument();
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("muestra en su campo la opción retirada y, si se da de baja el formulario, impide enviar", async () => {
    let sends = 0;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => {
        sends++;
        return sends === 1 ? HttpResponse.json({ code: "Forms.Record.OptionWithdrawn", errors: {
          [`questions.${notes}`]: ["Esta opción ya no está disponible. Elegí otra."],
        } }, { status: 409 }) : HttpResponse.json({ code: "Forms.Entry.Deactivated", detail: "El formulario se dio de baja." },
          { status: 409 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const field = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(field, "Anterior");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Esta opción ya no está disponible. Elegí otra.")).toBeVisible();
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "Vigente");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("El formulario se dio de baja.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
    expect(field).toHaveValue("Vigente");
  });

  it("puede quitar la opción única retirada de una pregunta opcional y conservar el resto de la carga", async () => {
    const old = { id: "proveedor-a", text: "Proveedor original" };
    const withCatalog: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: supplier, label: "Proveedor", type: "Choice", required: false, catalogId: "catalogo-a", options: { total: 1, single: old } },
    ] };
    const answers: unknown[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(withCatalog)),
      http.get(`${api}/entry/questions/${supplier}/options`, () => HttpResponse.json({ items: [], totalCount: 0, hasNext: false })),
      http.post(`${api}/records`, async ({ request }) => {
        answers.push(JSON.parse(String((await request.formData()).get("answers"))));
        if (answers.length === 1) return HttpResponse.json({ code: "Forms.Record.OptionWithdrawn", errors: {
          [`questions.${supplier}`]: ["Esta opción ya no está disponible. Elegí otra."],
        } }, { status: 409 });
        return HttpResponse.json({ recordId: "record-1", displayNumber: "PED-000001", submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [] } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const observations = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(observations, "Conservar");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Esta opción ya no está disponible. Elegí otra.");
    await user.click(screen.getByRole("button", { name: /Proveedor original/ }));
    await user.click(await screen.findByRole("option", { name: "Sin respuesta" }));
    expect(observations).toHaveValue("Conservar");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(answers).toEqual([[{ fieldId: notes, value: "Conservar" }, { fieldId: supplier, value: old.id }],
      [{ fieldId: notes, value: "Conservar" }]]);
  });

});
