import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { ApiSchemas } from "@/shared/api/types";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone, cardData } from "@/test/utils/phone";
import type { PlatformTemplate } from "../api/platformTemplates";
import { platformTemplatePermission, platformTemplatePath, platformTemplatePdfPath } from "../platformTemplateRegistration";
import { mountForms } from "../test/support";

const category = { id: "10000000-0000-4000-8000-000000000001", name: "Ventas", position: 1, templateCount: 2, version: 1 };
const id = "20000000-0000-4000-8000-000000000001";
const root = "/api/platform/forms";
const path = root + "/templates/" + id;
const draft: PlatformTemplate = {
  id, state: "Draft", category, hasUnpublishedChanges: true, usedByCount: 0, version: 7,
  draft: { name: "Visita", description: "Datos de la visita", suggestedPrefix: "VIS", submitLabel: "Enviar", audience: "Employees",
    format: 1, rules: [], catalogs: [], titles: [], questions: [] },
};
const operator = { ...platformOperator, effectivePermissions: { ...platformOperator.effectivePermissions,
  platform: [...platformOperator.effectivePermissions.platform, platformTemplatePermission] } };
const page = <T,>(items: T[]) => ({ items, totalCount: items.length, page: 1, pageSize: 20, hasNext: false, hasPrevious: false });

it("abre la Biblioteca desde los permisos de Plataforma y filtra sin pedir opciones de categorías al entrar", async () => {
  const requests: URL[] = [];
  const categories: string[] = [];
  server.use(
    http.get(root + "/templates", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json(page(url.searchParams.get("state") === "draft" ? [] : [
        { id, name: "Visita", category, state: "Published", usedByCount: 2, lastPublishedAtUtc: "2026-12-12T13:10:00Z" },
      ]));
    }),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 1, draft: 0, published: 1, retired: 0 })),
    http.get(root + "/template-categories", ({ request }) => { categories.push(request.url); return HttpResponse.json(page([category])); }),
  );
  const { user, container } = mountForms(operator, "/plataforma/formularios");
  expect(await screen.findByRole("heading", { name: "Biblioteca de formularios" })).toBeVisible();
  expect(await screen.findByRole("button", { name: "Visita" })).toBeVisible();
  expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Plantilla↑", "Estado", "Acciones"]);
  expect(requests[0].searchParams.get("sort")).toBe("name");
  expect(categories).toEqual([]);
  const state = within(screen.getByRole("search")).getByRole("button", { name: "Estado", expanded: false });
  await user.click(state);
  const option = await screen.findByText("Borradores", { exact: true });
  await user.click(option);
  await waitFor(() => expect(requests.at(-1)?.searchParams.get("state")).toBe("draft"));
  expect(await screen.findByText("Ninguna plantilla coincide con los filtros.")).toBeVisible();
  expect(await axe(container)).toHaveNoViolations();
});

it("crea el borrador con la categoría elegida y una clave de idempotencia", async () => {
  const writes: { body: unknown; key: string | null }[] = [];
  server.use(
    http.get(root + "/templates", () => HttpResponse.json(page([]))),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 0, draft: 0, published: 0, retired: 0 })),
    http.get(root + "/template-categories", () => HttpResponse.json(page([category]))),
    http.post(root + "/templates", async ({ request }) => {
      writes.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
      return HttpResponse.json(draft, { status: 201 });
    }),
    http.get(path, () => HttpResponse.json(draft)),
  );
  const { user, router } = mountForms(operator, "/plataforma/formularios");
  await user.click(await screen.findByRole("button", { name: "Nueva plantilla" }));
  const dialog = screen.getByRole("dialog", { name: "Nueva plantilla" });
  await user.click(within(dialog).getByRole("button", { name: "Crear plantilla" }));
  expect(within(dialog).getAllByText("Completá este dato.")).toHaveLength(2);
  await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Visita");
  await user.click(within(dialog).getByRole("button", { name: /Categoría/u }));
  await user.click(await screen.findByRole("option", { name: "Ventas" }));
  await user.click(within(dialog).getByRole("button", { name: "Crear plantilla" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(platformTemplatePath(id)));
  expect(writes).toEqual([{ key: expect.stringMatching(/^[0-9a-f-]{36}$/iu), body: { name: "Visita", categoryId: category.id } }]);
});

it("si al renombrarla la categoría deja de cumplir la búsqueda, el foco queda en la pantalla", async () => {
  let name = "Ventas";
  server.use(
    http.get(root + "/template-categories", ({ request }) => HttpResponse.json(
      page([{ ...category, name }].filter((item) => item.name.includes(new URL(request.url).searchParams.get("search") ?? ""))))),
    http.put(root + "/template-categories/:id", async ({ request }) => {
      name = (await request.json() as { name: string }).name;
      return HttpResponse.json({ version: 2 });
    }),
  );
  const { user } = mountForms(operator, "/plataforma/formularios/categorias?search=Ven");
  const row = await screen.findByRole("button", { name: "Ventas" });
  await user.click(row);
  await screen.findByRole("dialog", { name: "Detalle de la categoría" });
  await user.keyboard("{Escape}");
  await waitFor(() => expect(row).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Acciones de Ventas" }));
  await user.click(await screen.findByRole("menuitem", { name: "Editar Ventas" }));
  const dialog = await screen.findByRole("dialog", { name: "Editar Ventas" });
  const input = within(dialog).getByRole("textbox", { name: "Nombre" });
  await user.clear(input);
  await user.type(input, "Compras");
  await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Nombre nuevo");
  await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(screen.getByRole("searchbox")).toHaveFocus());
});

it("un catálogo de la plantilla titula sus campos y vuelve a la biblioteca con lo buscado", async () => {
  const catalogRef = "30000000-0000-4000-8000-000000000001";
  server.use(
    http.get(root + "/templates", () => HttpResponse.json(page([{ id, name: "Visita", category, state: "Draft", usedByCount: 0, lastPublishedAtUtc: null }]))),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 1, draft: 1, published: 0, retired: 0 })),
    http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, catalogs: [
      { catalogRef, name: "Zonas", source: "Manual", valueType: "Text", fields: [], items: [] }] } })),
  );
  const { user, router } = mountForms(operator, "/plataforma/formularios?sort=-name");
  await user.click(await screen.findByRole("button", { name: "Visita" }));
  await user.click(await within(await screen.findByRole("dialog", { name: "Detalle de la plantilla" })).findByRole("link", { name: "Abrir plantilla" }));
  await user.click(await screen.findByRole("tab", { name: "Catálogos" }));
  await user.click(await screen.findByRole("link", { name: "Zonas" }));
  expect(await screen.findByRole("heading", { name: "Campos" })).toBeVisible();
  expect(document.body).not.toHaveTextContent("{{name}}");
  await user.click(screen.getByTitle("Volver a la plantilla"));
  await waitFor(() => expect(router.state.location.pathname).toBe(platformTemplatePath(id)));
  await user.click(await screen.findByTitle("Biblioteca"));
  await waitFor(() => expect(router.state.location.search).toBe("?sort=-name"));
  await waitFor(() => expect(screen.getByRole("button", { name: "Visita" })).toHaveFocus());
});

it("mantiene deshabilitado publicar cuando la comprobación del borrador devuelve problemas", async () => {
  let writes = 0;
  server.use(
    http.get(path, () => HttpResponse.json(draft)),
    http.get(path + "/versions", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post(path + "/publication-checks", () => HttpResponse.json({
      canPublish: false, nextVersionNumber: 1, draftSavedAtUtc: "2026-12-12T13:10:00Z", changes: [],
      issues: [{ path: "questions", code: "Forms.Template.Invalid" }],
    } satisfies ApiSchemas["FormTemplatePublicationCheckResponse"])),
    http.post(path + "/publish", () => { writes += 1; return HttpResponse.json({ versionNumber: 1, version: 8 }); }),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("button", { name: "Publicar" }));
  const dialog = await screen.findByRole("dialog", { name: "Publicar" });
  expect(await within(dialog).findByText("Problemas")).toBeVisible();
  await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Catálogo de visitas");
  const publish = within(dialog).getByRole("button", { name: "Publicar versión 1" });
  expect(publish).toHaveAttribute("aria-disabled", "true");
  await user.click(publish);
  expect(writes).toBe(0);
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Publicar" })).toHaveFocus());
});

it("la consulta de una plantilla muestra lo que salió de la fila y lleva a la ficha", async () => {
  server.use(
    http.get(root + "/templates", () => HttpResponse.json(page([
      { id, name: "Visita", category, state: "Draft", usedByCount: 0, lastPublishedAtUtc: null },
    ]))),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 1, draft: 1, published: 0, retired: 0 })),
    http.get(path, () => HttpResponse.json(draft)),
  );
  const { user, router } = mountForms(operator, "/plataforma/formularios?sort=-name");
  const row = await screen.findByRole("button", { name: "Visita" });
  await user.click(row);
  const detail = await screen.findByRole("dialog", { name: "Detalle de la plantilla" });
  expect(await within(detail).findByText("Ventas")).toBeVisible();
  expect(within(detail).getByText("La usaron").nextElementSibling).toHaveTextContent("0");
  expect(within(detail).getByText("Todavía no se publicó.")).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(row).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Acciones de Visita" }));
  await user.click(await screen.findByRole("menuitem", { name: "Abrir plantilla" }));
  await waitFor(() => expect(router.state.location.pathname).toBe(platformTemplatePath(id)));
  await user.click(await screen.findByTitle("Biblioteca"));
  await waitFor(() => expect(router.state.location.search).toBe("?sort=-name"));
  await waitFor(() => expect(screen.getByRole("button", { name: "Visita" })).toHaveFocus());
});

it("pasa de Plantillas a Categorías con el foco en la pestaña", async () => {
  server.use(
    http.get(root + "/templates", () => HttpResponse.json(page([]))),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 0, draft: 0, published: 0, retired: 0 })),
    http.get(root + "/template-categories", () => HttpResponse.json(page([category]))),
  );
  const { user, router } = mountForms(operator, "/plataforma/formularios");
  await user.click(await screen.findByRole("tab", { name: "Categorías" }));
  expect(await screen.findByRole("button", { name: "Ventas" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/plataforma/formularios/categorias");
  expect(screen.getByRole("tab", { name: "Categorías" })).toHaveFocus();
});

async function mountPhoneCategories() {
  const writes: { method: string; path: string; body: unknown }[] = [];
  const second = { ...category, id: "10000000-0000-4000-8000-000000000002", name: "Soporte", position: 2, templateCount: 0, version: 3 };
  const record = async (request: Request) => { writes.push({ method: request.method, path: new URL(request.url).pathname, body: await request.json() }); };
  server.use(
    http.get(root + "/template-categories", ({ request }) => HttpResponse.json(
      page([category, second].filter((item) => item !== second || !writes.some(({ method }) => method === "DELETE")).filter(({ name }) => name.includes(new URL(request.url).searchParams.get("search") ?? ""))))),
    http.post(root + "/template-categories", async ({ request }) => { await record(request); return HttpResponse.json(second, { status: 201 }); }),
    http.all(root + "/template-categories/:id", async ({ request }) => { await record(request); return new HttpResponse(null, { status: 204 }); }),
    http.all(root + "/template-categories/:id/:action", async ({ request }) => { await record(request); return new HttpResponse(null, { status: 204 }); }),
  );
  const view = mountForms(operator, "/plataforma/formularios/categorias");
  expect(await screen.findByText("Sin plantillas")).toBeVisible();
  const choose = async (name: string, action: string) => {
    await view.user.click(screen.getByRole("button", { name: "Acciones de " + name }));
    return within(await screen.findByRole("dialog")).findByRole("menuitem", { name: action });
  };
  return { ...view, writes, choose };
}

it("en el teléfono ordena las categorías con el mismo motivo que en escritorio", async () => {
  const restore = asPhone();
  try {
    const { user, container, writes, choose } = await mountPhoneCategories();
    expect(screen.getByText("2 plantillas")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    expect(await choose("Ventas", "Borrar Ventas")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("menuitem", { name: "Subir Ventas" })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");

    await user.click(await choose("Soporte", "Subir Soporte"));
    const move = await screen.findByRole("dialog", { name: "Subir Soporte" });
    await user.click(within(move).getByRole("button", { name: "Guardar" }));
    expect(writes).toEqual([]);
    await user.type(within(move).getByRole("textbox", { name: "Motivo" }), "Va primero");
    await user.click(within(move).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].body).toEqual({ version: 3, reason: "Va primero", direction: "Up" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  } finally {
    restore();
  }
});

it("en el teléfono borra y crea categorías con el mismo motivo que en escritorio", async () => {
  const restore = asPhone();
  try {
    const { user, writes, choose } = await mountPhoneCategories();
    await user.click(await choose("Soporte", "Borrar Soporte"));
    const remove = await screen.findByRole("dialog", { name: "¿Borrar Soporte?" });
    await user.type(within(remove).getByRole("textbox", { name: "Motivo" }), "No se usa");
    await user.click(within(remove).getByRole("button", { name: "Borrar Soporte" }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({ method: "DELETE", body: { version: 3, reason: "No se usa" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Ventas" })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Nueva categoría" }));
    const create = await screen.findByRole("dialog", { name: "Nueva categoría" });
    await user.type(within(create).getByRole("textbox", { name: "Nombre" }), "Compras");
    await user.type(within(create).getByRole("textbox", { name: "Motivo" }), "Área nueva");
    await user.click(within(create).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]).toMatchObject({ method: "POST", body: { name: "Compras", reason: "Área nueva" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  } finally {
    restore();
  }
});

it("la consulta relee la categoría y, con una búsqueda, el menú explica por qué no se cambia el orden", async () => {
  let templateCount = 2;
  server.use(http.get(root + "/template-categories", () => HttpResponse.json(page([{ ...category, templateCount }]))));
  const { user } = mountForms(operator, "/plataforma/formularios/categorias?search=Ven");
  const row = await screen.findByRole("button", { name: "Ventas" });
  templateCount = 5;
  await user.click(row);
  const detail = await screen.findByRole("dialog", { name: "Detalle de la categoría" });
  expect((await within(detail).findByText("Plantillas")).nextElementSibling).toHaveTextContent("5");
  expect(within(detail).queryByText("Orden")).toBeNull();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(row).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Acciones de Ventas" }));
  const down = await screen.findByRole("menuitem", { name: "Bajar Ventas" });
  expect(down).toHaveAttribute("aria-disabled", "true");
  expect(down).toHaveAccessibleDescription("Limpiá la búsqueda para cambiar el orden.");
});

it("al publicar una plantilla incompleta dice qué falta en cada renglón", async () => {
  const incomplete = (issuePath: string) => ({ path: issuePath, code: "Forms.Template.Incomplete" });
  server.use(
    http.get(path, () => HttpResponse.json(draft)),
    http.get(path + "/versions", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post(path + "/publication-checks", () => HttpResponse.json({
      canPublish: false, nextVersionNumber: 1, draftSavedAtUtc: "2026-12-12T13:10:00Z", changes: [],
      issues: ["name", "submitLabel", "suggestedPrefix", "questions", "questions.6.label", "questions.7.options.1.label", "titles.4.text", "titles.5.start"].map(incomplete),
    } satisfies ApiSchemas["FormTemplatePublicationCheckResponse"])),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("button", { name: "Publicar" }));
  const problems = (await screen.findByText("Problemas")).closest("section")!;
  expect(within(problems).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "Nombre: Completá este dato para publicar.",
    "Texto del botón final: Completá este dato para publicar.",
    "Prefijo sugerido: Completá este dato para publicar.",
    "Preguntas: Agregá al menos una pregunta para publicar.",
    "Pregunta 7: Completá este dato para publicar.",
    "Pregunta 8 · Opción 2: Completá este dato para publicar.",
    "Título 5: Completá este dato para publicar.",
    "Título 6: No tiene preguntas debajo.",
  ]);
});

it("V7G-05: en el teléfono publica una sola vez, conserva el motivo si se cancela la identidad y no edita el borrador", async () => {
  const restore = asPhone();
  const reasons: unknown[] = [];
  let published = 0;
  let current = draft;
  server.use(
    http.get(path, () => HttpResponse.json(current)),
    http.get(path + "/versions", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post(path + "/publication-checks", () => HttpResponse.json({
      canPublish: true, nextVersionNumber: 1, draftSavedAtUtc: "2026-12-12T13:10:00Z", changes: [], issues: [],
    } satisfies ApiSchemas["FormTemplatePublicationCheckResponse"])),
    http.post(path + "/publish", async ({ request }) => {
      reasons.push(await request.json());
      if (reasons.length < 3) return HttpResponse.json({ code: "Auth.Platform.ReauthenticationRequired", detail: "Confirmá que sos vos para continuar." }, { status: 403 });
      published += 1;
      current = { ...draft, state: "Published", hasUnpublishedChanges: false, version: 8,
        publishedVersion: { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" } };
      return HttpResponse.json({ versionNumber: 1, version: 8 });
    }),
    http.post("/api/platform/reauthentication", () => HttpResponse.json({ verifiedAtUtc: "2026-12-12T13:10:00Z", recentUntilUtc: "2026-12-12T13:20:00Z" })),
  );
  try {
    const { user } = mountForms(operator, platformTemplatePath(id));
    await user.click(await screen.findByRole("button", { name: "Publicar" }));
    const dialog = await screen.findByRole("dialog", { name: "Publicar" });
    await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Aprobado");
    await user.click(await within(dialog).findByRole("button", { name: "Publicar versión 1" }));
    const identity = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
    expect(within(identity).getByText("Para publicar la plantilla, escribí el código de tu app de autenticación.")).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await user.click(within(identity).getByRole("button", { name: "Cancelar" }));
    const again = await screen.findByRole("dialog", { name: "Publicar" });
    expect(within(again).getByRole("textbox", { name: "Motivo" })).toHaveValue("Aprobado");
    expect(published).toBe(0);
    await user.click(within(again).getByRole("button", { name: "Publicar versión 1" }));
    const proof = await screen.findByRole("dialog", { name: "Confirmá que sos vos" });
    fireEvent.change(within(proof).getByRole("textbox", { name: "Código 1" }), { target: { value: "123456" } });
    await user.click(within(proof).getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(published).toBe(1));
    expect(reasons).toEqual(Array.from({ length: 3 }, () => ({ version: 7, reason: "Aprobado" })));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: "Publicar" })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Plantilla" }));
    expect(screen.getByRole("textbox", { name: "Nombre" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Guardar borrador" })).toBeNull();
  } finally {
    restore();
  }
});

it("retira una plantilla desde el teléfono con su motivo", async () => {
  const restore = asPhone();
  const writes: unknown[] = [];
  const version = { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" };
  server.use(
    http.get(path, () => HttpResponse.json({ ...draft, state: "Published", hasUnpublishedChanges: false, publishedVersion: version })),
    http.get(path + "/versions", () => HttpResponse.json({ items: [], hasMore: false })),
    http.post(path + "/retire", async ({ request }) => { writes.push(await request.json()); return HttpResponse.json({ version: 8 }); }),
  );
  try {
    const { user } = mountForms(operator, platformTemplatePath(id));
    await user.click(await screen.findByRole("button", { name: "Más acciones" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("menuitem", { name: "Retirar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Retirar «Visita»?" });
    await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Quedó vieja");
    await user.click(within(dialog).getByRole("button", { name: "Retirar" }));
    await waitFor(() => expect(writes).toEqual([{ version: 7, reason: "Quedó vieja" }]));
  } finally {
    restore();
  }
});

it("en el teléfono la Biblioteca se consulta y no ofrece crear una plantilla", async () => {
  const restore = asPhone();
  server.use(
    http.get(root + "/templates", () => HttpResponse.json(page([
      { id, name: "Visita", category, state: "Published", usedByCount: 2, lastPublishedAtUtc: "2026-12-12T13:10:00Z" },
    ]))),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 1, draft: 0, published: 1, retired: 0 })),
  );
  try {
    mountForms(operator, "/plataforma/formularios");
    const row = (await screen.findByRole("button", { name: "Visita" })).closest("li")!;
    expect(within(row).getByText("Publicada")).toBeVisible();
    expect(within(row).queryByText("Ventas")).toBeNull();
    expect(screen.queryByRole("button", { name: "Nueva plantilla" })).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

it("publica la primera versión con el motivo y deja visible el historial", async () => {
  const observed: ApiSchemas["PublishFormTemplateHttpRequest"][] = [];
  let current = draft;
  const stored = { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" };
  server.use(
    http.get(path, () => HttpResponse.json(current)),
    http.get(path + "/versions", () => HttpResponse.json({ items: observed.length ? [{ ...stored, reason: "Aprobado" }] : [], hasMore: false })),
    http.post(path + "/publication-checks", () => HttpResponse.json({
      canPublish: true, nextVersionNumber: 1, draftSavedAtUtc: stored.publishedAtUtc, issues: [],
      changes: [{ kind: "added", target: "question", ref: "1", label: "Motivo" }],
    } satisfies ApiSchemas["FormTemplatePublicationCheckResponse"])),
    http.post(path + "/publish", async ({ request }) => {
      observed.push(await request.json() as ApiSchemas["PublishFormTemplateHttpRequest"]);
      current = { ...draft, state: "Published", hasUnpublishedChanges: false, version: 8, publishedVersion: stored };
      return HttpResponse.json({ versionNumber: 1, version: 8 });
    }),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("button", { name: "Publicar" }));
  const dialog = await screen.findByRole("dialog", { name: "Publicar" });
  expect((await within(dialog).findByText("Qué se publica")).closest("section")!.querySelector("li")).toHaveTextContent("Agregada: Motivo");
  await user.click(within(dialog).getByRole("button", { name: "Publicar versión 1" }));
  expect(observed).toEqual([]);
  await user.type(within(dialog).getByRole("textbox", { name: "Motivo" }), "Aprobado");
  await user.click(within(dialog).getByRole("button", { name: "Publicar versión 1" }));
  expect(await screen.findByText("Aprobado")).toBeVisible();
  expect(observed).toEqual([{ version: draft.version, reason: "Aprobado" }]);
});

it("previsualiza el PDF de ejemplo y lo guarda en el mismo borrador con la versión leída", async () => {
  const writes: ApiSchemas["SaveFormTemplateDraftHttpRequest"][] = [];
  server.use(
    http.get(path, () => HttpResponse.json(draft)),
    http.put(path + "/draft", async ({ request }) => {
      writes.push(await request.json() as ApiSchemas["SaveFormTemplateDraftHttpRequest"]);
      return HttpResponse.json({ version: 8 });
    }),
  );
  const { user } = mountForms(operator, platformTemplatePdfPath(id));
  await user.click(await screen.findByRole("button", { name: /Estilo/u }));
  await user.click(screen.getByRole("option", { name: "Moderno" }));
  await user.click(screen.getByRole("button", { name: "Vista previa" }));
  const preview = await screen.findByRole("article", { name: "Vista previa del PDF" });
  expect(within(preview).getByText("Logo")).toBeVisible();
  expect(within(preview).getByText("Nombre de la organización")).toBeVisible();
  expect(writes).toEqual([]);
  await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({ version: 7, categoryId: category.id, draft: { pdfDesign: { name: "Visita", style: "Modern" } } });
});

it("muestra la última reactivación y conserva la fecha de la versión sellada", async () => {
  const publishedAtUtc = "2026-12-12T13:10:00Z";
  const lastPublishedAtUtc = "2026-12-12T17:25:00Z";
  const version = { number: 1, publishedAtUtc, publishedBy: "Operadora" };
  server.use(
    http.get(path, () => HttpResponse.json({ ...draft, state: "Published", publishedVersion: version, lastPublishedAtUtc })),
    http.get(path + "/versions", () => HttpResponse.json({ items: [{ ...version, reason: "Primera publicación" }], hasMore: false })),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("tab", { name: "Publicación" }));
  const label = await screen.findByText("Última publicación");
  await waitFor(() => expect(label.nextElementSibling?.querySelector("time")).toHaveAttribute("datetime", lastPublishedAtUtc));
  const history = (await screen.findByText("Primera publicación")).closest("tr");
  expect(history?.querySelector("time")).toHaveAttribute("datetime", publishedAtUtc);
});

it("muestra la fecha, la operadora y el motivo de cada publicación en el teléfono", async () => {
  const restore = asPhone();
  try {
    const version = { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" };
    server.use(
      http.get(path, () => HttpResponse.json({ ...draft, state: "Published", publishedVersion: version })),
      http.get(path + "/versions", () => HttpResponse.json({ items: [{ ...version, reason: "Primera publicación" }], hasMore: false })),
    );
    const { user } = mountForms(operator, platformTemplatePath(id));
    await user.click(await screen.findByRole("tab", { name: "Publicación" }));
    const entry = (await screen.findByText("Versión 1")).closest("li")!;
    expect(within(entry).getByText("Operadora")).toBeVisible();
    expect(within(entry).getByText("Primera publicación")).toBeVisible();
    expect(entry.querySelector("time")).toHaveAttribute("datetime", version.publishedAtUtc);
    expect(screen.queryByRole("button", { name: "Guardar borrador" })).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

it("conserva lo escrito ante un 409 hasta que la operadora confirma ver lo guardado", async () => {
  let current = draft;
  server.use(
    http.get(path, () => HttpResponse.json(current)),
    http.put(path + "/draft", () => {
      current = { ...draft, version: 8, draft: { ...draft.draft, name: "Visita actualizada" } };
      return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", traceId: "test" },
        { status: 409, headers: { "Content-Type": "application/problem+json" } });
    }),
  );
  const { user } = mountForms(operator, platformTemplatePdfPath(id));
  const input = await screen.findByRole("textbox", { name: "Nombre del PDF" });
  await user.clear(input);
  await user.type(input, "Comprobante local");
  await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
  await user.click(await screen.findByRole("button", { name: "Ver lo nuevo" }));
  expect(input).toHaveValue("Comprobante local");
  const dialog = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
  await user.click(within(dialog).getByRole("button", { name: "Salir sin guardar" }));
  await waitFor(() => expect(input).toHaveValue("Visita actualizada"));
});

it("edita reglas de texto y Sí o No sin perder los valores o mensajes al volver a elegir lo mismo", async () => {
  const writes: ApiSchemas["SaveFormTemplateDraftHttpRequest"][] = [];
  const textId = "30000000-0000-4000-8000-000000000001";
  const yesNoId = "30000000-0000-4000-8000-000000000002";
  const withRule: PlatformTemplate = { ...draft, draft: { ...draft.draft, questions: [
    { fieldId: textId, type: "ShortText", required: false, label: "Motivo" },
    { fieldId: yesNoId, type: "YesNo", required: false, label: "Confirmada" },
  ], rules: [{ event: "Received", conditions: [
    { fieldId: textId, operator: "contains", values: ["Pendiente"] },
    { fieldId: yesNoId, operator: "equals", values: ["true"] },
  ], actions: [{ kind: "NotifyRole", roleHint: "Supervisión", text: "Hay una visita pendiente." }, { kind: "RequestApproval" }] }] } };
  server.use(
    http.get(path, () => HttpResponse.json(withRule)),
    http.put(path + "/draft", async ({ request }) => {
      writes.push(await request.json() as ApiSchemas["SaveFormTemplateDraftHttpRequest"]);
      return HttpResponse.json({ version: 8 });
    }),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("button", { name: "Editar la regla 1" }));
  const value = screen.getByRole("textbox", { name: "Valor" });
  const action = () => screen.getByRole("button", { name: /Acción 1 Avisar a un rol/u });
  const message = () => screen.getByRole("textbox", { name: "Mensaje" });
  expect(value).toHaveValue("Pendiente");
  expect(screen.getByRole("button", { name: /Valor Sí/u })).toBeVisible();
  expect(screen.getByRole("checkbox", { name: "Exigir motivo al rechazar" })).toBeChecked();

  await user.click(screen.getByRole("button", { name: /Si Motivo/u }));
  await user.click(screen.getByRole("option", { name: "Motivo" }));
  await user.click(screen.getByRole("button", { name: /Comparación Contiene/u }));
  await user.click(screen.getByRole("option", { name: "Contiene" }));
  await user.click(action());
  await user.click(screen.getByRole("option", { name: "Avisar a un rol" }));
  expect(value).toHaveValue("Pendiente");
  expect(screen.getAllByRole("textbox", { name: "Rol sugerido" })[0]).toHaveValue("Supervisión");
  expect(message()).toHaveTextContent("Hay una visita pendiente.");
  expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();

  await user.click(action());
  await user.click(screen.getByRole("option", { name: "Avisar a quien la cargó" }));
  const confirmation = await screen.findByRole("dialog", { name: "¿Cambiar la acción?" });
  expect(within(confirmation).getByText(/Rol sugerido/u)).toBeVisible();
  await user.click(within(confirmation).getByRole("button", { name: "Cambiar" }));
  expect(message()).toHaveTextContent("Hay una visita pendiente.");
  await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0].draft?.rules[0].actions[0]).toEqual({ kind: "NotifySubmitter", text: "Hay una visita pendiente." });
});

it("ordena el listado por categoría y por última publicación aunque ya no sean columnas", async () => {
  const requests: URL[] = [];
  server.use(
    http.get(root + "/templates", ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json(page([
        { id, name: "Visita", category, state: "Published", usedByCount: 2, lastPublishedAtUtc: "2026-12-12T13:10:00Z" },
      ]));
    }),
    http.get(root + "/templates/filter-counts", () => HttpResponse.json({ all: 1, draft: 0, published: 1, retired: 0 })),
  );
  const { user } = mountForms(operator, "/plataforma/formularios");
  await screen.findByRole("button", { name: "Visita" });
  await user.click(screen.getByRole("button", { name: /^Ordenar por:?/u }));
  await user.click(screen.getByRole("button", { name: /^Columna/u }));
  await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Categoría" }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("category"));
  await user.click(screen.getByRole("button", { name: /^Columna/u }));
  await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Última publicación" }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("-lastPublishedAtUtc"));
});

it("pide confirmación antes de descartar y no deja retirar con cambios sin guardar", async () => {
  const published: PlatformTemplate = { ...draft, state: "Published", hasUnpublishedChanges: false,
    publishedVersion: { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" } };
  let retires = 0;
  server.use(
    http.get(path, () => HttpResponse.json(published)),
    http.post(path + "/retire", () => { retires += 1; return HttpResponse.json({ version: 8 }); }),
  );
  const { user } = mountForms(operator, platformTemplatePdfPath(id));
  const input = await screen.findByRole("textbox", { name: "Nombre del PDF" });
  await user.clear(input);
  await user.type(input, "Comprobante local");

  await user.click(screen.getByRole("button", { name: "Descartar" }));
  const dialog = await screen.findByRole("dialog", { name: "¿Descartar los cambios?" });
  await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
  expect(input).toHaveValue("Comprobante local");

  await user.click(screen.getByRole("button", { name: "Descartar" }));
  await user.click(within(await screen.findByRole("dialog", { name: "¿Descartar los cambios?" })).getByRole("button", { name: "Descartar cambios" }));
  await waitFor(() => expect(input).toHaveValue("Visita"));
  expect(retires).toBe(0);
});

it("apaga Retirar mientras la plantilla tiene cambios sin guardar", async () => {
  const published: PlatformTemplate = { ...draft, state: "Published", hasUnpublishedChanges: false,
    publishedVersion: { number: 1, publishedAtUtc: "2026-12-12T13:10:00Z", publishedBy: "Operadora" } };
  server.use(
    http.get(path, () => HttpResponse.json(published)),
    http.get(path + "/versions", () => HttpResponse.json({ items: [], hasMore: false })),
  );
  const { user } = mountForms(operator, platformTemplatePath(id));
  const description = await screen.findByRole("textbox", { name: "Descripción" });
  await user.type(description, " nueva");
  await user.click(screen.getByRole("button", { name: "Más acciones" }));
  expect(await screen.findByRole("menuitem", { name: /Retirar/u })).toHaveAttribute("aria-disabled", "true");
});

it("en un borrador sin publicar dice una sola vez que no se publicó y no muestra el historial vacío", async () => {
  server.use(http.get(path, () => HttpResponse.json(draft)));
  const { user, container } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("tab", { name: "Publicación" }));
  expect(await screen.findByText("Todavía no se publicó.")).toBeVisible();
  expect(screen.getAllByText("Todavía no se publicó.")).toHaveLength(1);
  expect(await axe(container)).toHaveNoViolations();
});

/** Abre «Catálogos» de una plantilla con dos, «Zonas» (1 opción) y «Artículos» (3), y da sus nombres en el orden en que se ven. */
async function openTwoCatalogs() {
  const catalog = (catalogRef: string, name: string, count: number) => ({ catalogRef, name, source: "Manual" as const,
    valueType: "Text" as const, fields: [], items: Array.from({ length: count }, (_, at) => ({ code: `C${at}`, text: `Opción ${at}` })) });
  server.use(http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, catalogs: [
    catalog("30000000-0000-4000-8000-000000000001", "Zonas", 1),
    catalog("30000000-0000-4000-8000-000000000002", "Artículos", 3),
  ] } })));
  const view = mountForms(operator, platformTemplatePath(id));
  await view.user.click(await screen.findByRole("tab", { name: "Catálogos" }));
  const names = () => screen.getAllByRole("link").map((link) => link.textContent).filter((text) => text === "Zonas" || text === "Artículos");
  await waitFor(() => expect(names()).toEqual(["Artículos", "Zonas"]));
  return { ...view, names };
}

it("ordena los catálogos de la plantilla desde el encabezado", async () => {
  const { user, container, names } = await openTwoCatalogs();
  await user.click(within(screen.getByRole("columnheader", { name: /Nombre/u })).getByRole("button"));
  expect(names()).toEqual(["Zonas", "Artículos"]);
  await user.click(within(screen.getByRole("columnheader", { name: /Opciones/u })).getByRole("button"));
  expect(names()).toEqual(["Artículos", "Zonas"]);
  expect(await axe(container)).toHaveNoViolations();
});

it("en una pantalla mediana, cada catálogo de la plantilla es una tarjeta con sus opciones y su menú", async () => {
  const catalogRef = "30000000-0000-4000-8000-000000000001";
  server.use(http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, catalogs: [{ catalogRef, name: "Zonas", source: "Manual",
    valueType: "Text", fields: [], items: [{ code: "N", text: "Norte" }, { code: "S", text: "Sur" }] }] } })));
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 1279px)", media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }));
  try {
    const { user } = mountForms(operator, platformTemplatePath(id));
    await user.click(await screen.findByRole("tab", { name: "Catálogos" }));
    const card = (await screen.findByRole("link", { name: "Zonas" })).closest("li") as HTMLElement;
    expect(cardData(card)).toContainEqual(["Opciones", "2"]);
    expect(within(card).getByRole("button", { name: /Zonas/u })).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: /Opciones/u })).not.toBeInTheDocument();
  } finally { vi.unstubAllGlobals(); }
});

it("en una pantalla mediana, sin encabezado, los catálogos se ordenan con «Ordenar por»", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 1279px)", media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false }));
  try {
    const { user, container, names } = await openTwoCatalogs();
    await user.click(screen.getByRole("button", { name: "Ordenar por: Nombre, de la A a la Z" }));
    const sort = within(await screen.findByRole("dialog", { name: "Ordenar por" }));
    await user.click(sort.getByRole("button", { name: /^Orden\b/u }));
    await user.click(await screen.findByRole("option", { name: "De la Z a la A" }));
    expect(names()).toEqual(["Zonas", "Artículos"]);
    await user.click(sort.getByRole("button", { name: /^Columna/u }));
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["Nombre", "Origen", "Pregunta", "Opciones"]);
    await user.click(screen.getByRole("option", { name: "Opciones" }));
    expect(names()).toEqual(["Artículos", "Zonas"]);
    expect(await axe(container)).toHaveNoViolations();
  } finally { vi.unstubAllGlobals(); }
});

it("explica por qué Agregar regla está apagado al llegar al tope", async () => {
  const rules = Array.from({ length: 20 }, () => ({ event: "Received" as const, conditions: [], actions: [] }));
  server.use(http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, rules } })));
  mountForms(operator, platformTemplatePath(id));
  const add = await screen.findByRole("button", { name: /Agregar regla/u });
  expect(add).toHaveAttribute("aria-disabled", "true");
  expect(add).toHaveAccessibleDescription("Podés agregar hasta 20.");
});
