import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { server } from "@/test/mocks/server";
import type { FormCatalogResponse, UpdateFormCatalogRequest } from "../api/types";
import { serveFolderOptions } from "../test/folders";
import { formsMember, mountForms, withoutFields } from "../test/support";

// Ordenar un catálogo desde su editor no toca lo que se está editando, y cada permiso ve solo lo suyo.
const base = "/api/organization/forms/catalogs/c-motivos";
const path = "/org/formularios/catalogos/c-motivos";
const catalogManager = formsMember(["formcatalogs.read", "formcatalogs.manage"], ["forms"]);
let detail: FormCatalogResponse;

beforeAll(async () => { await import("./CatalogEditorPage"); });
beforeEach(() => {
  detail = { id: "c-motivos", name: "Motivos de visita", description: null, source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
    itemCounts: { total: 0, active: 0 }, modifiedAtUtc: "2026-12-20T13:00:00Z", version: 7, ...withoutFields() };
  serveFolderOptions();
  server.use(
    http.get(base, () => HttpResponse.json(detail)),
    http.get(`${base}/items`, () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
    http.get(`${base}/folders`, () => HttpResponse.json({ revision: "rev-1", folderIds: [], version: 1 })),
  );
});

/** Abre «Carpetas…» desde el ⋮ del editor, con el teclado (Radix en jsdom). */
async function openFolders(user: ReturnType<typeof mountForms>["user"]) {
  (await screen.findByRole("button", { name: "Acciones de Motivos de visita" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Carpetas…" }));
  return within(await screen.findByRole("dialog", { name: "Carpetas de «Motivos de visita»" }));
}

it("asignar carpetas con cambios sin guardar los conserva y no los hace chocar al guardar", async () => {
  const assigned: unknown[] = [];
  const saved: UpdateFormCatalogRequest[] = [];
  server.use(
    http.put(`${base}/folders`, async ({ request }) => {
      assigned.push(await request.json());
      return HttpResponse.json({ revision: "rev-2", folderIds: ["f-area-1"], version: 2 });
    }),
    http.put(base, async ({ request }) => {
      saved.push(await request.json() as UpdateFormCatalogRequest);
      return HttpResponse.json({ version: 8, itemIdentityMap: [] });
    }),
  );
  const { user } = mountForms(catalogManager, path);
  const name = await screen.findByRole("textbox", { name: "Nombre" });
  await user.click(name);
  await user.paste(" y reclamos");
  const dialog = await openFolders(user);
  await user.click(await dialog.findByRole("checkbox", { name: "Área 01" }));
  await user.click(dialog.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(assigned).toEqual([{ revision: "rev-1", folderIds: ["f-area-1"] }]));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  expect(name).toHaveValue("Motivos de visita y reclamos");
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(saved).toHaveLength(1));
  expect(saved[0]).toMatchObject({ name: "Motivos de visita y reclamos", version: 7 });
});

it.each([
  [catalogManager, 0],
  [formsMember(["formcatalogs.read", "formcatalogs.manage", "forms.manage"], ["forms"]), 1],
] as const)("crear una carpeta desde el editor pide además «Administrar formularios»", async (me, creates) => {
  const { user } = mountForms(me, path);
  const dialog = await openFolders(user);
  await dialog.findByRole("checkbox", { name: "Área 01" });
  expect(dialog.queryAllByRole("button", { name: "Nueva carpeta" })).toHaveLength(creates);
});

it.each([
  ["quien solo consulta", formsMember(["formcatalogs.read"], ["forms"]), { canManage: false }],
  ["una propuesta sin aprobar", catalogManager, { isActive: false, isProposal: true }],
] as const)("%s no la ofrece", async (_case, me, extra) => {
  detail = { ...detail, ...extra };
  const { user } = mountForms(me, path);
  await screen.findByRole("heading", { level: 1, name: "Motivos de visita" });
  const more = screen.queryByRole("button", { name: "Acciones de Motivos de visita" });
  if (more) {
    more.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("menu");
  }
  expect(screen.queryByRole("menuitem", { name: "Carpetas…" })).not.toBeInTheDocument();
});
