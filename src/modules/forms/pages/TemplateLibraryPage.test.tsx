import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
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

it("agrupa las plantillas, nombra sus datos y conserva el uso propio al abrirla", async () => {
  serveLibrary();
  const { user, container } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
  expect(await screen.findByRole("heading", { name: "Ventas" })).toBeVisible();
  expect(screen.getByText("«Visita de noviembre» y 1 más")).toBeVisible();
  expect(screen.getByText("Para quién es")).toBeVisible();
  expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole("link", { name: item.name }));
  expect(await screen.findByRole("heading", { name: "Reglas de ejemplo" })).toBeVisible();
  expect(screen.getByText("Sugerido: Supervisor")).toBeVisible();
  expect(screen.getByText("Observaciones", { selector: "strong" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Usar esta plantilla" })).toHaveAttribute("aria-disabled", "true");
  expect(await axe(container)).toHaveNoViolations();
});

it("vuelve a pedir la búsqueda y permite limpiarla cuando ninguna plantilla coincide", async () => {
  serveLibrary();
  const { user } = mountForms(formsMember(["forms.manage"], ["forms"]), libraryPath);
  await screen.findByRole("link", { name: item.name });
  await user.type(screen.getByRole("searchbox", { name: "Buscar plantilla" }), "inspección");
  expect(await screen.findByText("Ninguna plantilla coincide con «inspección».")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Limpiar la búsqueda" }));
  expect(await screen.findByRole("link", { name: item.name })).toBeVisible();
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
  await user.click(await screen.findByRole("link", { name: item.name }));
  await user.click(await screen.findByRole("button", { name: "Usar esta plantilla" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Usar «Visita a cliente»" }));
  await user.click(await dialog.findByRole("button", { name: "Crear el formulario" }));
  expect(await dialog.findByText("Esta plantilla ya no está en la biblioteca.")).toBeVisible();
  await user.click(dialog.getByRole("link", { name: "Volver a la biblioteca" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(libraryPath));
  expect(await screen.findByText("Todavía no hay plantillas.")).toBeVisible();
  expect(screen.queryByRole("link", { name: item.name })).not.toBeInTheDocument();
});
