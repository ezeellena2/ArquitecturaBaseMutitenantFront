import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { assistantActionComposition } from "@/app/assistantActionComposition";
import { AssistantActionRegistryProvider, AssistantProposalDialog } from "@/shared/assistant-actions";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";

const path = "/api/organization/assistant/proposals/p-1";
const proposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "users.invitation.resend", version: 1, state: "new", values: [],
  target: { id: "inv-1", label: "ana@example.com", version: 4 }, baseVersion: 4, effect: "Le llega otro correo con un enlace nuevo. El anterior deja de servir." };

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function open() {
  renderWithProviders(<MemoryRouter initialEntries={["/org?proposal=p-1"]}>
    <AssistantActionRegistryProvider value={assistantActionComposition}><AssistantProposalDialog /></AssistantActionRegistryProvider>
  </MemoryRouter>, { as: "business-e6-admin" });
}

describe("reenviar una invitación desde una propuesta", () => {
  it("avisa que sale otro correo, reenvía una vez al confirmar y marca la propuesta", async () => {
    const user = userEvent.setup();
    const keys: (string | null)[] = [];
    const applied: unknown[] = [];
    server.use(
      http.get(path, () => HttpResponse.json(proposal)),
      http.post(`${path}/applied`, async ({ request }) => { applied.push(await request.json()); return HttpResponse.json({ ...proposal, state: "applied" }); }),
      http.post("/api/users/invitations/inv-1/resend", ({ request }) => { keys.push(request.headers.get("Idempotency-Key")); return HttpResponse.json("inv-2"); }),
    );
    open();
    const confirm = await screen.findByRole("dialog", { name: "¿Reenviar la invitación a ana@example.com?" });
    expect(confirm).toHaveAccessibleDescription(/El anterior deja de servir/);
    expect(keys).toEqual([]);
    await user.click(within(confirm).getByRole("button", { name: "Reenviar" }));
    await waitFor(() => expect(applied).toHaveLength(1));
    expect(keys).toHaveLength(1);
    expect(keys[0]).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("un rechazo deja la confirmación abierta y reintenta con la misma clave", async () => {
    const user = userEvent.setup();
    const keys: (string | null)[] = [];
    server.use(
      http.get(path, () => HttpResponse.json(proposal)),
      http.post(`${path}/applied`, () => HttpResponse.json({ ...proposal, state: "applied" })),
      http.post("/api/users/invitations/inv-1/resend", ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return keys.length === 1 ? HttpResponse.json({ status: 503, title: "x" }, { status: 503 }) : HttpResponse.json("inv-2");
      }),
    );
    open();
    const confirm = await screen.findByRole("dialog", { name: /Reenviar la invitación/ });
    await user.click(within(confirm).getByRole("button", { name: "Reenviar" }));
    await waitFor(() => expect(keys).toHaveLength(1));
    await waitFor(() => expect(within(confirm).getByRole("button", { name: "Reenviar" })).toBeEnabled());
    await user.click(within(confirm).getByRole("button", { name: "Reenviar" }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]);
  });
});
