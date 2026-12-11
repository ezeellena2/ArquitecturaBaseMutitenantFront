import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import type { FormEntry, FormEntrySubmitted } from "../api/types";
import { formsMember, mountForms } from "../test/support";

const id = "10000000-0000-4000-8000-000000000005";
const notes = "10000000-0000-4000-8000-000000000006";
const versionId = "10000000-0000-4000-8000-000000000007";
const newVersionId = "10000000-0000-4000-8000-000000000008";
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
  afterEach(() => vi.restoreAllMocks());
  it("mantiene lo escrito al pasar del panel a la página y pregunta antes de salir", async () => {
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)));
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(router.state.location.state).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByRole("heading", { name: "¿Salir sin enviar?" })).toBeVisible();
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

});
