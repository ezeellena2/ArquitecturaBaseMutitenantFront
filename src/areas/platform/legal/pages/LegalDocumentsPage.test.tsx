import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { platformOperator } from "@/test/mocks/currentUsers";
import type { ApiSchemas } from "@/shared/api/types";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

type Group = ApiSchemas["PlatformLegalDocumentGroupResponse"];
const groups: Group[] = [
  { kind: "Terms", currentVersion: 2, currentEffectiveAtUtc: "2026-06-01T03:00:00Z", versions: [{ id: "t2", version: 2, effectiveAtUtc: "2026-06-01T03:00:00Z", isCurrent: true }, { id: "t1", version: 1, effectiveAtUtc: "2026-01-12T03:00:00Z", isCurrent: false }] },
  { kind: "Privacy", currentVersion: 1, currentEffectiveAtUtc: "2026-01-12T03:00:00Z", versions: [{ id: "p2", version: 2, effectiveAtUtc: "2026-11-01T03:00:00Z", isCurrent: false }, { id: "p1", version: 1, effectiveAtUtc: "2026-01-12T03:00:00Z", isCurrent: true }] },
];
beforeEach(async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-09-27T20:35:00Z"));
  await configureI18n(referenceDataFixture().cultures); await changeCulture("es-AR");
  server.use(http.get("/api/platform/legal-documents", () => HttpResponse.json(groups)));
});
afterEach(() => vi.restoreAllMocks());

describe("Documentos legales", () => {
  it("F6 consultar distingue vigencia y programación, permite cerrar y no publica", async () => {
    const user = userEvent.setup(); let writes = 0;
    server.use(http.post("/api/platform/legal-documents", () => { writes++; return HttpResponse.json({}); }));
    renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    const name = await screen.findByRole("button", { name: "Política de privacidad" });
    await user.click(name);
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("Versión 1")).toBeVisible();
    expect(dialog.getByText("Versión 2")).toBeVisible();
    expect(dialog.getByText("01/11/2026, 00:00")).toBeVisible();
    expect(dialog.getByText(/Consultar el documento no implica aceptarlo/)).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(name).toHaveFocus());
    expect(writes).toBe(0);
  });
  it("lista compacta con vigencia y programación juntas por versión y axe", async () => {
    const { container } = renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    expect(await screen.findByText("2 documentos · 4 versiones publicadas")).toBeVisible();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent))
      .toEqual(["Documento", "Versión vigente", "Versión programada", "Acciones"]);
    const cells = (name: string) => within(within(table).getByText(name).closest("tr")!).getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells("Términos y condiciones").slice(0, 3)).toEqual(["Términos y condiciones", "Versión 2 01/06/2026", "—"]);
    expect(cells("Política de privacidad").slice(0, 3)).toEqual(["Política de privacidad", "Versión 1 12/01/2026", "Versión 2 01/11/2026"]);
    expect(screen.queryByText(/·/, { selector: "td *" })).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
  it("el ⋮ abre la ruta propia con documento elegido", async () => {
    const user = userEvent.setup(); const { router } = renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    const trigger = await screen.findByRole("button", { name: "Acciones de Política de privacidad" }); trigger.focus(); await user.keyboard("{ArrowDown}");
    await user.click(await screen.findByRole("menuitem", { name: "Publicar versión nueva" }));
    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe("/plataforma/legales/nueva?documento=Privacy"));
    // La columna «Documento» de la lista también es un botón (264): se espera a que la lista se vaya.
    await waitFor(() => expect(screen.queryByRole("table")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: /^Documento( |$)/ })).toHaveTextContent("Política de privacidad");
  });
  it("390 abre la consulta desde la fila compacta y conserva el FAB", async () => {
    const restore = asPhone(); const { container } = renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    const privacy = (await screen.findByText("Política de privacidad")).closest("li")!; expect(screen.getByText("Administración")).toBeVisible();
    expect(privacy).toHaveTextContent("v1 vigente");
    expect(privacy).toHaveTextContent("v2 desde el 01/11/2026");
    expect(within(privacy).getByRole("button", { name: "Política de privacidad" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Publicar versión nueva" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute("href", "/plataforma/mas"); expect(await axe(container)).toHaveNoViolations(); restore();
  });
  it("sin versión vigente conserva el vacío común y el resumen de versiones real", async () => {
    server.use(http.get("/api/platform/legal-documents", () => HttpResponse.json([{ kind: "Terms", currentVersion: null, currentEffectiveAtUtc: null, versions: [] }])));
    renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    expect(await screen.findByText("1 documento · 0 versiones publicadas")).toBeVisible();
    expect(within(screen.getByText("Términos y condiciones").closest("tr")!).getAllByRole("cell").slice(1, 3).map((cell) => cell.textContent)).toEqual(["—", "—"]);
    expect(screen.queryByText(/Versión \d/)).not.toBeInTheDocument();
  });
  it("en-US formatea vigencias y futura con la cultura efectiva", async () => {
    const page = renderRouteWithProviders("/plataforma/legales", { as: "platform-operator" });
    await screen.findByText("2 documentos · 4 versiones publicadas");
    await act(async () => { page.queryClient.setQueryData(currentUserQueryKey, { ...platformOperator, culture: "en-US" }); });
    expect(await screen.findByText("2 documents · 4 published versions")).toBeVisible();
    expect(within(screen.getByText("Privacy policy").closest("tr")!).getAllByRole("cell").slice(1, 3).map((cell) => cell.textContent))
      .toEqual(["Version 1 01/12/2026", "Version 2 11/01/2026"]);
  });
});
