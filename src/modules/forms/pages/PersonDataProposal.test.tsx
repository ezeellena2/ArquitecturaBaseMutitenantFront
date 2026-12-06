import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AssistantProposalResponse, MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import type { FormPersonDataRow } from "../api/types";
import { formsMember, mountForms } from "../test/support";

// F7: «Agregar dato» y «Editar dato» abiertos desde una propuesta del asistente (formpersondata.create@1 y .edit@1, B13). Hasta
// que B13 publique sus acciones en assistant-actions.json, el contrato de la prueba las suma con los campos que va a publicar.
vi.mock("@/shared/api/generated/assistant-actions", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/shared/api/generated/assistant-actions")>();
  const requirement = { kind: "organization", permission: "formpersondata.manage" };
  const common = { requirement, module: "forms", confirmation: "dialog", screen: "personData", effect: "none", fieldsFromTarget: false } as const;
  return {
    ...original,
    assistantActions: [...original.assistantActions, {
      ...common, id: "formpersondata.create", version: 1, kind: "create", saveRoute: "POST api/organization/forms/person-data",
      fields: [
        { name: "name", type: "text", required: true, maxLength: 80 }, { name: "dataKey", type: "text", required: true, maxLength: 40 },
        { name: "type", type: "choice", required: true }, { name: "catalog", type: "choice", required: false, dependsOn: "type" },
      ],
    }, {
      ...common, id: "formpersondata.edit", version: 1, kind: "edit", saveRoute: "PUT api/organization/forms/person-data/{id}",
      target: { readRoute: "GET api/organization/forms/person-data" },
      fields: [
        { name: "name", type: "text", required: false, maxLength: 80 }, { name: "type", type: "choice", required: false },
        { name: "catalog", type: "choice", required: false, dependsOn: "type" }, { name: "isActive", type: "boolean", required: false },
      ],
    }],
  };
});

const base = "/api/organization/forms/person-data";
const proposalUrl = "/api/organization/assistant/proposals/p-1";
const path = "/org/datos-de-las-personas?proposal=p-1";

const manager: MeResponse = (() => {
  const me = formsMember(["formpersondata.manage"]);
  const others = me.effectivePermissions.organization.filter((permission) => !permission.startsWith("users."));
  return { ...me, effectivePermissions: { ...me.effectivePermissions, organization: [...others, "users.read"] } };
})();

const row = (id: string, name: string, key: string, extra: Partial<FormPersonDataRow> = {}): FormPersonDataRow =>
  ({ id, key, name, type: "Text", catalogId: null, catalogName: null, isActive: true, usedBy: [], usedByCount: 0, valueCount: 0, version: 3, ...extra });
const sucursal = row("d-sucursal", "Sucursal", "sucursal", { valueCount: 5 });
// «Legajo», dado de baja y fuera de la página que se ve: la propuesta lo busca por su nombre.
const legajo = row("d-legajo", "Legajo", "legajo", { isActive: false });
const paged = <T,>(items: readonly T[]) =>
  ({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function proposal(extra: Partial<AssistantProposalResponse>): AssistantProposalResponse {
  return { id: "p-1", conversationId: "c-1", kind: "action", action: "formpersondata.create", version: 1, state: "new", values: [], ...extra };
}

let posts: { body: unknown; key: string | null }[] = [];
let puts: unknown[] = [];
let applied: unknown[] = [];
function serve(response: AssistantProposalResponse) {
  posts = [];
  puts = [];
  applied = [];
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.get(base, ({ request }) => {
      const search = new URL(request.url).searchParams.get("search");
      if (search) return HttpResponse.json(paged([sucursal, legajo].filter((item) => item.name === search)));
      return HttpResponse.json(paged([sucursal]));
    }),
    http.get(`${base}/values`, () => HttpResponse.json(paged([]))),
    http.get(`${base}/catalogs`, () => HttpResponse.json(paged([{ id: "c-zonas", name: "Zonas", optionsCount: 6 }]))),
    http.post(base, async ({ request }) => {
      posts.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
      return HttpResponse.json(row("d-zona", "Zona comercial", "zona", { type: "Catalog", catalogId: "c-zonas", catalogName: "Zonas" }), { status: 201 });
    }),
    http.put(`${base}/:id`, async ({ request }) => {
      puts.push(await request.json());
      return HttpResponse.json({ version: 4 });
    }),
    http.get(proposalUrl, () => HttpResponse.json(response)),
    http.post(`${proposalUrl}/attempts`, () => HttpResponse.json({ idempotencyKey: "k-propuesta" })),
    http.post(`${proposalUrl}/applied`, async ({ request }) => {
      applied.push(await request.json());
      return HttpResponse.json({ ...response, state: "applied" });
    }),
  );
}

beforeAll(async () => { await import("./PersonDataPage"); });

describe("Datos de las personas con una propuesta del asistente", () => {
  it("agregar: todo lo propuesto se ve, con «Revisá» en lo dudoso, y se manda lo que se ve con la clave de la propuesta", async () => {
    serve(proposal({ values: [
      { field: "name", value: "Zona" },
      { field: "dataKey", value: "zona" },
      { field: "type", value: "Catalog", label: "De un catálogo" },
      { field: "catalog", value: "c-zonas", label: "Zonas", doubt: "Assistant.Action.Doubt.Similar" },
    ] }));
    const { user, router } = mountForms(manager, path);
    const dialog = await screen.findByRole("dialog", { name: "Agregar dato" });
    expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Zona");
    expect(within(dialog).getByRole("textbox", { name: "Clave" })).toHaveValue("zona");
    expect(within(dialog).getByRole("button", { name: pickerName("Tipo") })).toHaveTextContent("De un catálogo");
    expect(within(dialog).getByRole("button", { name: pickerName("Catálogo") })).toHaveTextContent("Zonas");
    expect(within(dialog).getByText("Hay más de una opción parecida.")).toBeVisible();
    expect(posts).toEqual([]);

    // Lo que la persona cambia es lo que se manda: el nombre nuevo, con la clave propuesta.
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Zona comercial");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Agregar dato" })).not.toBeInTheDocument());
    expect(posts).toEqual([{ body: { name: "Zona comercial", key: "zona", type: "Catalog", catalogId: "c-zonas" }, key: "k-propuesta" }]);
    expect(applied).toEqual([{}]);
    // Cerrado, la propuesta sale de la dirección y no vuelve a abrir.
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  it("editar un dato dado de baja fuera de la página: lo propuesto sobre lo guardado, la clave sin cambiar, y la versión nueva a la propuesta", async () => {
    serve(proposal({ action: "formpersondata.edit", target: { id: "d-legajo", label: "Legajo", version: 3 }, baseVersion: 3, values: [
      { field: "name", value: "Número de legajo" },
      { field: "isActive", value: true },
    ] }));
    const { user } = mountForms(manager, path);
    const dialog = await screen.findByRole("dialog", { name: "Editar dato" });
    expect(within(dialog).getByText("Propuesta del asistente")).toBeVisible();
    expect(within(dialog).getByRole("textbox", { name: "Nombre" })).toHaveValue("Número de legajo");
    expect(within(dialog).getByRole("textbox", { name: "Clave" })).toHaveValue("legajo");
    expect(within(dialog).getByRole("button", { name: pickerName("Tipo") })).toHaveTextContent("Texto");
    expect(within(dialog).getByRole("checkbox", { name: "Dato activo" })).toBeChecked();

    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Editar dato" })).not.toBeInTheDocument());
    expect(puts).toEqual([{ name: "Número de legajo", type: "Text", catalogId: null, isActive: true, version: 3, confirmValueRemoval: false }]);
    await waitFor(() => expect(applied).toEqual([{ version: 4 }]));
  });

  it("cambiar el tipo de un dato con valores: la propuesta nunca confirma el borrado, lo marca la persona", async () => {
    serve(proposal({ action: "formpersondata.edit", target: { id: "d-sucursal", label: "Sucursal", version: 3 }, baseVersion: 3, values: [
      { field: "type", value: "Catalog", label: "De un catálogo" },
      { field: "catalog", value: "c-zonas", label: "Zonas" },
    ] }));
    mountForms(manager, path);
    const dialog = await screen.findByRole("dialog", { name: "Editar dato" });
    expect(within(dialog).getByRole("button", { name: pickerName("Tipo") })).toHaveTextContent("De un catálogo");
    expect(within(dialog).getByRole("button", { name: pickerName("Catálogo") })).toHaveTextContent("Zonas");
    expect(within(dialog).getByRole("checkbox", { name: "Sí, cambiar el dato y borrar los valores de 5 personas" })).not.toBeChecked();
  });
});
