import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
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
