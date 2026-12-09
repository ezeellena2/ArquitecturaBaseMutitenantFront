import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { formsMember, mountForms } from "../test/support";

const orgRoute = "/org/formularios/configuracion";
const orgApi = "/api/organization/forms/settings";
const settingsLabel = "Tamaño máximo de un archivo";

describe("Configuración de Formularios (E18)", () => {
  it("con forms.read muestra el límite efectivo sin permitir escribir", async () => {
    const put = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json({ maxFileMiB: 20, platformMaxFileMiB: 15, version: 8 })),
      http.put(orgApi, () => { put(); return HttpResponse.json({ version: 9 }); }),
    );
    mountForms(formsMember(["forms.read"]), orgRoute);
    expect(await screen.findByRole("textbox", { name: settingsLabel })).toBeDisabled();
    expect(screen.getByText(/Hoy vale 15 MB/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });

  it("valida el máximo de Plataforma y conserva el borrador tras un 409 hasta confirmar la relectura", async () => {
    let read = { maxFileMiB: 12, platformMaxFileMiB: 15, version: 8 };
    const put = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json(read)),
      http.put(orgApi, async ({ request }) => {
        put(await request.json());
        read = { ...read, maxFileMiB: 9, version: 9 };
        return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflict" }, { status: 409 });
      }),
    );
    const { user } = mountForms(formsMember(["forms.read", "forms.manage"]), orgRoute);
    const field = await screen.findByRole("textbox", { name: settingsLabel });
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    await user.clear(field);
    await user.type(field, "20");
    await user.click(save);
    expect(await screen.findByText("Elegí un tamaño entre 1 y 15 MB.")).toBeVisible();
    expect(put).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, "14");
    await user.click(save);
    expect(await screen.findByText(/Otra persona cambió la configuración/)).toBeVisible();
    expect(put).toHaveBeenCalledWith({ maxFileMiB: 14, version: 8 });
    expect(field).toHaveValue("14");
    await user.click(screen.getByRole("button", { name: "Volver a leer" }));
    const confirm = await screen.findByRole("dialog");
    await user.click(within(confirm).getByRole("button", { name: /salir/i }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("9"));
  });

  it("avisa el efecto de bajar el máximo de Plataforma y guarda con la revisión", async () => {
    const user = userEvent.setup();
    const put = vi.fn();
    let read = { maxFileMiB: 25, version: 4 };
    const api = "/api/platform/forms/settings";
    server.use(
      http.get(api, () => HttpResponse.json(read)),
      http.put(api, async ({ request }) => {
        put(await request.json());
        read = { maxFileMiB: 15, version: 5 };
        return HttpResponse.json({ version: 5 });
      }),
    );
    renderRouteWithProviders("/plataforma/formularios/configuracion", {
      as: "platform-operator",
      me: { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.manage"] } },
    });
    const field = await screen.findByRole("textbox", { name: settingsLabel });
    await user.clear(field);
    await user.type(field, "15");
    expect(screen.getByText(/organizaciones que guardaron más de 15 MB/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith({ maxFileMiB: 15, version: 4 }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
  });
});
