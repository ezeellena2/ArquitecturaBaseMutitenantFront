import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { cardData } from "@/test/utils/phone";
import type { FormFolderDetailResponse } from "../../api/types";
import { formsAssistantActions } from "../../registration";
import { serveFolderOptions } from "../../test/folders";
import { formsMember, mountForms } from "../../test/support";

// Las siete acciones de carpetas del Asistente (E26, B6), con los campos que publica assistant-actions.json: cada una abre su diálogo
// sobre el Inicio con lo propuesto, no guarda sola y, al guardar, pasa la propuesta a aplicada.

const formsUrl = "/api/organization/forms";
const url = `${formsUrl}/folders`;
const proposalUrl = "/api/organization/assistant/proposals/p-1";
const designer = formsMember(["forms.read", "forms.manage", "formcatalogs.read"], ["forms"]);
const problem = (status: number, code: string, detail = "") => HttpResponse.json({ status, code, detail }, { status });

const visits: FormFolderDetailResponse = {
  id: "f-visitas", name: "Visitas", icon: "🧭", parentFolderId: "f-ventas", parentName: "Ventas", systemKey: null, version: 4, subfolderCount: 0,
  formCount: 3, catalogCount: 1, directFormCount: 3, directCatalogCount: 1, canMove: true, canDelete: true,
};
const visitsTarget = { id: "f-visitas", label: "Ventas / Visitas", version: 4 };
const serveVisits = () => server.use(http.get(`${url}/f-visitas`, () => HttpResponse.json(visits)));

/** Lo que se manda a una ruta de guardado. */
function record(method: "post" | "put" | "delete", path: string, answer: () => Response) {
  const sent: { body: unknown; key: string | null; search: string }[] = [];
  server.use(http[method](path, async ({ request }) => {
    const text = await request.text();
    sent.push({ body: text ? JSON.parse(text) : null, key: request.headers.get("Idempotency-Key"), search: new URL(request.url).search });
    return answer();
  }));
  return sent;
}

/** Abre la propuesta sobre el Inicio. `finish` toca el botón final y espera a que se cierre y salga de la dirección. */
async function open(title: string, proposal: Partial<AssistantProposalResponse>, me = designer) {
  const read: AssistantProposalResponse = { id: "p-1", conversationId: "c-1", kind: "action", action: "", version: 1, state: "new", values: [], ...proposal };
  const applied: unknown[] = [];
  server.use(
    http.get(proposalUrl, () => HttpResponse.json(read)),
    http.post(`${proposalUrl}/attempts`, () => HttpResponse.json({ idempotencyKey: "k-propuesta" })),
    http.post(`${proposalUrl}/applied`, async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({ ...read, state: "applied" });
    }),
  );
  const { user, router } = mountForms(me, "/org?proposal=p-1");
  const dialog = await screen.findByRole("dialog", { name: title });
  expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
  const finish = async (button: string) => {
    await user.click(await within(dialog).findByRole("button", { name: button }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
  };
  return { user, router, dialog, applied, finish };
}

beforeAll(async () => { await import("./FolderProposalDialogs"); });

describe("las propuestas de carpetas", () => {
  it("crear dice adentro de cuál, con «Revisá» si dudó, y guarda lo que se ve con la clave de la propuesta", async () => {
    const posts = record("post", url, () => HttpResponse.json({ id: "f-zona", parentFolderId: "f-ventas", name: "Zona sur", icon: "🧭", systemKey: null, version: 1 }, { status: 201 }));
    const { user, dialog, applied, finish } = await open("Nueva subcarpeta", { action: "formfolders.create", values: [
      { field: "name", value: "Zona" }, { field: "icon", value: "🧭" },
      { field: "parentFolder", value: "f-ventas", label: "Ventas", doubt: "Assistant.Action.Doubt.Similar" },
    ] });
    expect(cardData(dialog)).toEqual([["Carpeta", "VentasRevisá"]]);
    expect(within(dialog).getByText("Hay más de una opción parecida.")).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();
    expect(posts).toEqual([]);

    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), " sur");
    await finish("Crear carpeta");
    expect(posts).toEqual([{ body: { name: "Zona sur", icon: "🧭", parentFolderId: "f-ventas" }, key: "k-propuesta", search: "" }]);
    expect(applied).toEqual([{}]);
  });

  it("si otra pestaña ya la guardó no crea otra, y si la propuesta ya no está dice eso y no que falta la carpeta", async () => {
    const posts = record("post", url, () => problem(500, "General.Unexpected"));
    const { user, dialog } = await open("Nueva carpeta", { action: "formfolders.create", values: [{ field: "name", value: "Zona sur" }] });
    const attempts = [() => problem(404, "Assistant.Proposal.NotFound", "No encontramos la propuesta."), () => problem(409, "Assistant.Proposal.AlreadyApplied")];
    server.use(http.post(`${proposalUrl}/attempts`, () => attempts.shift()!()));
    await user.click(within(dialog).getByRole("button", { name: "Crear carpeta" }));
    expect(await within(dialog).findByText("No encontramos la propuesta.")).toBeVisible();
    expect(within(dialog).queryByText("Esta carpeta ya no existe.")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Crear carpeta" }));
    expect(await within(dialog).findByText("Ya se guardó.")).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: "Crear carpeta" })).not.toBeInTheDocument();
    expect(posts).toEqual([]);
  });

  it("editar dice cuál es y que cambió desde la propuesta, y avisa la versión nueva", async () => {
    serveVisits();
    const puts = record("put", `${url}/f-visitas`, () => HttpResponse.json({ version: 5 }));
    const { dialog, applied, finish } = await open("Editar carpeta",
      { action: "formfolders.edit", target: visitsTarget, baseVersion: 3, values: [{ field: "name", value: "Visitas técnicas" }] });
    expect(cardData(dialog)).toEqual([["Carpeta", "Ventas / Visitas"]]);
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Visitas técnicas");
    expect(within(dialog).getByText("La carpeta cambió desde la propuesta.")).toBeVisible();
    await finish("Guardar");
    expect(puts.map(({ body }) => body)).toEqual([{ name: "Visitas técnicas", icon: "🧭", version: 4 }]);
    await waitFor(() => expect(applied).toEqual([{ version: 5 }]));
  });

  it("mover muestra el destino y el ícono propuestos, y avisa la versión nueva", async () => {
    serveVisits();
    const puts = record("put", `${url}/f-visitas/parent`, () => HttpResponse.json({ version: 5 }));
    const { dialog, applied, finish } = await open("Mover «Ventas / Visitas»", { action: "formfolders.move", target: visitsTarget, baseVersion: 4,
      values: [{ field: "parentFolder", value: null, label: "Primer nivel" }, { field: "icon", value: "📌" }] });
    expect(within(dialog).getByRole("button", { name: pickerName("Destino") })).toHaveAccessibleName("Destino Al menú, como carpeta propia");
    expect(cardData(dialog)).toEqual([["Ícono", "📌"]]);
    await finish("Mover");
    expect(puts.map(({ body }) => body)).toEqual([{ parentFolderId: null, version: 4, icon: "📌" }]);
    await waitFor(() => expect(applied).toEqual([{ version: 5 }]));
  });

  it("borrar muestra lo que incluye antes de confirmar", async () => {
    serveVisits();
    const deletes = record("delete", `${url}/f-visitas`, () => new HttpResponse(null, { status: 204 }));
    const { dialog, applied, finish } = await open("¿Borrar «Ventas / Visitas»?", { action: "formfolders.remove", target: visitsTarget });
    await waitFor(() => expect(cardData(dialog)).toEqual([["Subcarpetas", "0"], ["Formularios vinculados", "3"], ["Catálogos vinculados", "1"]]));
    expect(deletes).toEqual([]);
    await finish("Borrar carpeta");
    expect(deletes.map(({ search }) => search)).toEqual(["?version=4"]);
    await waitFor(() => expect(applied).toEqual([{}]));
  });

  it("los formularios de una carpeta: dice cuáles suma y cuáles quita aunque no estén en la página", async () => {
    server.use(http.get(`${url}/f-visitas/forms`, () => HttpResponse.json({ items: [{ id: "f-reclamo", name: "Reclamo", status: "Published", assigned: false }],
      page: 1, pageSize: 20, totalCount: 21, totalPages: 2, hasPrevious: false, hasNext: true })));
    const puts = record("put", `${url}/f-visitas/forms`, () => HttpResponse.json({ version: 5 }));
    const { user, dialog, applied, finish } = await open("Formularios de «Ventas / Visitas»", { action: "formfolders.forms.assign", target: visitsTarget, baseVersion: 4, values: [
      { field: "forms", value: { op: "add", id: "f-control" }, label: "Control de entrega" },
      { field: "forms", value: { op: "remove", id: "f-pedido" }, label: "Pedido" },
    ] });
    expect(cardData(dialog)).toEqual([["Se suma", "Control de entrega"], ["Se quita", "Pedido"]]);
    // Lo que la persona suma también se ve y se manda.
    await user.click(await within(dialog).findByRole("checkbox", { name: "Reclamo" }));
    expect(cardData(dialog)[0]).toEqual(["Se suma", "Control de entregaReclamo"]);
    await finish("Guardar");
    expect(puts.map(({ body }) => body)).toEqual([{ version: 4, addFormIds: ["f-control", "f-reclamo"], removeFormIds: ["f-pedido"] }]);
    await waitFor(() => expect(applied).toEqual([{ version: 5 }]));
  });

  it.each([
    ["un formulario", "forms.folders.assign", `${formsUrl}/f-1/folders`, designer, true],
    ["un catálogo", "formcatalogs.folders.assign", `${formsUrl}/catalogs/f-1/folders`, formsMember(["formcatalogs.read", "formcatalogs.manage"], ["forms"]), false],
  ])("las carpetas de %s: conserva las demás, avisa la versión de la asignación y crear es solo de quien administra formularios", async (_, action, path, me, creates) => {
    serveFolderOptions();
    server.use(http.get(path, () => HttpResponse.json({ revision: "rev-1", folderIds: ["f-ventas", "f-area-1"], version: 11 })));
    const puts = record("put", path, () => HttpResponse.json({ revision: "rev-2", folderIds: ["f-ventas", "f-visitas"], version: 12 }));
    const { dialog, applied, finish } = await open("Carpetas de «Zonas»", { action, target: { id: "f-1", label: "Zonas", version: 11 }, baseVersion: 11, values: [
      { field: "folders", value: { op: "add", id: "f-visitas" }, label: "Ventas / Visitas" },
      { field: "folders", value: { op: "remove", id: "f-area-1" }, label: "Área 01" },
    ] }, me);
    expect(await within(dialog).findByRole("checkbox", { name: "Ventas / Visitas" })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Área 01" })).not.toBeChecked();
    expect(cardData(dialog)).toEqual([["Se suma", "Ventas / Visitas"], ["Se quita", "Área 01"]]);
    expect(within(dialog).queryAllByRole("button", { name: "Nueva carpeta" })).toHaveLength(creates ? 1 : 0);
    await finish("Guardar");
    expect(puts.map(({ body }) => body)).toEqual([{ revision: "rev-1", folderIds: ["f-ventas", "f-visitas"] }]);
    await waitFor(() => expect(applied).toEqual([{ version: 12 }]));
  });

  it("la tarjeta aplicada lleva a la carpeta, también a la recién creada; borrada, a ningún lado", () => {
    const link = (action: string) => formsAssistantActions.find((adapter) => adapter.action === action)!
      .appliedHref?.({ target: { id: "f-visitas" }, appliedLocation: "/api/organization/forms/folders/f-zona" });
    expect(link("formfolders.create@1")).toBe("/org/formularios?folder=f-zona");
    expect(link("formfolders.move@1")).toBe("/org/formularios?folder=f-visitas");
    expect(link("formfolders.remove@1")).toBeUndefined();
  });

  it("si no se puede leer la carpeta lo dice y deja reintentar, y si ya no existe queda solo cerrar", async () => {
    server.use(http.get(`${url}/f-visitas`, () => problem(500, "General.Unexpected")));
    const { user, router, dialog, applied } = await open("Editar carpeta", { action: "formfolders.edit", target: visitsTarget, baseVersion: 4, values: [{ field: "name", value: "Visitas técnicas" }] });
    const retry = await within(dialog).findByRole("button", { name: "Reintentar" });
    server.use(http.get(`${url}/f-visitas`, () => problem(404, "Forms.Folder.NotFound")));
    await user.click(retry);
    expect(await within(dialog).findByText("Esta carpeta ya no existe.")).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    await user.click(within(dialog).getAllByRole("button", { name: "Cerrar" })[0]!);
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(applied).toEqual([]);
  });
});
