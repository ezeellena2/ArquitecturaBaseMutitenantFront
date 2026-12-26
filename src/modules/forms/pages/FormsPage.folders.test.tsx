import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormSummaryResponse } from "../api/types";
import { serveFolderOptions } from "../test/folders";
import { formsMember, mountForms } from "../test/support";

// El filtro «Carpeta» en los cuatro listados de Formularios. Llega por la dirección o por el historial, así que la carpeta puede no estar
// entre las primeras, haberse borrado o ser de otra organización.
const listPath = "/org/formularios";
const base = "/api/organization/forms";

/** Las cuatro listas de «Formularios», según lo que puede hacer cada persona. */
const views = [
  ["ve los formularios", ["forms.read"], base],
  ["solo ve respuestas", ["formrecords.read"], `${base}/overview`],
  ["solo carga", ["formrecords.create"], `${base}/entry`],
  ["solo aprueba", ["formapprovals.decide"], `${base}/pending`],
] as const;

const form: FormSummaryResponse = {
  id: "f-pedido", name: "Pedido de materiales", prefix: "PED", audience: "Employees", status: "Published", questionCount: 5,
  updatedAtUtc: "2026-12-10T12:15:00Z", activeVersionNumber: 1, publishedAtUtc: "2026-12-10T12:15:00Z", publication: null, hasRecords: false,
};
const row = { ...form, pending: 1, recordCount: 3, ownCount: 1, canLoad: true };

/** Una lista de 45 filas; con una carpeta puesta, `inFolder`. */
function serveList(path: string, inFolder: number) {
  const reads: URL[] = [];
  server.use(
    http.get(path, ({ request }) => {
      const url = new URL(request.url);
      reads.push(url);
      const totalCount = url.searchParams.has("folderId") || url.searchParams.has("withoutFolder") ? inFolder : 45;
      const page = Number(url.searchParams.get("page")), pageSize = Number(url.searchParams.get("pageSize"));
      return HttpResponse.json({ items: totalCount ? [row] : [], page, pageSize, totalCount, totalPages: Math.ceil(totalCount / pageSize),
        hasPrevious: page > 1, hasNext: page * pageSize < totalCount });
    }),
    http.get(`${base}/filter-counts`, () => HttpResponse.json({ all: 45, deactivated: 0 })),
  );
  return reads;
}

const queries = (reads: readonly URL[]) => reads.map((url) => Object.fromEntries(url.searchParams));
const last = (reads: readonly URL[]) => queries(reads).at(-1);
/** Lo último que pidió con una carpeta: la cuenta de la banda se pide aparte, sin ella. */
const lastFiltered = (reads: readonly URL[]) => queries(reads).findLast((query) => "folderId" in query);
const openFilter = async (user: ReturnType<typeof mountForms>["user"], name: string) => {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("listbox", { name: "Carpeta" });
};

beforeAll(async () => { await import("./FormsPage"); });
beforeEach(() => server.use(http.post(`${base}/documents/facets`, () => HttpResponse.json({ total: 0, states: [], forms: [], companies: [] }))));

describe("Formularios: el filtro «Carpeta» (CM3)", () => {
  it.each(views)("a quien %s le nombra la carpeta de la dirección aunque no esté entre las primeras, y «Todas» la saca", async (_who, permissions, path) => {
    const lists = serveList(path, 25);
    const folders = serveFolderOptions();
    const { user, router } = mountForms(formsMember(permissions, ["forms"]), `${listPath}?folder=f-visitas&page=2&pageSize=20`);
    expect(await screen.findByRole("button", { name: "Ventas / Visitas" })).toBeVisible();
    expect(lastFiltered(lists)).toMatchObject({ folderId: "f-visitas", page: "2", pageSize: "20" });
    // Sin abrir el filtro solo se lee la carpeta aplicada.
    expect(folders.map((url) => url.search)).toEqual(["?ids=f-visitas&pageSize=100"]);

    const options = await openFilter(user, "Ventas / Visitas");
    await within(options).findByRole("option", { name: "Área 01" });
    expect(last(folders)).toMatchObject({ scope: "forms", page: "1" });
    expect(within(options).getAllByRole("option", { selected: true }).map((option) => option.textContent)).toEqual(["Ventas / Visitas"]);
    await user.click(within(options).getByRole("option", { name: "Todas" }));
    await waitFor(() => expect(router.state.location.search).toBe("?pageSize=20"));
    await waitFor(() => expect(last(lists)).toMatchObject({ page: "1", pageSize: "20" }));
    expect(last(lists)).not.toHaveProperty("folderId");
    expect(screen.getByRole("button", { name: "Carpeta" })).toBeVisible();
  });

  it.each([
    ["solo ve respuestas", ["formrecords.read"], `${base}/overview`],
    ["solo carga", ["formrecords.create"], `${base}/entry`],
  ] as const)("a quien %s la banda le sigue contando todo el estado, no la carpeta", async (_who, permissions, path) => {
    const lists = serveList(path, 2);
    serveFolderOptions();
    const { user } = mountForms(formsMember(permissions, ["forms"]), listPath);
    expect(await screen.findByText("45 activos")).toBeVisible();
    await user.click(await within(await openFilter(user, "Carpeta")).findByRole("option", { name: "Área 01" }));
    await waitFor(() => expect(lastFiltered(lists)).toMatchObject({ folderId: "f-area-1", page: "1" }));
    expect(await screen.findByText("1–2 de 2")).toBeVisible();
    expect(screen.getByText("45 activos")).toBeVisible();
  });

  it.each([false, true])("una carpeta borrada o de otra organización se dice «no disponible» y se puede sacar (teléfono %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    try {
      serveList(base, 0);
      serveFolderOptions();
      const { user, router } = mountForms(formsMember(["forms.read"], ["forms"]), `${listPath}?folder=f-ajena`);
      expect(await screen.findByText("Ningún formulario coincide con los filtros.")).toBeVisible();
      if (phone) {
        await user.click(screen.getByRole("button", { name: "Filtros de formularios" }));
        await user.click(await screen.findByRole("button", { name: "Carpeta Carpeta no disponible" }));
      } else {
        await user.click(await screen.findByRole("button", { name: "Carpeta no disponible" }));
      }
      const options = await screen.findByRole("listbox", { name: "Carpeta" });
      expect(within(options).getByRole("option", { name: "Todas" })).toHaveAttribute("aria-selected", "false");
      expect(within(options).getByRole("option", { name: "Carpeta no disponible" })).toHaveAttribute("aria-selected", "true");
      await user.click(within(options).getByRole("option", { name: "Todas" }));
      await waitFor(() => expect(router.state.location.search).toBe(""));
    } finally { restore?.(); }
  });

  it("si no se pueden leer las carpetas la lista sigue filtrada, el filtro lo dice y «Reintentar» trae el nombre", async () => {
    serveList(base, 1);
    server.use(http.get(`${base}/folders/options`, () => HttpResponse.json({ status: 500 }, { status: 500 })));
    const { user } = mountForms(formsMember(["forms.read"], ["forms"]), `${listPath}?folder=f-ventas`);
    expect(await screen.findByRole("button", { name: form.name })).toBeVisible();
    const options = await openFilter(user, "Carpeta elegida");
    expect(await screen.findByText("No pudimos traer las opciones.")).toBeVisible();
    expect(within(options).getAllByRole("option", { selected: true }).map((option) => option.textContent)).toEqual(["Carpeta elegida"]);

    serveFolderOptions();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await within(options).findByRole("option", { name: "Ventas" })).toHaveAttribute("aria-selected", "true");
    expect(within(options).getByRole("option", { name: "Sin carpeta" })).toBeVisible();
  });

  it("«Sin carpeta» filtra por su cuenta y no aparece entre lo que se busca", async () => {
    const lists = serveList(base, 1);
    serveFolderOptions();
    const { user, router } = mountForms(formsMember(["forms.read"], ["forms"]), listPath);
    await user.click(await within(await openFilter(user, "Carpeta")).findByRole("option", { name: "Sin carpeta" }));
    await waitFor(() => expect(last(lists)).toMatchObject({ withoutFolder: "true" }));
    expect(router.state.location.search).toBe("?folder=none");

    await openFilter(user, "Sin carpeta");
    await user.type(screen.getByRole("combobox", { name: "Buscar en Carpeta" }), "zzz");
    expect(await screen.findByText("Ninguna opción coincide con «zzz».")).toBeVisible();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("al volver y avanzar por el historial la carpeta sigue puesta y con su nombre", async () => {
    const lists = serveList(base, 1);
    serveFolderOptions();
    const { user, router } = mountForms(formsMember(["forms.read"], ["forms"]), listPath);
    await openFilter(user, "Carpeta");
    await user.click(screen.getByRole("combobox", { name: "Buscar en Carpeta" }));
    await user.paste("venta");
    await user.click(await screen.findByRole("option", { name: "Ventas" }));
    expect(await screen.findByRole("button", { name: "Ventas" })).toBeVisible();
    await act(() => router.navigate("/org"));
    await waitFor(() => expect(screen.queryByRole("searchbox", { name: "Buscar formulario" })).not.toBeInTheDocument());
    await act(() => router.navigate(-1));
    expect(await screen.findByRole("button", { name: "Ventas" })).toBeVisible();
    expect(lastFiltered(lists)).toMatchObject({ folderId: "f-ventas", page: "1" });
    await act(() => router.navigate(1));
    await act(() => router.navigate(-1));
    expect(await screen.findByRole("button", { name: "Ventas" })).toBeVisible();
  });
});

it("los chips dicen enteros los nombres largos y describen la fila", async () => {
  const long = "Seguimiento de clientes del corredor industrial de San Martín y localidades vecinas";
  server.use(
    http.get(base, () => HttpResponse.json({ page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false, items: [{
      ...form, folderCount: 5, folders: [
        { id: "f-1", name: "Compras", icon: "🛒", parentName: null },
        { id: "f-2", name: long, icon: "💼", parentName: "Ventas" },
        { id: "f-3", name: "Obras", icon: "🏗️", parentName: null },
      ],
    }] })),
    http.get(`${base}/filter-counts`, () => HttpResponse.json({ all: 1, deactivated: 0 })),
  );
  const { container } = mountForms(formsMember(["forms.read"], ["forms"]), listPath);
  const name = await screen.findByRole("button", { name: form.name });
  expect(screen.getByText(`Ventas / ${long}`)).toBeVisible();
  expect(screen.getByText("+2")).toBeVisible();
  expect(name).toHaveAccessibleDescription(expect.stringContaining(`Ventas / ${long}`));
  expect(await axe(container)).toHaveNoViolations();
});
