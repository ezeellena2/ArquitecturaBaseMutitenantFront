import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { findAssistantActionAdapter, withAssistantProposal } from "@/shared/assistant-actions";
import type { ApiSchemas } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { tenantsAssistantActions } from "./assistantActions";

// F8: el Asistente abre la ficha con la confirmación de siempre. El destino sale del servidor, el motivo llega vacío y guarda la
// ruta de la ficha, que puede pedir el segundo factor.
type Tenant = ApiSchemas["PlatformTenantDetailResponse"];
type Proposal = ApiSchemas["AssistantProposalResponse"];
const gamma: Tenant = {
  id: "gamma", name: "Gamma S.A.", slug: "gamma", status: "PendingApproval", source: "SelfService", createdAtUtc: "2026-12-20T11:40:00Z",
  companyCount: 1, memberCount: 1, version: 7, ownerName: "Ana Ruiz", ownerEmail: "ana@example.com", owners: [], lastStateChange: null,
};
const proposal: Proposal = {
  id: "p-1", conversationId: "c-1", kind: "action", action: "tenants.approve", version: 1, state: "new", values: [], baseVersion: 7,
  target: { id: "gamma", label: "Gamma S.A.", version: 7, detail: "gamma" }, confirmIn: "screen",
};
const required = () => HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired", detail: "Confirmá que sos vos para continuar." }, { status: 403 });

function api({ tenant = gamma, shown = proposal, approve = () => HttpResponse.json({ version: 8 }) }: {
  tenant?: Tenant; shown?: Proposal; approve?: (call: number) => Response;
} = {}) {
  const calls = { approve: [] as unknown[], applied: [] as unknown[] };
  server.use(
    http.get("/api/platform/tenants/gamma", () => HttpResponse.json(tenant)),
    http.get("/api/platform/tenants/gamma/history", () => HttpResponse.json({ items: [], hasMore: false, nextCursor: null })),
    http.get("/api/platform/tenants/gamma/features", () => HttpResponse.json([])),
    http.get("/api/platform/assistant/proposals/p-1", () => HttpResponse.json(shown)),
    http.post("/api/platform/assistant/proposals/p-1/applied", async ({ request }) => {
      calls.applied.push(await request.json());
      return HttpResponse.json({ ...shown, state: "applied" });
    }),
    http.post("/api/platform/tenants/gamma/approve", async ({ request }) => {
      calls.approve.push(await request.json());
      return approve(calls.approve.length);
    }),
    http.post("/api/platform/reauthentication", () => HttpResponse.json({ verifiedAtUtc: "2027-01-02T12:00:00Z", recentUntilUtc: "2027-01-02T12:10:00Z" })),
  );
  return calls;
}
const open = () => renderRouteWithProviders("/plataforma/organizaciones/gamma?proposal=p-1", { as: "platform-operator" });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("un cambio de Plataforma preparado por el Asistente", () => {
  it("lleva a la ficha de su organización", () => {
    for (const { action } of tenantsAssistantActions) {
      const [id, version] = action.split("@");
      const adapter = findAssistantActionAdapter(tenantsAssistantActions, id, Number(version));
      expect(adapter?.Dialog).toBeUndefined();
      expect(withAssistantProposal(adapter?.href(proposal) ?? "", "p-1")).toBe("/plataforma/organizaciones/gamma?proposal=p-1");
    }
  });

  it("nombra el destino, deja el motivo vacío y no guarda hasta que la persona lo escribe", async () => {
    const calls = api();
    const user = userEvent.setup();
    const { container } = open();
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
    const reason = within(dialog).getByRole("textbox", { name: "Motivo" });
    expect(reason).toHaveValue("");
    expect((await axe(container)).violations).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    expect(await within(dialog).findByText("Escribí el motivo.")).toBeVisible();
    expect(calls.approve).toEqual([]);

    await user.type(reason, "Papeles en regla");
    await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(calls.applied).toEqual([{}]));
    expect(calls.approve).toEqual([{ version: 7, reason: "Papeles en regla" }]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("guarda con la versión que mostró la propuesta, no con la que leyó la ficha", async () => {
    const calls = api({ tenant: { ...gamma, version: 9 } });
    const user = userEvent.setup();
    open();
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Papeles en regla");
    await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    await waitFor(() => expect(calls.approve).toEqual([{ version: 7, reason: "Papeles en regla" }]));
  });

  it("«Volver al Asistente» sale de la confirmación a la conversación, sin guardar", async () => {
    const calls = api();
    const user = userEvent.setup();
    const { router } = open();
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    await user.click(within(dialog).getByRole("link", { name: "Volver al Asistente" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/plataforma"));
    expect(router.state.location.state).toEqual({ assistantConversationId: "c-1" });
    expect(calls.approve).toEqual([]);
  });

  it("la confirmación que abre el botón de la ficha no ofrece volver al Asistente", async () => {
    api();
    const user = userEvent.setup();
    renderRouteWithProviders("/plataforma/organizaciones/gamma", { as: "platform-operator" });
    await user.click(await screen.findByRole("button", { name: "Aprobar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    expect(within(dialog).queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
  });

  it("si cancela el segundo factor no guarda ni la da por aplicada, y conserva lo escrito", async () => {
    const calls = api({ approve: () => required() });
    const user = userEvent.setup();
    open();
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Papeles en regla");
    await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Confirmá que sos vos" })).getByRole("button", { name: "Cancelar" }));
    const again = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    expect(within(again).getByRole("textbox", { name: "Motivo" })).toHaveValue("Papeles en regla");
    expect(calls.approve).toHaveLength(1);
    expect(calls.applied).toEqual([]);
  });

  it("con el segundo factor vencido pide confirmarlo y guarda una sola vez", async () => {
    const calls = api({ approve: (call) => call === 1 ? required() : HttpResponse.json({ version: 8 }) });
    const user = userEvent.setup();
    open();
    const dialog = await screen.findByRole("dialog", { name: "¿Aprobar Gamma S.A.?" });
    await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Papeles en regla");
    await user.click(within(dialog).getByRole("button", { name: "Aprobar" }));
    const proof = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
    fireEvent.change(screen.getByRole("textbox", { name: "Código 1" }), { target: { value: "918273" } });
    await user.click(within(proof).getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(calls.applied).toHaveLength(1));
    expect(calls.approve).toEqual([{ version: 7, reason: "Papeles en regla" }, { version: 7, reason: "Papeles en regla" }]);
  });

  it.each([
    ["ya no está en ese estado", { tenant: { ...gamma, status: "Active" as const } }],
    ["la propuesta es de otra organización", { shown: { ...proposal, target: { id: "omega", label: "Omega", version: 1 } } }],
    ["ya no está disponible", { shown: { ...proposal, state: "unavailable" as const, unavailableReason: "target" as const, target: undefined } }],
  ])("no abre nada si %s", async (_, options) => {
    const calls = api(options);
    open();
    expect(await screen.findByRole("heading", { name: "Gamma S.A." })).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(calls.approve).toEqual([]);
  });
});
