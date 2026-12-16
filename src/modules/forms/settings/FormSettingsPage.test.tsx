import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { axe } from "vitest-axe";
import { describe, expect, it, vi } from "vitest";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { formsMember, mountForms } from "../test/support";

const orgRoute = "/org/formularios/configuracion";
const orgApi = "/api/organization/forms/settings";
const settingsLabel = "Tamaño máximo de un archivo";
const proposalRoute = `${orgRoute}?proposal=p-1`;
const proposalApi = "/api/organization/assistant/proposals/p-1";
const proposal: AssistantProposalResponse = {
  id: "p-1", conversationId: "c-1", kind: "action", action: "forms.settings.edit", version: 1, state: "new",
  target: { id: "empresa-a", label: "Configuración de Formularios", version: 8 }, baseVersion: 8,
  values: [{ field: "maxFileMiB", value: 13 }],
};

describe("Configuración de Formularios (E18)", () => {
  it("aplica el máximo de Plataforma a lo editado y conserva los otros topes que exceden el máximo nuevo", async () => {
    const received = { maxFileMiB: 12, platformMaxFileMiB: 15, version: 8, pdfPages: 3,
      platformPdfPages: 5, loadsPerSpreadsheet: 5, platformLoadsPerSpreadsheet: 3 };
    const put = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json(received)),
      http.put(orgApi, async ({ request }) => {
        put(await request.json());
        received.version += 1;
        received.pdfPages = 4;
        return HttpResponse.json({ version: received.version });
      }),
    );
    const { user, container } = mountForms(formsMember(["forms.read", "forms.manage"]), orgRoute);
    const pdf = await screen.findByRole("textbox", { name: "Páginas de un PDF" });
    expect(screen.getByText("Hoy vale 3, el máximo que puso Plataforma.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.clear(pdf);
    await user.type(pdf, "6");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Elegí un valor entre 1 y 5.")).toBeVisible();
    expect(put).not.toHaveBeenCalled();
    await user.clear(pdf);
    await user.type(pdf, "4");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledExactlyOnceWith({ maxFileMiB: 12, version: 8, pdfPages: 4 }));
  });

  it("abre el dato nuevo de una propuesta v2 y aplica el cambio después del guardado", async () => {
    const documentProposal = { ...proposal, version: 2, values: [{ field: "pdfPages", value: 4 }] };
    const read = { maxFileMiB: 12, platformMaxFileMiB: 15, version: 8, pdfPages: 3, platformPdfPages: 5 };
    const put = vi.fn();
    const applied = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json(read)),
      http.get(proposalApi, () => HttpResponse.json(documentProposal)),
      http.put(orgApi, async ({ request }) => {
        put(await request.json());
        read.version += 1;
        read.pdfPages = 4;
        return HttpResponse.json({ version: read.version });
      }),
      http.post(`${proposalApi}/applied`, async ({ request }) => {
        applied(await request.json());
        return HttpResponse.json({ ...documentProposal, state: "applied" });
      }),
    );
    const { user } = mountForms(formsMember(["forms.read", "forms.manage"]), proposalRoute);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveValue("4"));
    expect(put).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledExactlyOnceWith({ maxFileMiB: 12, version: 8, pdfPages: 4 }));
    await waitFor(() => expect(applied).toHaveBeenCalledExactlyOnceWith({ version: 9 }));
  });

  it("con forms.read muestra el límite efectivo sin permitir escribir", async () => {
    const put = vi.fn();
    const readProposal = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json({ maxFileMiB: 20, platformMaxFileMiB: 15, version: 8 })),
      http.put(orgApi, () => { put(); return HttpResponse.json({ version: 9 }); }),
      http.get(proposalApi, () => { readProposal(); return HttpResponse.json(proposal); }),
    );
    mountForms(formsMember(["forms.read"]), proposalRoute);
    const field = await screen.findByRole("textbox", { name: settingsLabel });
    expect(field).toBeDisabled();
    expect(field).toHaveValue("20");
    expect(screen.getByText(/Hoy vale 15 MB/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).toBeNull();
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(readProposal).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it("avisa si la configuración cambió desde la propuesta y guarda la edición revisada con la versión vigente", async () => {
    let read = { maxFileMiB: 12, platformMaxFileMiB: 15, version: 8 };
    const put = vi.fn();
    const applied = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json(read)),
      http.get(proposalApi, () => HttpResponse.json({ ...proposal, baseVersion: 7 })),
      http.put(orgApi, async ({ request }) => {
        put(await request.json());
        read = { ...read, maxFileMiB: 14, version: 9 };
        return HttpResponse.json({ version: 9 });
      }),
      http.post(`${proposalApi}/applied`, async ({ request }) => {
        applied(await request.json());
        return HttpResponse.json({ ...proposal, state: "applied" });
      }),
    );
    const { user } = mountForms(formsMember(["forms.read", "forms.manage"]), proposalRoute);
    await waitFor(() => expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("13"));
    const field = await screen.findByRole("textbox", { name: settingsLabel });
    expect(screen.getByText("Propuesta del asistente")).toBeVisible();
    expect(screen.getByText("La configuración de Formularios cambió desde la propuesta.")).toBeVisible();
    expect(put).not.toHaveBeenCalled();
    expect(applied).not.toHaveBeenCalled();

    await user.clear(field);
    await user.type(field, "14");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledExactlyOnceWith({ maxFileMiB: 14, version: 8 }));
    await waitFor(() => expect(applied).toHaveBeenCalledExactlyOnceWith({ version: 9 }));
  });

  it("conserva la propuesta revisable si el guardado devuelve 409", async () => {
    const put = vi.fn();
    const applied = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json({ maxFileMiB: 12, platformMaxFileMiB: 15, version: 8 })),
      http.get(proposalApi, () => HttpResponse.json(proposal)),
      http.put(orgApi, async ({ request }) => {
        put(await request.json());
        return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict" }, { status: 409 });
      }),
      http.post(`${proposalApi}/applied`, () => { applied(); return HttpResponse.json(proposal); }),
    );
    const { router, user } = mountForms(formsMember(["forms.read", "forms.manage"]), proposalRoute);
    await waitFor(() => expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("13"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText(/Otra persona cambió la configuración/)).toBeVisible();
    expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("13");
    expect(put).toHaveBeenCalledExactlyOnceWith({ maxFileMiB: 13, version: 8 });
    expect(applied).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("12");
  });

  it("repite el guardado desde el aviso de red, aplica la propuesta y deja la versión para seguir editando", async () => {
    let read = { maxFileMiB: 12, platformMaxFileMiB: 15, version: 8 };
    const put = vi.fn();
    const applied = vi.fn();
    server.use(
      http.get(orgApi, () => HttpResponse.json(read)),
      http.get(proposalApi, () => HttpResponse.json(proposal)),
      http.put(orgApi, async ({ request }) => {
        const body = await request.json() as Pick<typeof read, "maxFileMiB" | "version">;
        put(body);
        if (put.mock.calls.length === 1) return HttpResponse.error();
        read = { ...read, maxFileMiB: body.maxFileMiB, version: read.version + 1 };
        return HttpResponse.json({ version: read.version });
      }),
      http.post(`${proposalApi}/applied`, async ({ request }) => {
        applied(await request.json());
        return HttpResponse.json({ ...proposal, state: "applied" });
      }),
    );
    const { router, user } = mountForms(formsMember(["forms.read", "forms.manage"]), proposalRoute);
    await waitFor(() => expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("13"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(applied).toHaveBeenCalledExactlyOnceWith({ version: 9 }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();

    const field = screen.getByRole("textbox", { name: settingsLabel });
    await user.clear(field);
    await user.type(field, "14");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put.mock.calls).toEqual([
      [{ maxFileMiB: 13, version: 8 }], [{ maxFileMiB: 13, version: 8 }], [{ maxFileMiB: 14, version: 9 }],
    ]));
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
    await user.clear(field);
    await user.type(field, "11");
    expect(field).toHaveValue("11");
    expect(screen.getByText(/Otra persona cambió la configuración/)).toBeVisible();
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
