import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { createQueryClient } from "@/shared/api/queryClient";
import { FormatProvider } from "@/shared/format/useFormat";
import { organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { cardData } from "@/test/utils/phone";
import type { FormLibraryDetail, TemplateUseProposal, UseTemplateRequest } from "../../api/templates";
import { manyFolders, serveFolderOptions } from "../../test/folders";
import { UseTemplateDialog } from "./UseTemplateDialog";

// Copiar una plantilla a una carpeta: un doble toque, un corte o un destino borrado nunca dejan dos copias ni una donde no se eligió.
const url = "/api/organization/forms/templates/visita";
const template: FormLibraryDetail = {
  id: "visita", name: "Visita a cliente", description: "Registrá el resultado de la visita.", audience: "Employees", category: { id: "ventas", name: "Ventas" },
  usedIn: null, suggestedPrefix: "VIS", submitLabel: "Enviar", versionNumber: 4, hasPdfDesign: false, titles: [],
  questions: [{ type: "ShortText", fieldId: "q1", label: "Resultado", required: true }], catalogs: [], rules: [],
};
const proposed: TemplateUseProposal = { name: "Visita a cliente", prefix: "VIS2", systemFolder: null };
const created = () => HttpResponse.json({ id: "form-nuevo", name: "Visita a cliente" }, { status: 201 });
const problem = (status: number, code: string, detail: string) => HttpResponse.json({ status, code, detail }, { status });
const maintenance = () => organizationProblemResponse("Tenancy.Tenant.Maintenance");

/** Monta «Usar plantilla»: cada envío toma la respuesta siguiente, y la última se repite. */
function mountDialog(answers: readonly (() => Response | Promise<Response>)[], proposal: () => TemplateUseProposal = () => proposed) {
  const sent: { body: UseTemplateRequest; key: string | null }[] = [];
  server.use(
    http.get(`${url}/use-proposal`, () => HttpResponse.json(proposal())),
    http.post(`${url}/use`, async ({ request }) => {
      sent.push({ body: await request.json() as UseTemplateRequest, key: request.headers.get("Idempotency-Key") });
      return await answers[Math.min(sent.length, answers.length) - 1]!();
    }),
  );
  const onClose = vi.fn();
  render(<QueryClientProvider client={createQueryClient({ queries: { retry: false }, mutations: { retry: false } })}>
    <FormatProvider><MemoryRouter><UseTemplateDialog template={template} onClose={onClose} /></MemoryRouter></FormatProvider>
  </QueryClientProvider>);
  return { sent, onClose, user: userEvent.setup() };
}

type User = ReturnType<typeof mountDialog>["user"];
const create = (user: User) => user.click(screen.getByRole("button", { name: "Crear el formulario" }));
const destination = () => screen.getByRole("button", { name: pickerName("Carpeta destino") });
/** Busca en el servidor una carpeta que no está en la primera página y la elige. Pega el texto: una sola búsqueda. */
async function searchFolder(user: User, search: string, name: string) {
  await user.click(await screen.findByRole("button", { name: pickerName("Carpeta destino") }));
  await user.click(await screen.findByRole("combobox", { name: "Buscar en Carpeta destino" }));
  await user.paste(search);
  await user.click(await screen.findByRole("option", { name }));
}

describe("«Usar plantilla» con carpeta (A19, E26)", () => {
  it("una plantilla con carpeta del sistema la muestra, no deja elegir otra y no manda ninguna", async () => {
    const { sent, onClose, user } = mountDialog([created],
      () => ({ ...proposed, systemFolder: { systemKey: "ventas", folderId: null, name: "Estándares de ventas", icon: "🏛️" } }));
    expect(await screen.findByRole("group", { name: "Carpeta del sistema" })).toHaveTextContent("Estándares de ventas");
    expect(screen.queryByRole("button", { name: pickerName("Carpeta destino") })).not.toBeInTheDocument();
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.map(({ body }) => body)).toEqual([{ name: "Visita a cliente", prefix: "VIS2" }]);
  });

  it("la carpeta encontrada con el buscador queda a la vista al cerrar la lista y es la que se manda", async () => {
    const reads = serveFolderOptions();
    const { sent, onClose, user } = mountDialog([created]);
    await searchFolder(user, "visi", "Ventas / Visitas");
    expect(destination()).toHaveAccessibleName("Carpeta destino Ventas / Visitas");
    expect(reads[0]!.searchParams.get("scope")).toBe("forms");
    await user.click(destination());
    expect(await screen.findByRole("option", { name: "Área 01" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("option", { name: "Ventas / Visitas" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Escape}");
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.map(({ body }) => body)).toEqual([{ name: "Visita a cliente", prefix: "VIS2", folderId: "f-visitas" }]);
  });

  it("un doble toque crea una sola copia", async () => {
    let answer = () => {};
    const held = new Promise<void>((resolve) => { answer = resolve; });
    const { sent, onClose, user } = mountDialog([async () => { await held; return created(); }]);
    await screen.findByRole("textbox", { name: /Prefijo/ });
    await user.dblClick(screen.getByRole("button", { name: "Crear el formulario" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    answer();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent).toHaveLength(1);
  });

  it("si el envío se cortó y cambió la carpeta no manda otra copia: muestra los dos destinos y «Volver» no pierde lo elegido", async () => {
    serveFolderOptions();
    const { sent, user } = mountDialog([() => HttpResponse.error()]);
    await searchFolder(user, "visi", "Ventas / Visitas");
    await create(user);
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    await choose(user, "Carpeta destino", "Área 01");
    await create(user);

    const changed = await screen.findByRole("dialog", { name: "El destino cambió" });
    expect(cardData(changed)).toEqual([["Destino del intento", "🧭Ventas / Visitas"], ["Destino nuevo", "📁Área 01"]]);
    expect(within(changed).getByRole("alert")).toHaveTextContent("Recuperá el original antes de iniciar una copia distinta.");
    expect(await axe(changed)).toHaveNoViolations();
    await user.click(within(changed).getByRole("button", { name: "Volver" }));
    expect(destination()).toHaveAccessibleName("Carpeta destino Área 01");
    await create(user);
    expect(await screen.findByRole("dialog", { name: "El destino cambió" })).toBeVisible();
    expect(sent).toHaveLength(1);
  });

  it("un mantenimiento no creó nada: cambiar la carpeta crea la copia ahí, sin pedir que se recupere otra", async () => {
    serveFolderOptions();
    const { sent, onClose, user } = mountDialog([maintenance, created]);
    await choose(user, "Carpeta destino", "Área 01");
    await create(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    await screen.findByRole("button", { name: "Crear el formulario" });
    await choose(user, "Carpeta destino", "Área 02");
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.map(({ body }) => body.folderId)).toEqual(["f-area-1", "f-area-2"]);
  });

  it("un mantenimiento tampoco resuelve el envío que se cortó antes: el original sigue por recuperar", async () => {
    serveFolderOptions();
    const { sent, user } = mountDialog([() => HttpResponse.error(), maintenance]);
    await choose(user, "Carpeta destino", "Área 01");
    await create(user);
    await screen.findByText("No pudimos conectarnos. Revisá tu conexión.");
    await create(user);
    await waitFor(() => expect(sent).toHaveLength(2));
    await screen.findByRole("button", { name: "Crear el formulario" });
    await choose(user, "Carpeta destino", "Área 02");
    await create(user);
    expect(await screen.findByRole("dialog", { name: "El destino cambió" })).toBeVisible();
    expect(sent).toEqual([sent[0], sent[0]]);
  });

  it("«Recuperar borrador» repite el original con su clave, también si vuelve a fallar", async () => {
    serveFolderOptions();
    const { sent, onClose, user } = mountDialog([() => HttpResponse.error(), () => problem(503, "General.Unavailable", ""), created]);
    await choose(user, "Carpeta destino", "Área 01");
    await create(user);
    await screen.findByText("No pudimos conectarnos. Revisá tu conexión.");
    await choose(user, "Carpeta destino", "Área 02");
    await create(user);
    await user.click(await screen.findByRole("button", { name: "Recuperar borrador" }));
    expect(await screen.findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Recuperar borrador" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent[0]).toEqual({ body: { name: "Visita a cliente", prefix: "VIS2", folderId: "f-area-1" }, key: expect.any(String) });
    expect(sent).toEqual([sent[0], sent[0], sent[0]]);
  });

  it("si al recuperar el servidor rechaza el original, vuelve al formulario y crea en la carpeta nueva con otra clave", async () => {
    serveFolderOptions();
    const { sent, onClose, user } = mountDialog([() => HttpResponse.error(), () => problem(404, "Forms.Folder.NotFound", "No encontramos la carpeta."), created]);
    await searchFolder(user, "visi", "Ventas / Visitas");
    await create(user);
    await screen.findByText("No pudimos conectarnos. Revisá tu conexión.");
    await choose(user, "Carpeta destino", "Área 01");
    await create(user);
    await user.click(await screen.findByRole("button", { name: "Recuperar borrador" }));
    expect(await screen.findByRole("dialog", { name: "Usar «Visita a cliente»" })).toHaveTextContent("No encontramos la carpeta.");
    // El rechazo es de la carpeta del original, no de la que está elegida.
    expect(destination()).not.toHaveAttribute("aria-invalid", "true");
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.at(-1)!.body).toEqual({ name: "Visita a cliente", prefix: "VIS2", folderId: "f-area-1" });
    expect(sent.at(-1)!.key).not.toBe(sent[0]!.key);
  });

  it("al volver la conexión reintenta el mismo pedido aunque la propuesta ya traiga otro prefijo", async () => {
    let reads = 0;
    const { sent, onClose, user } = mountDialog([() => HttpResponse.error(), created], () => ({ ...proposed, prefix: `VIS${1 + ++reads}` }));
    const prefix = await screen.findByRole("textbox", { name: /Prefijo/ });
    await create(user);
    await screen.findByText("No pudimos conectarnos. Revisá tu conexión.");
    try {
      act(() => onlineManager.setOnline(false));
    } finally {
      act(() => onlineManager.setOnline(true));
    }
    await waitFor(() => expect(reads).toBe(2));
    expect(prefix).toHaveValue("VIS2");
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent).toEqual([{ body: { name: "Visita a cliente", prefix: "VIS2" }, key: expect.any(String) }, sent[0]]);
  });

  it("si borraron la carpeta mientras tanto lo dice en el campo, vuelve a leer las que hay y deja elegir otra", async () => {
    serveFolderOptions();
    const { sent, onClose, user } = mountDialog([() => problem(404, "Forms.Folder.NotFound", "No encontramos la carpeta."), created]);
    await searchFolder(user, "ventas", "Ventas");
    serveFolderOptions(manyFolders.slice(0, 12));
    await create(user);
    await waitFor(() => expect(destination()).toHaveAccessibleDescription("No encontramos la carpeta."));
    expect(destination()).toHaveAccessibleName("Carpeta destino Ventas");
    await user.click(destination());
    const search = await screen.findByRole("combobox", { name: "Buscar en Carpeta destino" });
    await user.type(search, "ventas");
    expect(await screen.findByText("Ninguna opción coincide con «ventas».")).toBeVisible();
    await user.clear(search);
    await user.click(await screen.findByRole("option", { name: "Sin carpeta" }));
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.at(-1)!.body).toEqual({ name: "Visita a cliente", prefix: "VIS2" });
  });

  it("si la plantilla pasó a tener carpeta del sistema, la muestra con el motivo y crea ahí", async () => {
    serveFolderOptions();
    let system = false;
    const { sent, onClose, user } = mountDialog([() => {
      system = true;
      return problem(409, "Forms.Folder.SystemDestinationRequired", "La copia de una plantilla estándar debe guardarse en su carpeta del sistema.");
    }, created], () => ({ ...proposed, systemFolder: system ? { systemKey: "ventas", folderId: null, name: "Estándares de ventas", icon: "🏛️" } : null }));
    await searchFolder(user, "ventas", "Ventas");
    await create(user);
    expect(await screen.findByRole("group", { name: "Carpeta del sistema" })).toHaveTextContent("Estándares de ventas");
    expect(screen.getByRole("alert")).toHaveTextContent("debe guardarse en su carpeta del sistema");
    await create(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent.at(-1)!.body).toEqual({ name: "Visita a cliente", prefix: "VIS2" });
  });
});
