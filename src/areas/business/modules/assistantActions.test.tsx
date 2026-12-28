// Cada propuesta confirma solo lo que la organización todavía puede hacer.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { OrganizationModuleResponse } from "@/shared/api/types";
import { AssistantProposalDialog } from "@/shared/assistant-actions";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders, renderWithProviders } from "@/test/utils/renderWithProviders";

const proposalPath = "/api/organization/assistant/proposals/p-1";
const modules = "/api/organization/modules";
const row: OrganizationModuleResponse = { key: "forms", name: "Formularios", description: "Armá tus formularios.",
  whenOff: "No podés usarlos.", state: "Off", offered: true, available: true, sources: [], can: ["request"] };
function serve(action: "request" | "withdraw", current: OrganizationModuleResponse) {
  const writes: string[] = [];
  const proposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "modules." + action, version: 1, state: "new",
    ...action === "request" ? { values: [{ field: "module", value: "forms", label: "Formularios" }] } :
      { target: { id: "r1", version: 37, label: "Formularios" }, values: [] } };
  server.use(http.get(proposalPath, () => HttpResponse.json(proposal)),
    http.get("/api/contact", () => HttpResponse.json({})),
    http.get(modules, () => HttpResponse.json([current])),
    http.post(proposalPath + "/attempts", () => HttpResponse.json({ idempotencyKey: "propuesta" })),
    http.post(proposalPath + "/applied", () => { writes.push("applied"); return HttpResponse.json({ ...proposal, state: "applied" }); }),
    http.post(modules + "/forms/requests", ({ request }) => {
      writes.push(request.headers.get("Idempotency-Key") ?? "");
      return HttpResponse.json({ id: "r1" }, { status: 201 });
    }),
    http.delete(modules + "/requests/r1", ({ request }) => {
      writes.push(new URL(request.url).search);
      return new HttpResponse(null, { status: 204 });
    }));
  if (action === "withdraw") renderRouteWithProviders("/org/modulos?proposal=p-1", { as: "business-e6-admin" });
  else renderWithProviders(<MemoryRouter initialEntries={["/org?proposal=p-1"]}><AssistantProposalDialog /></MemoryRouter>, { as: "business-e6-admin" });
  return writes;
}

describe("Propuestas de módulos", () => {
  it("relee la oferta y crea el pedido solo tras confirmar y con la clave de la propuesta", async () => {
    const writes = serve("request", row);
    expect(await screen.findByRole("dialog", { name: "Pedir un módulo" })).toHaveTextContent("Formularios");
    expect(writes).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    await waitFor(() => expect(writes).toEqual(["propuesta", "applied"]));
  });

  it("no permite pedir si se retiró la oferta", async () => {
    const writes = serve("request", { ...row, offered: false, can: [] });
    expect(await screen.findByText("El módulo ya no está disponible para este pedido.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pedir" })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it.each([37, 38])("solo permite retirar la versión propuesta del pedido, versión actual %i", async (version) => {
    const writes = serve("withdraw", { ...row, request: { id: "r1", version, state: "Pending", requestedAtUtc: "2026-12-20T12:00:00Z" }, can: ["cancelRequest"] });
    if (version === 37) {
      expect(await screen.findByRole("dialog", { name: "¿Cancelar el pedido?" })).toHaveTextContent("Formularios");
      expect(writes).toEqual([]);
      await userEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
      await waitFor(() => expect(writes).toEqual(["?version=37", "applied"]));
    } else {
      expect(await screen.findByText(/El pedido cambió/)).toBeVisible();
      expect(screen.queryByRole("button", { name: "Cancelar pedido" })).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    }
  });
});
