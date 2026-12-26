import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { currentUsers } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { choose } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { serveFolderOptions } from "../../test/folders";

const documentId = "00000000-0000-4000-8000-000000000034";
const proposalId = "00000000-0000-4000-8000-000000000035";
const formId = "00000000-0000-4000-8000-000000000036";
const templateId = "00000000-0000-4000-8000-000000000037";
const path = "/org/formularios/documentos";
const api = "/api/organization/forms/documents";
const row = { id: documentId, fileName: "planilla.xlsx", state: "Unclassified", canReview: true, version: 5,
  receivedAtUtc: "2026-12-10T13:30:00Z", sender: { kind: "Contact", name: "Operador" } };
const content = { name: "Recepción de equipos", prefix: "RE", audience: "Internal", submitLabel: "Enviar", questions: [], titles: [] };
const me = () => {
  const admin = currentUsers["business-admin"];
  return { ...admin, features: [...new Set([...admin.features, "forms", "assistant"])],
    effectivePermissions: { ...admin.effectivePermissions,
      organization: [...new Set([...admin.effectivePermissions.organization, "formrecords.read", "forms.manage"])] } };
};

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(
    http.get("/api/organization/forms/missing/filter-counts", () => HttpResponse.json({
      pending: { topics: 0, messages: 0 }, dismissed: { topics: 0, messages: 0 },
    })),
    http.post(api + "/facets", () => HttpResponse.json({ total: 0, states: [], forms: [], companies: [] })),
  );
});

describe("Armar un formulario a partir de un documento", () => {
  it("puede reintentar la propuesta y usar una plantilla, en la carpeta elegida, sin entrar por la copia de Biblioteca", async () => {
    serveFolderOptions();
    let attempts = 0;
    const create = vi.fn();
    const oldTemplateRequest = vi.fn();
    const templateApi = "/api/organization/forms/templates/" + templateId;
    server.use(
      http.get(api + "/" + documentId, () => HttpResponse.json({
        document: row, isReading: false, requiresEntry: false, fields: [], candidateForms: [],
      })),
      http.post(api + "/" + documentId + "/form-proposal", () => {
        attempts += 1;
        if (attempts === 1) return HttpResponse.json({ code: "General.Unavailable", status: 503 }, { status: 503 });
        return HttpResponse.json({ proposalId, content, similarTemplate: { id: templateId, name: "Inventario", versionNumber: 2 } });
      }),
      http.get(templateApi, () => HttpResponse.json({
        id: templateId, versionNumber: 2, ...content, name: "Inventario", suggestedPrefix: "INV",
        category: { name: "Inventarios" }, catalogs: [], rules: [],
      })),
      http.get(templateApi + "/use-proposal", () => HttpResponse.json({ name: "Inventario de taller", prefix: "INV" })),
      http.post(templateApi + "/use", () => { oldTemplateRequest(); return new HttpResponse(null, { status: 409 }); }),
      http.post(api + "/" + documentId + "/form-drafts", async ({ request }) => {
        create(await request.json());
        return HttpResponse.json({ id: formId, ...content, status: "Draft", version: 0 }, { status: 201 });
      }),
      http.get("/api/organization/forms/" + formId, () =>
        HttpResponse.json({ id: formId, ...content, status: "Draft", version: 0 })),
    );
    const user = userEvent.setup();
    renderRouteWithProviders(path + "/" + documentId + "/armar", { as: "business-admin", me: me() });
    await user.click(await screen.findByRole("button", { name: "Armar formulario con la IA" }));
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await user.click(await screen.findByRole("button", { name: "Usar la plantilla" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toHaveTextContent("Inventario"));
    const confirm = await within(dialog).findByRole("button", { name: /usar|crear/i });
    await choose(user, "Carpeta destino", "Área 01");
    await user.click(confirm);
    await waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith({
      name: "Inventario de taller", prefix: "INV", templateId, proposalId, folderId: "f-area-1",
    }));
    expect(oldTemplateRequest).not.toHaveBeenCalled();
  });

  it("espera una acción explícita antes de proponer y crea el borrador por separado", async () => {
    const suggest = vi.fn();
    const create = vi.fn();
    server.use(
      http.get(api + "/" + documentId, () => HttpResponse.json({
        document: row, isReading: false, requiresEntry: false, fields: [], candidateForms: [],
      })),
      http.post(api + "/" + documentId + "/form-proposal", () => {
        suggest();
        return HttpResponse.json({ proposalId, content });
      }),
      http.post(api + "/" + documentId + "/form-drafts", async ({ request }) => {
        create(await request.json(), request.headers.get("Idempotency-Key"));
        return HttpResponse.json({ id: formId, ...content, status: "Draft", version: 0 }, { status: 201 });
      }),
      http.get("/api/organization/forms/" + formId, () =>
        HttpResponse.json({ id: formId, ...content, status: "Draft", version: 0 })),
    );
    const user = userEvent.setup();
    const { router, container } = renderRouteWithProviders(path + "/" + documentId + "/armar", { as: "business-admin", me: me() });
    const build = await screen.findByRole("button", { name: "Armar formulario con la IA" });
    expect(suggest).not.toHaveBeenCalled();
    await user.click(build);
    const save = await screen.findByRole("button", { name: "Crear borrador" });
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(save);
    await waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith({ proposalId }, expect.any(String)));
    await waitFor(() => expect(router.state.location.pathname).toContain(formId));
  });

  it("en el teléfono, la banda guarda su lugar mientras carga el documento", async () => {
    const restore = asPhone();
    try {
      let answer = () => {};
      const held = new Promise<void>((resolve) => { answer = resolve; });
      server.use(http.get(api + "/" + documentId, async () => {
        await held;
        return HttpResponse.json({ document: row, isReading: false, requiresEntry: false, fields: [], candidateForms: [] });
      }));
      renderRouteWithProviders(path + "/" + documentId + "/armar", { as: "business-admin", me: me() });
      await screen.findByRole("heading", { level: 1, name: "Armar formulario con la IA" });
      const cover = document.querySelector("[data-slot=page-cover]");
      expect(cover).toHaveTextContent(/^$/u);
      answer();
      expect(await screen.findByText("planilla.xlsx")).toBe(cover!.firstElementChild);
    } finally {
      restore();
    }
  });

  it("no solicita la propuesta si el documento ya no es revisable", async () => {
    const suggest = vi.fn();
    server.use(
      http.get(api + "/" + documentId, () => HttpResponse.json({ document: { ...row, canReview: false } })),
      http.post(api + "/" + documentId + "/form-proposal", () => {
        suggest();
        return HttpResponse.json({ proposalId, content });
      }),
    );
    renderRouteWithProviders(path + "/" + documentId + "/armar", { as: "business-admin", me: me() });
    await screen.findByRole("link", { name: "Volver a los documentos" });
    expect(screen.queryByRole("button", { name: "Armar formulario con la IA" })).not.toBeInTheDocument();
    expect(suggest).not.toHaveBeenCalled();
  });

  it("consume el pedido de origen antes de proponer y no vuelve a cobrar al pasar por el historial", async () => {
    const suggest = vi.fn();
    const buildPath = path + "/" + documentId + "/armar";
    server.use(
      http.get(api + "/" + documentId, () => HttpResponse.json({
        document: row, isReading: false, requiresEntry: false, fields: [], candidateForms: [],
      })),
      http.post(api + "/search", () => HttpResponse.json({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 0 })),
      http.post(api + "/" + documentId + "/form-proposal", () => {
        suggest();
        return HttpResponse.json({ proposalId, content });
      }),
    );
    const { router } = renderRouteWithProviders(buildPath, { as: "business-admin", me: me(),
      state: { buildRequested: true, otherState: "conservado" } });
    await screen.findByRole("button", { name: "Crear borrador" });
    expect(router.state.location.state).toEqual({ otherState: "conservado" });
    await router.navigate(path);
    await screen.findByRole("searchbox", { name: "Buscar documentos" });
    await router.navigate(-1);
    await screen.findByRole("button", { name: "Crear borrador" });
    expect(suggest).toHaveBeenCalledTimes(1);
  });
});
