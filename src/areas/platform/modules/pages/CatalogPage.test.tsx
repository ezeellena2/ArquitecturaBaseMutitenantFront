// El catálogo respeta los permisos individuales de Plataforma y mantiene el motivo en las revisiones.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { PlatformModuleResponse } from "@/shared/api/types";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const path = "/api/platform/modules";
const active: PlatformModuleResponse = { key: "forms", name: "Formularios", description: "Cargá datos.",
  offered: true, organizationsOn: 5, pendingRequests: 1, version: 93,
  lastChange: { atUtc: "2026-12-22T15:00:00Z", by: { id: "admin", name: "Laura Díaz" }, reason: "Piloto." } };
const read = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.modules.read"] } };
const show = (me = platformOperator) => renderRouteWithProviders("/plataforma/modulos", { as: "platform-operator", me });

async function change() {
  (await screen.findByRole("button", { name: "Acciones de Formularios" })).focus();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(await screen.findByRole("menuitem", { name: "Cambiar oferta" }));
  const offered = await screen.findByRole("checkbox", { name: "Se ofrece" });
  expect(offered).toBeChecked();
  await userEvent.click(offered);
  return screen.getByRole("textbox", { name: "Motivo" });
}

describe("Catálogo de Plataforma", () => {
  beforeEach(() => server.use(http.get(path, () => HttpResponse.json([active]))));

  it("sin administrar solo lee, con último cambio y organizaciones", async () => {
    const { container } = show(read);
    const button = await screen.findByRole("button", { name: "Ver detalle de Formularios" });
    expect(screen.getByText("5 organizaciones")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Acciones de Formularios" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(button);
    const dialog = await screen.findByRole("dialog", { name: "Detalle del módulo" });
    expect(await within(dialog).findByText("Piloto.")).toBeVisible();
    expect(dialog).toHaveTextContent("Laura Díaz");
    expect(await axe(dialog)).toHaveNoViolations();
  });

  it("al retirar una oferta muestra el impacto y manda la versión y el motivo una vez", async () => {
    const writes: unknown[] = [];
    server.use(http.put(path + "/forms", async ({ request }) => {
      writes.push(await request.json());
      return HttpResponse.json({ version: 94 });
    }));
    show();
    const reason = await change();
    expect(reason).toHaveAttribute("maxlength", "500");
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/5 organizaciones.*1 pedido/);
    const save = within(dialog).getByRole("button", { name: "Guardar" });
    await userEvent.click(save);
    expect(await screen.findByText("Escribí el motivo.")).toBeVisible();
    expect(writes).toHaveLength(0);
    await userEvent.type(reason, "  Pausa  ");
    await userEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes).toEqual([{ offered: false, version: 93, reason: "Pausa" }]);
  });

  it.each([403, 409])("un %i conserva el motivo y el casillero hasta perder el permiso", async (status) => {
    server.use(http.put(path + "/forms", () => HttpResponse.json({ status, code: status === 403 ?
      "Auth.Platform.ReauthenticationRequired" : "General.ConcurrencyConflict", detail: "La oferta cambió.", traceId: "test" }, { status })));
    const { queryClient } = show();
    const reason = await change();
    await userEvent.type(reason, "Pausa");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    if (status === 403) {
      const proof = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
      expect(proof).toHaveTextContent("Formularios");
      await userEvent.click(within(proof).getByRole("button", { name: "Cancelar" }));
    } else expect(await screen.findByRole("alert")).toBeVisible();
    expect(await screen.findByRole("textbox", { name: "Motivo" })).toHaveValue("Pausa");
    expect(screen.getByRole("checkbox", { name: "Se ofrece" })).not.toBeChecked();
    act(() => { queryClient.setQueryData(currentUserQueryKey, read); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
