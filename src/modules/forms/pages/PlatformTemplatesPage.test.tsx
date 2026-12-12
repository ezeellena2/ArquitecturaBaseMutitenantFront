import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { ApiSchemas } from "@/shared/api/types";
import { platformOperator } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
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
  expect(await screen.findByRole("link", { name: "Visita" })).toBeVisible();
  expect(requests[0].searchParams.get("sort")).toBe("name");
  expect(categories).toEqual([]);
  const state = screen.getByRole("button", { name: "Estado", expanded: false });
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
});

it("puede consultar las categorías en el teléfono y reserva la edición para escritorio", async () => {
  const restore = asPhone();
  server.use(http.get(root + "/template-categories", () => HttpResponse.json(page([category]))));
  try {
    mountForms(operator, "/plataforma/formularios/categorias");
    expect(await screen.findByText("Ventas")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Nueva categoría" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Borrar Ventas" })).not.toBeInTheDocument();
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
  expect(await within(dialog).findByText("Qué se publica")).toBeVisible();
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

it("ordena el listado por categoría y por última publicación desde el encabezado", async () => {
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
  await screen.findByRole("link", { name: "Visita" });
  await user.click(within(screen.getByRole("columnheader", { name: /Categoría/u })).getByRole("button"));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get("sort")).toBe("category"));
  await user.click(within(screen.getByRole("columnheader", { name: /Última publicación/u })).getByRole("button"));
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

it("ordena los catálogos de la plantilla desde el encabezado", async () => {
  const catalog = (catalogRef: string, name: string, count: number) => ({ catalogRef, name, source: "Manual" as const,
    valueType: "Text" as const, fields: [], items: Array.from({ length: count }, (_, at) => ({ code: `C${at}`, text: `Opción ${at}` })) });
  server.use(http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, catalogs: [
    catalog("30000000-0000-4000-8000-000000000001", "Zonas", 1),
    catalog("30000000-0000-4000-8000-000000000002", "Artículos", 3),
  ] } })));
  const { user, container } = mountForms(operator, platformTemplatePath(id));
  await user.click(await screen.findByRole("tab", { name: "Catálogos" }));
  const names = () => screen.getAllByRole("link").map((link) => link.textContent).filter((text) => text === "Zonas" || text === "Artículos");
  await waitFor(() => expect(names()).toEqual(["Artículos", "Zonas"]));
  await user.click(within(screen.getByRole("columnheader", { name: /Nombre/u })).getByRole("button"));
  expect(names()).toEqual(["Zonas", "Artículos"]);
  await user.click(within(screen.getByRole("columnheader", { name: /Opciones/u })).getByRole("button"));
  expect(names()).toEqual(["Artículos", "Zonas"]);
  expect(await axe(container)).toHaveNoViolations();
});

it("explica por qué Agregar regla está apagado al llegar al tope", async () => {
  const rules = Array.from({ length: 20 }, () => ({ event: "Received" as const, conditions: [], actions: [] }));
  server.use(http.get(path, () => HttpResponse.json({ ...draft, draft: { ...draft.draft, rules } })));
  mountForms(operator, platformTemplatePath(id));
  const add = await screen.findByRole("button", { name: /Agregar regla/u });
  expect(add).toHaveAttribute("aria-disabled", "true");
  expect(add).toHaveAccessibleDescription("Podés agregar hasta 20.");
});
