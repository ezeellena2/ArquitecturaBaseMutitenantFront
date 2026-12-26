import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import type { FormCatalogRow } from "../api/types";
import { serveFolderOptions } from "../test/folders";
import { formsMember, mountForms } from "../test/support";

// El filtro «Carpeta» y «Carpetas…» en Catálogos: se llega desde el panel, y la carpeta puede haberse borrado.
const listPath = "/org/formularios/catalogos";
const base = "/api/organization/forms/catalogs";
const catalog: FormCatalogRow = { id: "c-motivos", name: "Motivos de visita", source: "Manual", valueType: "Text", optionsCount: 4, isActive: true, usable: true,
  usedByCount: null, folderCount: 1, folders: [{ id: "f-ventas", name: "Ventas", icon: "💼", parentName: null }] };

/** Una lista de 25 catálogos; con una carpeta puesta, `inFolder`. */
function serveCatalogs(inFolder = 25) {
  const reads: URL[] = [];
  server.use(
    http.get(base, ({ request }) => {
      const url = new URL(request.url);
      reads.push(url);
      const totalCount = url.searchParams.has("folderId") ? inFolder : 25;
      const page = Number(url.searchParams.get("page")), pageSize = Number(url.searchParams.get("pageSize"));
      return HttpResponse.json({ items: totalCount ? [catalog] : [], page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize),
        hasPrevious: page > 1, hasNext: page * pageSize < totalCount });
    }),
    http.get(`${base}/filter-counts`, () => HttpResponse.json({ all: 25, active: 25 })),
  );
  return reads;
}
const last = (reads: readonly URL[]) => Object.fromEntries(reads.at(-1)!.searchParams);

beforeAll(async () => { await import("./CatalogsPage"); });

describe("Catálogos: el filtro «Carpeta» (V4A-Catalogos, «Desde Ventas»)", () => {
  it("desde el enlace del panel nombra la carpeta, pide las que tienen catálogos y «Todas» la saca", async () => {
    const lists = serveCatalogs();
    const folders = serveFolderOptions();
    const { user, router } = mountForms(formsMember(["formcatalogs.read"], ["forms"]), `${listPath}?folder=f-ventas&page=2&pageSize=20`);
    await user.click(await screen.findByRole("button", { name: "Ventas" }));
    expect(last(lists)).toMatchObject({ folderId: "f-ventas", page: "2", pageSize: "20" });
    const options = await screen.findByRole("listbox", { name: "Carpeta" });
    await within(options).findByRole("option", { name: "Área 01" });
    expect(last(folders)).toMatchObject({ scope: "catalogs" });
    expect(within(options).getAllByRole("option", { selected: true }).map((option) => option.textContent)).toEqual(["Ventas"]);
    await user.click(within(options).getByRole("option", { name: "Todas" }));
    await waitFor(() => expect(router.state.location.search).toBe("?pageSize=20"));
    await waitFor(() => expect(last(lists)).not.toHaveProperty("folderId"));
  });

  it("con una carpeta que ya no existe dice por qué está vacía y «Limpiar filtros» vuelve a mostrar los catálogos", async () => {
    serveCatalogs(0);
    serveFolderOptions();
    const { user } = mountForms(formsMember(["formcatalogs.read"], ["forms"]), `${listPath}?folder=f-borrada`);
    expect(await screen.findByText("Ningún catálogo coincide con los filtros.")).toBeVisible();
    expect(await screen.findByRole("button", { name: "Carpeta no disponible" })).toBeVisible();
    await user.click(screen.getAllByRole("button", { name: "Limpiar filtros" })[0]!);
    expect(await screen.findByRole("button", { name: catalog.name })).toBeVisible();
    expect(screen.getByRole("button", { name: "Carpeta" })).toBeVisible();
  });
});

describe("Catálogos: «Carpetas…» en la fila", () => {
  it.each([
    ["solo administra catálogos", ["formcatalogs.read", "formcatalogs.manage"], false],
    ["también administra formularios", ["formcatalogs.read", "formcatalogs.manage", "forms.manage"], true],
  ] as const)("quien %s asigna; crear una carpeta pide «Administrar formularios»", async (_who, permissions, canCreate) => {
    serveCatalogs();
    serveFolderOptions();
    server.use(http.get(`${base}/c-motivos/folders`, () => HttpResponse.json({ revision: "rev-1", folderIds: ["f-ventas"], version: 1 })));
    const { user } = mountForms(formsMember(permissions, ["forms"]), listPath);
    const more = await screen.findByRole("button", { name: `Acciones de ${catalog.name}` });
    more.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Carpetas…" }));
    const dialog = await screen.findByRole("dialog", { name: `Carpetas de «${catalog.name}»` });
    await within(dialog).findByRole("checkbox", { name: "Área 01" });
    expect(within(dialog).queryAllByRole("button", { name: "Nueva carpeta" })).toHaveLength(canCreate ? 1 : 0);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(more).toHaveFocus());
  });

  it("quien solo consulta no la tiene", async () => {
    serveCatalogs();
    const { container } = mountForms(formsMember(["formcatalogs.read"], ["forms"]), listPath);
    expect(await screen.findByRole("button", { name: catalog.name })).toBeVisible();
    expect(screen.queryByRole("button", { name: `Acciones de ${catalog.name}` })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
