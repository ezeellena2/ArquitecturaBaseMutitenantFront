import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type { FormLibraryDetail, FormLibraryItem } from "../api/templates";
import { formsMember, mountForms } from "../test/support";

const libraryPath = "/org/formularios/biblioteca";
const api = "/api/organization/forms/templates";
const item: FormLibraryItem = { id: "visita", name: "Visita a cliente", description: "Registrá el resultado de la visita.",
  audience: "Employees", category: { id: "ventas", name: "Ventas" }, questionCount: 1, catalogCount: 1,
  usedIn: { id: "copia", name: "Visita de noviembre", count: 2 } };
const detail: FormLibraryDetail = { id: item.id, name: item.name, description: item.description, audience: item.audience,
  category: item.category, usedIn: item.usedIn, suggestedPrefix: "VIS", submitLabel: "Enviar", versionNumber: 1,
  hasPdfDesign: false, titles: [], questions: [{ type: "ShortText", fieldId: "dato", label: "Observaciones", required: true }],
  catalogs: [{ catalogRef: "motivos", name: "Motivos", source: "Manual", valueType: "Text", fields: [], items: [] }],
  rules: [{ event: "Received", conditions: [], actions: [{ kind: "NotifyRole", roleHint: "Supervisor", text: "Se recibió {dato}." }] }] };

function serveLibrary() {
  server.use(
    http.get(api, ({ request }) => {
      const search = [...new URL(request.url).searchParams].find(([key]) => key.toLowerCase() === "search")?.[1];
      const items = search ? [] : [item];
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }),
    http.get(`${api}/${item.id}`, () => HttpResponse.json(detail)),
    http.get(`${api}/${item.id}/use-proposal`, () => HttpResponse.json({ name: item.name, prefix: "VIS2" })),
  );
}

/** Abre el ⋮ de la plantilla con el teclado. */
async function openMenu(user: ReturnType<typeof mountForms>["user"]) {
  (await screen.findByRole("button", { name: `Acciones de ${item.name}` })).focus();
  await user.keyboard("{Enter}");
  return screen.findAllByRole("menuitem");
}

it.each([false, true])("muestra plantilla y categoría, y la ficha breve lleva a la plantilla; al volver, el foco sigue en su fila (teléfono %s)", async (phone) => {
  const restore = phone ? asPhone() : undefined;
  try {
    serveLibrary();
    const { user, router, container } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath + "?search=");
    const name = await screen.findByRole("button", { name: item.name });
    expect(within(name.closest<HTMLElement>(phone ? "li" : "tr")!).getByText("Ventas")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(name);
    const card = within(await screen.findByRole("dialog", { name: "La plantilla" }));
    expect(await card.findByText("«Visita de noviembre» y 1 más")).toBeVisible();
    expect(card.getByText("Empleados")).toBeVisible();
    expect(card.getByText("Registrá el resultado de la visita.")).toBeVisible();
    await user.click(card.getByRole("link", { name: "Ver plantilla" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${libraryPath}/${item.id}`));
    await user.click(await screen.findByRole("tab", { name: "Preguntas" }));
    await user.click(screen.getByRole("link", { name: phone ? /Volver/ : "Volver a la biblioteca" }));
    await waitFor(() => expect(screen.getByRole("button", { name: item.name })).toHaveFocus());
  } finally { restore?.(); }
});

it("en el teléfono, si la biblioteca no carga no queda una banda vacía", async () => {
  const restore = asPhone();
  try {
    server.use(http.get(api, () => HttpResponse.json({ status: 500, title: "Error" }, { status: 500 })));
    const { container } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
    expect(container.querySelector("[data-slot=page-cover]")).toBeNull();
  } finally { restore(); }
});

it("filtra por categoría en el servidor, la conserva en la dirección y permite limpiarla", async () => {
  serveLibrary();
  const asked: (string | null)[] = [];
  const categories = vi.fn();
  server.use(
    http.get(api, ({ request }) => {
      const category = new URL(request.url).searchParams.get("CategoryId");
      asked.push(category);
      const items = category === "compras" ? [] : [item];
      return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
    }),
    http.get("/api/organization/forms/template-categories", () => {
      categories();
      return HttpResponse.json({ items: [{ id: "ventas", name: "Ventas", position: 1 }, { id: "compras", name: "Compras", position: 2 }],
        page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false });
    }),
  );
  const { user, router } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
  await screen.findByRole("button", { name: item.name });
  expect(categories).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Categoría" }));
  await user.click(await screen.findByRole("option", { name: "Compras" }));
  expect(await screen.findByText("Ninguna plantilla coincide con los filtros.")).toBeVisible();
  expect(asked).toEqual([null, "compras"]);
  expect(router.state.location.search).toBe("?category=compras");
  await user.click(screen.getAllByRole("button", { name: "Limpiar filtros" }).at(-1)!);
  expect(await screen.findByRole("button", { name: item.name })).toBeVisible();
  expect(router.state.location.search).toBe("");
});

it("usa la plantilla desde el ⋮ y devuelve el foco al cerrar", async () => {
  serveLibrary();
  const { user } = mountForms(formsMember(["forms.manage", "formcatalogs.manage"], ["forms"]), libraryPath);
  expect((await openMenu(user)).map((option) => option.textContent)).toEqual(["Ver detalle", "Ver plantilla", "Usar esta plantilla"]);
  await user.click(screen.getByRole("menuitem", { name: "Usar esta plantilla" }));
  await screen.findByRole("dialog", { name: "Usar «Visita a cliente»" });
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.getByRole("button", { name: `Acciones de ${item.name}` })).toHaveFocus());
});

it("sin administrar catálogos explica por qué no se puede usar una que los trae", async () => {
  serveLibrary();
  const { user } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
  await openMenu(user);
  const use = screen.getByRole("menuitem", { name: "Usar esta plantilla" });
  expect(use).toHaveAttribute("aria-disabled", "true");
  expect(use).toHaveAccessibleDescription("Para usar esta plantilla necesitás administrar catálogos.");
});

it("si la plantilla se retiró, usarla desde la lista lo avisa y vuelve a leer la biblioteca", async () => {
  serveLibrary();
  server.use(http.get(`${api}/${item.id}`, () => {
    server.use(http.get(api, () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false })));
    return HttpResponse.json({ code: "Forms.Template.NotFound" }, { status: 404 });
  }));
  const { user } = mountForms(formsMember(["forms.manage", "formcatalogs.manage"], ["forms"]), libraryPath);
  await openMenu(user);
  await user.click(screen.getByRole("menuitem", { name: "Usar esta plantilla" }));
  expect(await screen.findByText("Esta plantilla ya no está en la biblioteca.")).toBeVisible();
  expect(await screen.findByText("Todavía no hay plantillas.")).toBeVisible();
});

it("vuelve a pedir la búsqueda y permite limpiarla cuando ninguna plantilla coincide", async () => {
  serveLibrary();
  const { user } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
  await screen.findByRole("button", { name: item.name });
  await user.type(screen.getByRole("searchbox", { name: "Buscar plantilla" }), "inspección");
  expect(await screen.findByText("Ninguna plantilla coincide con «inspección».")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Limpiar la búsqueda" }));
  expect(await screen.findByRole("button", { name: item.name })).toBeVisible();
});

it("mantiene el prefijo propuesto y la clave del mismo intento al reintentar una copia", async () => {
  serveLibrary();
  const writes: { body: unknown; key: string | null }[] = [];
  server.use(http.post(`${api}/${item.id}/use`, async ({ request }) => {
    writes.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
    if (writes.length === 1) return HttpResponse.json({}, { status: 503 });
    return HttpResponse.json({ id: "form-nuevo" }, { status: 201 });
  }), http.get("/api/organization/forms/form-nuevo", () => new HttpResponse(null, { status: 404 })));
  const { user, router } = mountForms(formsMember(["forms.manage", "forms.read", "formcatalogs.manage"], ["forms"]), `${libraryPath}/${item.id}`);
  await user.click(await screen.findByRole("button", { name: "Usar esta plantilla" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Usar «Visita a cliente»" }));
  expect(await dialog.findByRole("textbox", { name: /Prefijo de numeración/u })).toHaveValue("VIS2");
  await user.click(dialog.getByRole("button", { name: "Crear el formulario" }));
  expect(await dialog.findByText("Algo salió mal. Probá de nuevo en un rato.")).toBeVisible();
  await user.click(dialog.getByRole("button", { name: "Crear el formulario" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/org/formularios/form-nuevo"));
  expect(writes).toEqual([{ body: { name: item.name, prefix: "VIS2" }, key: expect.any(String) }, writes[0]]);
});

it("avisa y vuelve a la biblioteca si se retira durante la copia", async () => {
  serveLibrary();
  let retired = false;
  server.use(
    http.get(api, () => HttpResponse.json({ items: retired ? [] : [item], page: 1, pageSize: 10, totalCount: retired ? 0 : 1,
      totalPages: 1, hasPrevious: false, hasNext: false })),
    http.post(`${api}/${item.id}/use`, () => {
      retired = true;
      return HttpResponse.json({ code: "Forms.Template.NotFound" }, { status: 404 });
    }),
  );
  const { user, router } = mountForms(formsMember(["forms.manage", "formcatalogs.manage"], ["forms"]), libraryPath);
  await user.click(await screen.findByRole("button", { name: item.name }));
  await user.click(await screen.findByRole("link", { name: "Ver plantilla" }));
  await user.click(await screen.findByRole("button", { name: "Usar esta plantilla" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Usar «Visita a cliente»" }));
  await user.click(await dialog.findByRole("button", { name: "Crear el formulario" }));
  expect(await dialog.findByText("Esta plantilla ya no está en la biblioteca.")).toBeVisible();
  await user.click(dialog.getByRole("link", { name: "Volver a la biblioteca" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(libraryPath));
  expect(await screen.findByText("Todavía no hay plantillas.")).toBeVisible();
  expect(screen.queryByRole("button", { name: item.name })).not.toBeInTheDocument();
});
