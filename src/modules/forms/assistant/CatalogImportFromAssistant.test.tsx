import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import type { ModuleAssistantProposalProps } from "@/shared/modules/types";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { CatalogEditorPage } from "../pages/CatalogEditorPage";
import { catalogPath } from "../registration";
import { formsMember, withoutFields } from "../test/support";
import { ProposalCard } from "./ProposalCard";

const catalogId = "00000000-0000-4000-8000-000000000051";
const turnId = "00000000-0000-4000-8000-000000000052";
const proposalId = "00000000-0000-4000-8000-000000000053";
const api = "/api/organization/forms/catalogs/" + catalogId;
const baseCatalog = { id: catalogId, name: "Proveedores", source: "Manual", valueType: "Text", isActive: true, usable: true,
  canManage: true, itemCounts: { total: 0, active: 0 }, modifiedAtUtc: "2026-12-12T13:30:00Z", version: 7, ...withoutFields() };
const catalogContent: ModuleAssistantProposalProps["proposal"]["content"] = {
  name: "Proveedores", valueType: "Text", source: "Manual", fields: [],
  columns: [{ key: "text", column: 1, header: "Proveedor" }], rows: [{ text: "Proveedor uno" }], total: 1, hasImportSource: true,
};
const empty = { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1, hasNext: false, hasPrevious: false };
const owner = formsMember(["formcatalogs.manage", "formcatalogs.read"], ["forms", "assistant"]);
const me = { ...owner, effectivePermissions: { ...owner.effectivePermissions,
  organization: [...owner.effectivePermissions.organization, "assistant.use"] } };

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function renderFlow(proposal: ModuleAssistantProposalProps["proposal"]) {
  const router = createMemoryRouter([
    { path: "/org", element: <ProposalCard proposal={proposal} /> },
    { path: "/org/formularios/catalogos/:id", element: <CatalogEditorPage /> },
  ], { initialEntries: ["/org"] });
  renderWithProviders(<RouterProvider router={router} />, { as: "business-e6-admin", me });
  return router;
}

it("Revisar la importación abre el catálogo y revisa y aplica el adjunto sellado sin subirlo otra vez", async () => {
  const preview = vi.fn();
  const apply = vi.fn();
  server.use(
    http.get(api, () => HttpResponse.json(baseCatalog)),
    http.get(api + "/items", () => HttpResponse.json(empty)),
    http.post(api + "/imports/previews", async ({ request }) => {
      preview(Object.fromEntries(await request.formData()));
      return HttpResponse.json({ version: 7, sha256: "planilla-sellada", rowsRead: 1, unchanged: 0, errorRows: 0, deactivationShare: 0,
        errorShare: 0, confirmDeactivations: false, confirmErrors: false, errors: empty, changed: empty, deactivated: empty,
        added: { ...empty, totalCount: 1, items: [{ row: 2, code: "PRV-1", text: "Proveedor uno" }] } });
    }),
    http.post(api + "/imports", async ({ request }) => {
      apply(Object.fromEntries(await request.formData()));
      return HttpResponse.json({ version: 8 });
    }),
  );
  const router = renderFlow({ id: proposalId, kind: "catalogImport", turnId, catalogId, state: "new", content: catalogContent });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("link", { name: "Revisar la importación" }));
  const dialog = await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" });
  expect(router.state.location.pathname).toBe(catalogPath(catalogId));
  expect(router.state.location.search).toBe("");
  expect(within(dialog).getByText("Planilla del chat del Inicio")).toBeVisible();
  expect(dialog.querySelector('input[type="file"]')).toBeNull();
  expect(preview).not.toHaveBeenCalled();
  expect(apply).not.toHaveBeenCalled();
  const source = { "source.turnId": turnId, "source.proposalId": proposalId, mode: "Replace", version: "7" };
  await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
  await waitFor(() => expect(preview).toHaveBeenCalledExactlyOnceWith({ ...source, page: "1", pageSize: "10" }));
  expect(apply).not.toHaveBeenCalled();
  await user.click(await within(dialog).findByRole("button", { name: "Aplicar" }));
  await waitFor(() => expect(apply).toHaveBeenCalledExactlyOnceWith({
    ...source, sha256: "planilla-sellada", skipErrorRows: "false", confirmedDeactivations: "0",
  }));
  await waitFor(() => expect(router.state.location.state).toBeNull());
});

it("Crear catálogo con una planilla abre el importador de su propuesta recién creada", async () => {
  server.use(
    http.post("/api/organization/forms/catalogs/assistant-proposals", () => HttpResponse.json({ id: catalogId }, { status: 201 })),
    http.get(api, () => HttpResponse.json({ ...baseCatalog, isActive: false, isProposal: true })),
    http.get(api + "/items", () => HttpResponse.json(empty)),
  );
  renderFlow({ id: proposalId, kind: "catalog", turnId, state: "new", content: catalogContent });
  await userEvent.setup().click(await screen.findByRole("button", { name: "Crear catálogo" }));
  expect(await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" })).toBeVisible();
});
