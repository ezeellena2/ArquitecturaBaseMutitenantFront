import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import * as serverClock from "@/shared/time/serverClock";
import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { currentUsers } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import type { FormDocumentDetail } from "../types";

const id = "00000000-0000-4000-8000-000000000014";
const formId = "00000000-0000-4000-8000-000000000015";
const fieldId = "00000000-0000-4000-8000-000000000017";
const base = "/api/organization/forms/documents";
const row = { id, fileName: "original.docx", mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  state: "Proposed", canReview: true, version: 5, receivedAtUtc: "2026-12-10T13:30:00Z", sender: { kind: "Contact", name: "Persona privada" } } as const;
const detail: FormDocumentDetail = {
  document: row, definitionId: formId, isReading: false, requiresEntry: false, fields: [], candidateForms: [],
  entry: { versionId: "00000000-0000-4000-8000-000000000016", versionNumber: 2, name: "Formulario", submitLabel: "Enviar",
    maxFileBytes: 1000000, questions: [], titles: [] },
};
const user = (): MeResponse => {
  const base = currentUsers["business-admin"];
  return { ...base, features: [...base.features, "forms"],
    effectivePermissions: { ...base.effectivePermissions, organization: [...base.effectivePermissions.organization, "formrecords.read"] } };
};

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("Documentos recibidos", () => {
  it("retira el selector y los datos de la lista si se revoca la lectura al elegir empresa", async () => {
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [row], page: 1, pageSize: 10, totalCount: 1 })),
      http.post(base + "/facets", async ({ request }) => {
        const body = await request.json() as { companies?: string[] };
        return body.companies?.length
          ? HttpResponse.json({ status: 403, code: "Authorization.Forbidden", detail: "No tenés permiso." }, { status: 403 })
          : HttpResponse.json({ total: 1, states: [], forms: [], companies: [{ id: fieldId, label: "Norte privado", count: 1 }] });
      }),
    );
    const operator = userEvent.setup();
    renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
    await screen.findByRole("button", { name: row.fileName });
    await operator.click(screen.getByRole("button", { name: "Todas las empresas" }));
    await operator.click(await screen.findByRole("option", { name: "Norte privado" }));
    await screen.findByText("No tenés permiso.");
    expect(screen.queryByText(row.fileName)).toBeNull();
    expect(screen.queryByText(/Norte privado/)).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("mantiene Sur disponible al marcar Norte y no publica una respuesta tardía del filtro anterior", async () => {
    type Query = { form?: string; companies?: string[] };
    const north = fieldId;
    const south = "00000000-0000-4000-8000-000000000018";
    const searches: Query[] = [], facets: Query[] = [];
    let release!: () => void;
    let finish!: () => void;
    const previous = new Promise<void>((resolve) => { release = resolve; });
    const finished = new Promise<void>((resolve) => { finish = resolve; });
    server.use(
      http.post(base + "/search", async ({ request }) => {
        const body = await request.json() as Query;
        searches.push(body);
        const late = body.companies?.length === 1;
        if (late) await previous;
        const fileName = late ? "anterior.pdf" : body.companies?.length === 2 ? "vigente.pdf" : row.fileName;
        if (late) finish();
        return HttpResponse.json({ items: [{ ...row, fileName }], page: 1, pageSize: 10, totalCount: 1 });
      }),
      http.post(base + "/facets", async ({ request }) => {
        const body = await request.json() as Query;
        facets.push(body);
        const companies = body.form === formId ? [{ id: north, label: "Norte", count: 1 }, { id: south, label: "Sur", count: 1 }] : [];
        return HttpResponse.json({ total: body.companies?.length ?? 2, states: [], forms: [{ id: formId, label: "Viáticos", count: 2 }], companies });
      }),
    );
    const operator = userEvent.setup();
    renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
    try {
      await screen.findByRole("button", { name: row.fileName });
      await operator.click(screen.getByRole("button", { name: "Todos los formularios" }));
      await operator.click(await screen.findByRole("option", { name: "Viáticos" }));
      await operator.click(screen.getByRole("button", { name: "Todas las empresas" }));
      await operator.click(await screen.findByRole("option", { name: "Norte" }));
      await waitFor(() => expect(searches.at(-1)?.companies).toEqual([north]));
      await waitFor(() => expect(facets.at(-1)).toEqual({ form: formId, companies: [north] }));
      await operator.click(await screen.findByRole("option", { name: "Sur" }));
      await operator.keyboard("{Escape}");
      await screen.findByRole("button", { name: "vigente.pdf" });
      const combined = { form: formId, companies: [north, south] };
      expect(searches.at(-1)).toMatchObject(combined);
      expect(facets.at(-1)).toEqual(combined);
      await act(async () => { release(); await finished; });
      expect(screen.queryByText("anterior.pdf")).toBeNull();
      expect(screen.getByRole("button", { name: "Quitar Empresa: Norte" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Quitar Empresa: Sur" })).toBeVisible();
    } finally {
      release();
    }
  });

  it("reintenta las facetas con la selección original sin volver a buscar sin restricciones", async () => {
    const facets: unknown[] = [];
    const searches: unknown[] = [];
    let failed = false;
    server.use(
      http.post(base + "/search", async ({ request }) => {
        searches.push(await request.json());
        return HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10 });
      }),
      http.post(base + "/facets", async ({ request }) => {
        const body = await request.json() as { form?: string };
        facets.push(body);
        if (body.form && !failed) {
          failed = true;
          return HttpResponse.json({ status: 500, title: "Error" }, { status: 500 });
        }
        return HttpResponse.json({ total: 1, states: [], forms: [{ id: formId, label: "Viáticos", count: 1 }], companies: [] });
      }),
    );
    const operator = userEvent.setup();
    const { router } = renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
    await screen.findByRole("button", { name: row.fileName });
    await operator.click(await screen.findByRole("button", { name: "Todos los formularios" }));
    await operator.click(await screen.findByRole("option", { name: "Viáticos" }));
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.getByText("No pudimos cargar las opciones.")).toBeVisible();
    expect(screen.getByRole("button", { name: /Viáticos/ })).toBeVisible();
    await operator.click(retry);
    await waitFor(() => expect(screen.queryByText("No pudimos cargar las opciones.")).toBeNull());
    expect(facets.slice(-2)).toEqual([{ form: formId }, { form: formId }]);
    expect(searches.slice(1)).toEqual([expect.objectContaining({ form: formId, page: 1 })]);
    expect(router.state.location.search).toBe("");
  });

  it("cruza dos lecturas con una empresa y quita solo una al volver del detalle", async () => {
    const searches: unknown[] = [];
    server.use(
      http.post(base + "/search", async ({ request }) => {
        searches.push(await request.json());
        return HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10 });
      }),
      http.post(base + "/facets", () => HttpResponse.json({
        total: 1, states: [], forms: [], companies: [{ id: fieldId, label: "Norte", count: 1 }],
      })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    const operator = userEvent.setup();
    const { router } = renderRouteWithProviders("/org/formularios/documentos?sort=company", { as: "business-admin", me: user() });
    await screen.findByRole("button", { name: row.fileName });
    await operator.click(screen.getByRole("button", { name: "Todas las lecturas" }));
    await operator.click(await screen.findByRole("option", { name: "Propuesto" }));
    await operator.click(screen.getByRole("option", { name: "Sin clasificar" }));
    await operator.keyboard("{Escape}");
    await operator.click(screen.getByRole("button", { name: "Todas las empresas" }));
    await operator.click(await screen.findByRole("option", { name: "Norte" }));
    await operator.keyboard("{Escape}");
    await waitFor(() => expect(searches.at(-1)).toMatchObject({
      companies: [fieldId], states: ["Proposed", "Unclassified"], page: 1, sort: "company",
    }));
    await operator.click(screen.getByRole("button", { name: row.fileName }));
    const panel = await screen.findByRole("dialog", { name: row.fileName });
    await within(panel).findByRole("button", { name: "Descargar" });
    await operator.keyboard("{Escape}");
    await operator.click(await screen.findByRole("button", { name: /Quitar .*Propuesto/ }));
    await waitFor(() => expect(searches.at(-1)).toMatchObject({ companies: [fieldId], states: ["Unclassified"] }));
    expect(router.state.location.search).toBe("?sort=company");
  });

  function openDocument(read: () => Response, content: () => Response | Promise<Response>) {
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10 })),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, read),
      http.get(base + "/" + id + "/content", content),
    );
    return renderRouteWithProviders("/org/formularios/documentos?documento=" + id, { as: "business-admin", me: user() });
  }

  it.each([true, false])("relee al vencer la propuesta y respeta el permiso de reapertura %s hasta el fin de conservación", async (canReview) => {
    const expiresAtUtc = "2027-01-01T00:00:00Z";
    const deleteAtUtc = "2027-01-01T00:01:00Z";
    const expires = parseUtcInstant(expiresAtUtc).getTime();
    const deletion = parseUtcInstant(deleteAtUtc).getTime();
    const clock = vi.spyOn(serverClock, "now").mockReturnValue(expires - 60_000);
    const read = vi.fn(() => {
      if (serverClock.now() >= deletion) return HttpResponse.json({ code: "Forms.Document.NotFound" }, { status: 404 });
      const document = serverClock.now() >= expires
        ? { ...row, state: "Discarded", expiresAtUtc, deleteAtUtc, discardReason: "Expired", canReview }
        : { ...row, expiresAtUtc };
      return HttpResponse.json({ ...detail, document });
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    try {
      openDocument(read, () => new HttpResponse("original"));
      await screen.findByRole("button", { name: "Descargar" });
      fireEvent.click(screen.getByRole("button", { name: "Pasar al formulario" }));
      const confirmation = await screen.findByRole("dialog", { name: "¿Pasarlo al formulario?" });
      expect(read).toHaveBeenCalledTimes(1);
      clock.mockReturnValue(expires);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(confirmation).not.toBeInTheDocument();
      await screen.findByText("Venció sin revisión.");
      expect(Boolean(screen.queryByRole("button", { name: "Volver a abrir" }))).toBe(canReview);
      expect(screen.queryByRole("button", { name: "Pasar al formulario" })).toBeNull();
      await screen.findByRole("button", { name: "Descargar" });
      expect(read).toHaveBeenCalledTimes(2);
      clock.mockReturnValue(deletion);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      await screen.findByRole("button", { name: "Reintentar" });
      expect(screen.queryByRole("button", { name: "Volver a abrir" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Descargar" })).toBeNull();
      expect(read).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
      clock.mockRestore();
    }
  });

  it.each([403, 404])("retira el original cuando la descarga responde %i y no guarda la vista previa", async (status) => {
    const denied = () => HttpResponse.json({ code: status === 403 ? "Authorization.Forbidden" : "Forms.Document.NotFound" }, { status });
    const content = vi.fn().mockImplementationOnce(() => new HttpResponse("vista previa")).mockImplementation(denied);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      openDocument(() => content.mock.calls.length > 1 ? denied() : HttpResponse.json(detail), content);
      fireEvent.click(await screen.findByRole("button", { name: "Descargar" }));
      expect(click).not.toHaveBeenCalled();
      await screen.findByRole("button", { name: "Reintentar" });
      expect(click).not.toHaveBeenCalled();
      expect(content).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("button", { name: "Descargar" })).toBeNull();
      await waitFor(() => expect(screen.queryByRole("button", { name: "Descartar" })).toBeNull());
    } finally {
      click.mockRestore();
    }
  });

  it("descarga una vez el original autorizado aunque solo pueda leerlo y haya doble clic", async () => {
    const content = vi.fn().mockImplementationOnce(() => new HttpResponse("vista previa"))
      .mockImplementation(() => new HttpResponse("actual", { headers: { "Content-Disposition": "attachment; filename=actual.docx" } }));
    const saved: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    try {
      openDocument(() => HttpResponse.json({ ...detail, document: { ...row, canReview: false } }), content);
      const download = await screen.findByRole("button", { name: "Descargar" });
      expect(screen.queryByRole("button", { name: "Descartar" })).toBeNull();
      fireEvent.click(download);
      fireEvent.click(download);
      await waitFor(() => expect(saved).toEqual(["actual.docx"]));
      expect(content).toHaveBeenCalledTimes(2);
    } finally {
      click.mockRestore();
    }
  });

  it("no entrega una descarga iniciada antes del fin de la conservación que llega vencida", async () => {
    const deleteAtUtc = "2027-02-01T00:00:00Z";
    const deletion = parseUtcInstant(deleteAtUtc).getTime();
    const clock = vi.spyOn(serverClock, "now").mockReturnValue(deletion - 60_000);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const content = vi.fn().mockImplementationOnce(() => new HttpResponse("vista previa")).mockImplementation(() => {
      clock.mockReturnValue(deletion);
      return new HttpResponse("respuesta demorada");
    });
    try {
      openDocument(() => HttpResponse.json({ ...detail, document: { ...row, state: "Unclassified", deleteAtUtc } }), content);
      fireEvent.click(await screen.findByRole("button", { name: "Descargar" }));
      await screen.findByRole("button", { name: "Reintentar" });
      expect(content).toHaveBeenCalledTimes(2);
      expect(click).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
      click.mockRestore();
    }
  });

  it("mantiene la búsqueda privada fuera de la dirección cuando el operador abre una fila", async () => {
    const search: unknown[] = [];
    server.use(
      http.post(base + "/search", async ({ request }) => {
        search.push(await request.json());
        return HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    const operator = userEvent.setup();
    const { router, container } = renderRouteWithProviders("/org/formularios/documentos?search=no-conservar&sender=privado", { as: "business-admin", me: user() });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    await operator.type(await screen.findByRole("searchbox", { name: "Buscar documentos" }), "importe privado");
    await waitFor(() => expect(search).toContainEqual(expect.objectContaining({ search: "importe privado" })));
    await operator.click(await screen.findByRole("button", { name: "original.docx" }));
    await waitFor(() => expect(router.state.location.search).toBe("?documento=" + id));
    const panel = await screen.findByRole("dialog", { name: row.fileName });
    await within(panel).findByRole("button", { name: "Descargar" });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra el estado, las decisiones fijas y el original decodificado en el teléfono", async () => {
    const restore = asPhone();
    const photo = { ...row, fileName: "original.png", mediaType: "image/png" };
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [photo], totalCount: 1, page: 1, pageSize: 10 })),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json({ ...detail, document: photo })),
      http.get(base + "/" + id + "/content", () => new HttpResponse("foto de prueba", { headers: { "Content-Type": "image/png" } })),
    );
    try {
      const { container } = renderRouteWithProviders("/org/formularios/documentos?documento=" + id, { as: "business-admin", me: user() });
      await screen.findByRole("heading", { name: photo.fileName });
      expect(screen.getByRole("banner")).toHaveTextContent("Propuesto");
      const accept = await screen.findByRole("button", { name: "Pasar al formulario" });
      const actions = accept.closest<HTMLElement>('[data-slot="fixed-actions"]');
      expect(actions).not.toBeNull();
      expect(within(actions!).getByRole("button", { name: "Descartar" })).toBeVisible();
      await waitFor(() => expect(container.querySelector('img[alt="original.png"]')).toHaveAttribute("hidden"));
      fireEvent.load(container.querySelector('img[alt="original.png"]')!);
      expect(screen.getByRole("img", { name: photo.fileName })).toBeVisible();
      await userEvent.setup().click(accept);
      expect(await screen.findByRole("dialog", { name: "¿Pasarlo al formulario?" })).toBeVisible();
    } finally {
      restore();
    }
  });

  it("deja en la fila el documento y su lectura, ordena por lo demás y lo muestra en la consulta", async () => {
    const full = { ...row, formName: "Recibos", summary: "Transferencia por revisar",
      company: { id: formId, name: "Delta Norte" } };
    const sorts: unknown[] = [];
    server.use(
      http.post(base + "/search", async ({ request }) => {
        sorts.push((await request.json() as { sort: string }).sort);
        return HttpResponse.json({ items: [full], totalCount: 1, page: 1, pageSize: 10, totalPages: 1, hasPrevious: false, hasNext: false });
      }),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json({ ...detail, document: full })),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    const operator = userEvent.setup();
    renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
    const trigger = await screen.findByRole("button", { name: row.fileName });
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Documento", "Lectura", "Acciones"]);
    expect(screen.getByRole("button", { name: "Todas las lecturas" })).toBeVisible();
    expect(screen.queryByText("Delta Norte")).toBeNull();

    await operator.click(screen.getByRole("button", { name: /^Ordenar por/ }));
    await operator.click(screen.getByRole("button", { name: /^Columna/ }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(
      ["Lectura", "Llegó", "Mandó", "Es cliente", "Formulario", "Empresa", "Respuesta", "Se borra"]);
    await operator.click(screen.getByRole("option", { name: "Empresa" }));
    await waitFor(() => expect(sorts).toContain("company"));
    await operator.keyboard("{Escape}");

    await operator.click(trigger);
    const panel = await screen.findByRole("dialog", { name: row.fileName });
    for (const [label, value] of [["Lectura", "Propuesto"], ["Es cliente", "Sí"], ["Formulario", "Recibos"], ["Empresa", "Delta Norte"],
      ["Lo leído", "Transferencia por revisar"]]) {
      expect(await within(panel).findByRole("group", { name: label })).toHaveTextContent(value);
    }
  });

  it("al volver de la consulta en el teléfono, el foco queda en la fila que la abrió", async () => {
    const restore = asPhone();
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10 })),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    try {
      const operator = userEvent.setup();
      renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
      await operator.click(await screen.findByRole("button", { name: row.fileName }));
      await screen.findByRole("heading", { name: row.fileName });
      await operator.click(screen.getByRole("link", { name: "Documentos recibidos" }));
      await waitFor(() => expect(screen.getByRole("button", { name: row.fileName })).toHaveFocus());
    } finally {
      restore();
    }
  });

  it("si la lista se está releyendo al volver, espera y no deja el foco en una fila que se va", async () => {
    const restore = asPhone();
    const other = { ...row, id: "00000000-0000-4000-8000-000000000999", fileName: "otro.pdf" };
    let release = () => {};
    let items = [row, other];
    server.use(
      http.post(base + "/search", async () => {
        if (items.length === 1) await new Promise<void>((done) => { release = done; });
        return HttpResponse.json({ items, totalCount: items.length, page: 1, pageSize: 10 });
      }),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    try {
      const operator = userEvent.setup();
      const { queryClient } = renderRouteWithProviders("/org/formularios/documentos", { as: "business-admin", me: user() });
      await operator.click(await screen.findByRole("button", { name: row.fileName }));
      await screen.findByRole("heading", { name: row.fileName });
      items = [other];
      act(() => { void queryClient.invalidateQueries(); });
      await operator.click(await screen.findByRole("link", { name: "Documentos recibidos" }));
      expect(await screen.findByRole("button", { name: row.fileName })).not.toHaveFocus();
      release();
      await waitFor(() => expect(screen.getByRole("button", { name: other.fileName })).toHaveFocus());
    } finally {
      restore();
    }
  });

  it("muestra la respuesta repetida y requiere una segunda decisión explícita", async () => {
    const sends: unknown[] = [];
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
      http.post(base + "/" + id + "/record", async ({ request }) => {
        sends.push(await request.json());
        return sends.length === 1
          ? HttpResponse.json({ code: "Forms.Document.Duplicate", record: { id, definitionId: formId, displayNumber: "REC-12",
            submittedAtUtc: "2026-12-10T14:00:00Z" } }, { status: 409 })
          : HttpResponse.json({ recordId: id, displayNumber: "REC-15", version: 6 });
      }),
    );
    const operator = userEvent.setup();
    renderRouteWithProviders("/org/formularios/documentos?documento=" + id, { as: "business-admin", me: user() });
    await operator.click(await screen.findByRole("button", { name: "Pasar al formulario" }));
    const initial = await screen.findByRole("dialog", { name: "¿Pasarlo al formulario?" });
    await operator.click(within(initial).getByRole("button", { name: "Pasar al formulario" }));
    const duplicate = await screen.findByRole("dialog", { name: "¿Pasarlo igual?" });
    expect(duplicate).toHaveTextContent("REC-12");
    expect(sends).toEqual([{ version: 5, confirmRepeated: false }]);
    await operator.click(within(duplicate).getByRole("button", { name: "Pasar igual" }));
    await waitFor(() => expect(sends).toEqual([{ version: 5, confirmRepeated: false }, { version: 5, confirmRepeated: true }]));
  });

  it("protege una corrección y deja vacío lo que la persona ya borró", async () => {
    const editable = { ...detail, entry: { ...detail.entry!, questions: [{ fieldId, label: "Referencia", required: false, type: "ShortText" }] },
      fields: [{ fieldId, label: "Referencia", state: "Unread", current: null, proposed: { kind: "text", text: "dato leído" }, validationCodes: [] }] };
    server.use(
      http.post(base + "/search", () => HttpResponse.json({ items: [row], totalCount: 1, page: 1, pageSize: 10, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.post(base + "/facets", () => HttpResponse.json({ total: 1, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(editable)),
      http.get(base + "/" + id + "/content", () => new HttpResponse("documento de prueba")),
    );
    const operator = userEvent.setup();
    const { router } = renderRouteWithProviders("/org/formularios/documentos?documento=" + id, { as: "business-admin", me: user() });
    const panel = await screen.findByRole("dialog", { name: row.fileName });
    const field = await within(panel).findByRole("textbox", { name: "Referencia" });
    expect(field).toHaveValue("");
    await operator.type(field, "dato corregido");
    await operator.click(within(panel).getByRole("button", { name: "Cerrar" }));
    const confirmation = await screen.findByRole("dialog", { name: "¿Descartar la corrección?" });
    await operator.click(within(confirmation).getByRole("button", { name: "Seguir corrigiendo" }));
    expect(router.state.location.search).toBe("?documento=" + id);
    expect(field).toHaveValue("dato corregido");
  });

  it("recorre las páginas ordenadas y devuelve el foco a la última fila al cerrar", async () => {
    const otherRows = Array.from({ length: 9 }, (_, index) => ({ ...row,
      id: "00000000-0000-4000-8000-00000000010" + index, fileName: `copia-${index}.docx` }));
    const last = { ...row, id: "00000000-0000-4000-8000-000000000119", fileName: "último.docx" };
    server.use(
      http.post(base + "/search", async ({ request }) => {
        const { page } = await request.json() as { page: number };
        return HttpResponse.json({ items: page === 1 ? [...otherRows, row] : [last], totalCount: 11, page, pageSize: 10,
          totalPages: 2, hasPrevious: page > 1, hasNext: page < 2 });
      }),
      http.post(base + "/facets", () => HttpResponse.json({ total: 11, states: [], forms: [], companies: [] })),
      http.get(base + "/" + id, () => HttpResponse.json(detail)),
      http.get(base + "/" + last.id, () => HttpResponse.json({ ...detail, document: last })),
      http.get(base + "/:documentId/content", () => new HttpResponse("documento de prueba")),
    );
    const operator = userEvent.setup();
    const { router } = renderRouteWithProviders("/org/formularios/documentos?documento=" + id, { as: "business-admin", me: user() });
    const next = await screen.findByRole("button", { name: "Documento siguiente" });
    await waitFor(() => expect(next).not.toHaveAttribute("aria-disabled"));
    await operator.click(next);
    await screen.findByRole("dialog", { name: last.fileName });
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "true"));
    expect(next).toHaveFocus();
    const previous = screen.getByRole("button", { name: "Documento anterior" });
    await waitFor(() => expect(previous).not.toHaveAttribute("aria-disabled"));
    await operator.keyboard("{ArrowUp}");
    const panel = await screen.findByRole("dialog", { name: row.fileName });
    await operator.click(within(panel).getByRole("button", { name: "Cerrar" }));
    expect(router.state.location.search).toBe("");
    await waitFor(() => expect(screen.getByRole("button", { name: row.fileName })).toHaveFocus());
  });
});
