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
    await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
    const review = await screen.findByRole("dialog", { name: "¿Guardar estos máximos?" });
    expect(review).toHaveTextContent("Tamaño máximo de un archivoDe 25 MB a 15 MB");
    expect(within(review).getByText(/organizaciones que guardaron más de 15 MB/)).toBeVisible();
    expect(put).not.toHaveBeenCalled();
    await user.click(within(review).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(put).toHaveBeenCalledExactlyOnceWith({ maxFileMiB: 15, version: 4 }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Revisar cambios" })).toBeDisabled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  describe("máximos de Plataforma en pestañas", () => {
    const api = "/api/platform/forms/settings";
    const read = { maxFileMiB: 25, version: 4, loadsPerSpreadsheet: 3, pdfPages: 10, rereadsPerPersonPerDay: 5,
      similarDocumentsToSuggest: 3, proposedExpiryDays: 90, discardedRetentionDays: 90 };
    async function openPlatform(put: (body: unknown) => Response) {
      server.use(http.get(api, () => HttpResponse.json(read)), http.put(api, async ({ request }) => put(await request.json())));
      const view = renderRouteWithProviders("/plataforma/formularios/configuracion", {
        as: "platform-operator",
        me: { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions, platform: ["platform.settings.manage"] } },
      });
      await screen.findByRole("textbox", { name: settingsLabel });
      return { ...view, user: userEvent.setup() };
    }
    async function write(user: ReturnType<typeof userEvent.setup>, name: string, value: string) {
      const field = screen.getByRole("textbox", { name });
      await user.clear(field);
      await user.type(field, value);
    }

    it("conserva lo escrito entre pestañas y va a la del error con el foco en el campo", async () => {
      const put = vi.fn();
      const { user, container } = await openPlatform((body) => { put(body); return HttpResponse.json({ version: 5 }); });
      expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Archivos", "Lectura", "Plazos"]);
      await write(user, settingsLabel, "20");
      await user.click(screen.getByRole("tab", { name: "Lectura" }));
      expect(screen.queryByRole("textbox", { name: settingsLabel })).toBeNull();
      await write(user, "Formularios por planilla", "9999");
      await user.click(screen.getByRole("tab", { name: "Plazos" }));
      await write(user, "Borrar los descartados", "60");
      expect(await axe(container)).toHaveNoViolations();

      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      await waitFor(() => expect(screen.getByRole("tab", { name: "Lectura" })).toHaveAttribute("aria-selected", "true"));
      const wrong = screen.getByRole("textbox", { name: "Formularios por planilla" });
      await waitFor(() => expect(wrong).toHaveFocus());
      expect(wrong).toHaveValue("9.999");
      expect(wrong).toHaveAccessibleDescription(/Elegí un valor entre 1 y/);
      expect(screen.queryByRole("dialog")).toBeNull();

      await write(user, "Formularios por planilla", "2");
      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      const review = await screen.findByRole("dialog", { name: "¿Guardar estos máximos?" });
      expect(within(review).getAllByRole("definition").map((item) => item.textContent)).toEqual(
        ["De 25 MB a 20 MB", "De 3 a 2", "De 90 días a 60 días"]);
      await user.click(within(review).getByRole("button", { name: "Cancelar" }));
      expect(put).not.toHaveBeenCalled();
      expect(screen.getByRole("textbox", { name: "Formularios por planilla" })).toHaveValue("2");
      await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
      expect(screen.getByRole("textbox", { name: "Formularios por planilla" })).toHaveValue("3");
    });

    it("un número que no se pudo leer sigue escrito y con su aviso al volver a la pestaña, y un plazo de 1 va en singular", async () => {
      const put = vi.fn();
      const { user } = await openPlatform((body) => { put(body); return HttpResponse.json({ version: 5 }); });
      await user.click(screen.getByRole("tab", { name: "Lectura" }));
      await write(user, "Páginas de un PDF", "12x");
      await user.click(screen.getByRole("tab", { name: "Plazos" }));
      await write(user, "Borrar los descartados", "1");
      expect(screen.getByText("día")).toBeVisible();
      await user.click(screen.getByRole("tab", { name: "Lectura" }));
      const pages = screen.getByRole("textbox", { name: "Páginas de un PDF" });
      expect(pages).toHaveValue("12x");
      expect(pages).toBeInvalid();
      expect(screen.getByRole("alert")).toBeVisible();
      await user.click(screen.getByRole("tab", { name: "Archivos" }));
      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      await waitFor(() => expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveFocus());
      expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveValue("12x");
      await write(user, "Páginas de un PDF", "10");
      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      const review = await screen.findByRole("dialog", { name: "¿Guardar estos máximos?" });
      expect(within(review).getAllByRole("definition").map((item) => item.textContent)).toEqual(["De 90 días a 1 día"]);
      expect(put).not.toHaveBeenCalled();
    });

    it("un rechazo del servidor cierra la revisión y abre la pestaña del campo", async () => {
      const { user } = await openPlatform(() => HttpResponse.json({ status: 400, code: "Forms.Settings.Invalid",
        errors: { discardedRetentionDays: ["Elegí un plazo más largo."] } }, { status: 400 }));
      await write(user, settingsLabel, "20");
      await user.click(screen.getByRole("button", { name: "Revisar cambios" }));
      await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Guardar cambios" }));
      expect(await screen.findByText("Elegí un plazo más largo.")).toBeVisible();
      expect(screen.queryByRole("dialog")).toBeNull();
      await waitFor(() => expect(screen.getByRole("textbox", { name: "Borrar los descartados" })).toHaveFocus());
      await user.click(screen.getByRole("tab", { name: "Archivos" }));
      expect(screen.getByRole("textbox", { name: settingsLabel })).toHaveValue("20");
    });
  });

  it("muestra lo elegido, el máximo y lo que rige por cada límite, y filtra por pestaña", async () => {
    server.use(http.get(orgApi, () => HttpResponse.json({ maxFileMiB: 20, platformMaxFileMiB: 15, version: 8, pdfPages: 3, platformPdfPages: 5,
      proposedExpiryDays: 30, platformProposedExpiryDays: 90 })));
    const { user } = mountForms(formsMember(["forms.read", "forms.manage"]), orgRoute);
    const file = await screen.findByRole("textbox", { name: settingsLabel });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Todos", "Archivos", "Documentos"]);
    expect(file).toHaveValue("20");
    expect(file).toHaveAccessibleDescription(/Máximo de la plataforma:\s*15 MB Efectivo:\s*15 MB/);
    const pdf = screen.getByRole("textbox", { name: "Páginas de un PDF" });
    expect(pdf).toHaveAccessibleDescription(/Máximo de la plataforma:\s*5 Efectivo:\s*3/);
    expect(screen.getByRole("textbox", { name: "Vencer los propuestos sin revisar" }))
      .toHaveAccessibleDescription(/Máximo de la plataforma:\s*90 días Efectivo:\s*30 días/);
    await user.clear(pdf);
    await user.type(pdf, "4");
    await user.click(screen.getByRole("tab", { name: "Archivos" }));
    expect(screen.queryByRole("textbox", { name: "Páginas de un PDF" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Documentos" }));
    expect(screen.queryByRole("textbox", { name: settingsLabel })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveValue("4");
    expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveAccessibleDescription(/Efectivo:\s*4/);
    await user.clear(screen.getByRole("textbox", { name: "Páginas de un PDF" }));
    await user.type(screen.getByRole("textbox", { name: "Páginas de un PDF" }), "4x");
    await user.click(screen.getByRole("tab", { name: "Todos" }));
    expect(screen.getAllByRole("textbox", { name: "Páginas de un PDF" })).toHaveLength(1);
    expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveValue("4x");
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("textbox", { name: "Páginas de un PDF" })).toHaveValue("3");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
