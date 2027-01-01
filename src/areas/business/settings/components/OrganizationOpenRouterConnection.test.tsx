import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { OrganizationOpenRouterConnection } from "./OrganizationOpenRouterConnection";

const admin = businessE6Admin;
const organization = admin.organizations[0];

function mount() {
  return renderWithProviders(
    <OrganizationOpenRouterConnection>
      {(sessionKey) => <input aria-label="Borrador local" data-scope={sessionKey} />}
    </OrganizationOpenRouterConnection>,
    { as: "business-e6-admin" },
  );
}

const excluded: [string, Partial<MeResponse>][] = [
  ["otra cuenta", { id: "otra" }],
  ["otra organización", { activeTenantId: "otra", organizations: [{ ...organization, id: "otra" }] }],
  ["Plataforma", { access: "platform" }],
  ["persona", { access: "consumer" }],
  ["sin membresía", { organizations: [] }],
  ["acceso no seleccionable", { organizations: [{ ...organization, isSelectable: false }] }],
  ["organización suspendida", { organizations: [{ ...organization, status: "Suspended" }] }],
  ["solo lectura", { effectivePermissions: { ...admin.effectivePermissions, organization: ["settings.read"] } }],
  ["sin lectura", { effectivePermissions: { ...admin.effectivePermissions, organization: ["settings.manage"] } }],
];

describe("OpenRouter de la organización", () => {
  it.each(excluded)("retira la edición ante %s y no recupera el borrador al volver", async (_, changed) => {
    const { queryClient } = mount();
    const first = await screen.findByRole("textbox");
    const key = first.dataset.scope;
    expect(key).toBeTruthy();
    expect(key).not.toContain(organization.id);
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...admin, ...changed }); });
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    act(() => { queryClient.setQueryData(currentUserQueryKey, admin); });
    expect((await screen.findByRole("textbox")).dataset.scope).not.toBe(key);
  });

  it("retira el contenido al cambiar de sesión antes de que llegue el nuevo perfil", async () => {
    mount();
    const first = await screen.findByRole("textbox");
    const profile = fixtureAuth("business-e6-admin").user!.profile;
    act(() => selectSession({ ...profile, tenant_id: "otra" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    act(() => selectSession(profile));
    expect((await screen.findByRole("textbox")).dataset.scope).not.toBe(first.dataset.scope);
  });

  it("una relectura sin cambios de acceso conserva la edición sin exigir el Asistente", async () => {
    const { queryClient } = mount();
    const first = await screen.findByRole("textbox");
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...admin, displayName: "Ana", features: [] }); });
    await waitFor(() => expect(screen.getByRole("textbox")).toBe(first));
    expect(screen.getByRole("textbox")).toHaveAttribute("data-scope", first.dataset.scope);
  });
});
