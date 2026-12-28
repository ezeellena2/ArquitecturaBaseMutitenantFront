// Cada propuesta confirma solo lo que la organización todavía puede hacer.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { OrganizationModuleResponse } from "@/shared/api/types";
import { AssistantProposalDialog, assistantProposalQueryKey } from "@/shared/assistant-actions";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders, renderWithProviders } from "@/test/utils/renderWithProviders";

const proposalPath = "/api/organization/assistant/proposals/p-1";
const modules = "/api/organization/modules";
const row: OrganizationModuleResponse = { key: "forms", name: "Formularios", description: "Armá tus formularios.",
  whenOff: "No podés usarlos.", state: "Off", offered: true, available: true, sources: [], can: ["request"] };
const other = { ...row, key: "agenda", name: "Agenda" };
function openProposal() {
  return renderWithProviders(<MemoryRouter initialEntries={["/org?proposal=p-1"]}><AssistantProposalDialog /></MemoryRouter>,
    { as: "business-e6-admin" });
}

function serve(action: "request" | "withdraw", current: OrganizationModuleResponse, extra: OrganizationModuleResponse[] = []) {
  const writes: string[] = [];
  const proposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "modules." + action, version: 1, state: "new",
    ...action === "request" ? { values: [{ field: "module", value: "forms", label: "Formularios" }] } :
      { target: { id: "r1", version: 37, label: "Formularios" }, values: [] } };
  server.use(http.get(proposalPath, () => HttpResponse.json(proposal)),
    http.get("/api/contact", () => HttpResponse.json({})),
    http.get(modules, () => HttpResponse.json([current, ...extra])),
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
  else openProposal();
  return writes;
}

async function changeChoice() {
  const writes = serve("request", row, [other]);
  await userEvent.click(await screen.findByRole("button", { name: /^Módulo/ }));
  await userEvent.click(await screen.findByRole("option", { name: "Agenda" }));
  return writes;
}

function withdrawOriginal() {
  server.use(http.post(proposalPath + "/attempts", () =>
    HttpResponse.json({ status: 409, code: "Assistant.Proposal.Unavailable", state: "unavailable", reason: "target" }, { status: 409 })),
    http.get(proposalPath, () => HttpResponse.json({ id: "p-1", kind: "action", action: "modules.request", version: 1,
      state: "unavailable", unavailableReason: "target", values: [] })));
}

describe("Propuestas de módulos", () => {
  it("si se retira la oferta original, relee la elegida y espera una nueva confirmación fuera de la propuesta", async () => {
    const writes = await changeChoice();
    const keys: (string | null)[] = [];
    withdrawOriginal();
    server.use(
      http.get(modules, () => HttpResponse.json([{ ...other, name: "Agenda actual" }])),
      http.post(modules + "/agenda/requests", ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({ id: "r2" }, { status: 201 });
      }));
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    expect(await screen.findByText(/Podés iniciar un pedido nuevo de Agenda actual/)).toBeVisible();
    expect(keys).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    await userEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("dialog", { name: "Pedido enviado" })).toBeVisible();
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).not.toBe("propuesta");
    expect(keys).toEqual([keys[0], keys[0]]);
    expect(writes).toEqual([]);
  });

  it("si tampoco está la elegida al releer no ofrece un pedido independiente", async () => {
    const writes = await changeChoice();
    withdrawOriginal();
    server.use(
      http.get(modules, () => HttpResponse.json([{ ...other, offered: false, can: [] }])));
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    expect(await screen.findByText("El módulo ya no está disponible para este pedido.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pedir" })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it("si se retira la elegida no vuelve a la propuesta original ni crea otro pedido", async () => {
    const writes = await changeChoice();
    server.use(http.post(modules + "/agenda/requests", () =>
      HttpResponse.json({ status: 409, code: "Features.Request.NotAllowed" }, { status: 409 })));
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    expect(await screen.findByText("Ya no se ofrece Agenda")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pedir" })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it("la pérdida de permiso al corregir no permite reiniciar el pedido", async () => {
    const writes = await changeChoice();
    server.use(http.post(proposalPath + "/attempts", () =>
      HttpResponse.json({ status: 409, code: "Assistant.Proposal.Unavailable", state: "unavailable", reason: "permission" }, { status: 409 })));
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    expect(await screen.findByText("El módulo ya no está disponible para este pedido.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pedir" })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it("si se pierde la respuesta y otra pestaña recupera el intento guardado, no reenvía la elección", async () => {
    const writes = await changeChoice();
    let saved = false;
    server.use(http.post(modules + "/agenda/requests", ({ request }) => {
      writes.push(request.headers.get("Idempotency-Key") ?? "");
      saved = true;
      return HttpResponse.error();
    }), http.post(proposalPath + "/attempts", () => saved
      ? HttpResponse.json({ status: 409, code: "Assistant.Proposal.AlreadyApplied", location: modules + "?key=agenda" }, { status: 409 })
      : HttpResponse.json({ idempotencyKey: "propuesta" })));
    await userEvent.click(screen.getByRole("button", { name: "Pedir" }));
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    server.use(http.get(proposalPath, () => HttpResponse.json({ id: "p-1", kind: "action", action: "modules.request", version: 1,
      state: "applied", appliedLocation: modules + "?key=agenda", values: [] })));
    const secondTab = openProposal();
    await waitFor(() => expect(secondTab.queryClient.getQueryData(assistantProposalQueryKey("p-1")))
      .toMatchObject({ state: "applied", appliedLocation: modules + "?key=agenda" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    secondTab.unmount();
    await userEvent.click(retry);
    expect(await screen.findByText("Ya se guardó.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pedir" })).not.toBeInTheDocument();
    expect(writes).toEqual(["propuesta"]);
  });

  it("relee la oferta y crea el pedido solo tras confirmar y con la clave de la propuesta", async () => {
    const writes = serve("request", row);
    expect(await screen.findByRole("dialog", { name: "Pedir un módulo" })).toHaveTextContent("Formularios");
    expect(writes).toEqual([]);
    expect(screen.getByText(/si tenés uno confirmado que puedas usar en esta organización/)).toBeVisible();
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
