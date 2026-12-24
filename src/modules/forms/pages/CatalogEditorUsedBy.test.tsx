import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import type {
  FormCatalogFieldDetail,
  FormCatalogItemRow,
  FormCatalogResponse,
  FormCatalogUsedByRow,
  FormDetailResponse,
  UpdateFormCatalogRequest,
} from "../api/types";
import { formsMember, formsOwner, mountForms, withoutFields } from "../test/support";

const base = "/api/organization/forms/catalogs";
const url = "/org/formularios/catalogos/c-productos";
const path = `${url}?tab=options`;
const usedByPath = `${url}?tab=usedBy`;
/** Las pestañas del catálogo (V4A-Manual): lo que no está abierto sigue montado, escondido. */
const openTab = (user: { click: (element: Element) => Promise<void> }, name: string) => user.click(screen.getByRole("tab", { name }));

const ownerWithForms = formsMember(["formcatalogs.read", "formcatalogs.manage", "forms.read", "forms.manage"]);

const fieldPrecio: FormCatalogFieldDetail = {
  id: "f-precio",
  key: "precio",
  name: "Precio",
  type: "DecimalNumber",
  sourceCatalogId: null,
  sourceCatalogName: null,
  required: false,
  unique: false,
  maxLength: null,
  min: null,
  max: null,
  isActive: true,
  valuesCount: 0,
  inUse: false,
  usedIn: [],
};

const catalog = (extra: Partial<FormCatalogResponse> = {}): FormCatalogResponse => ({
  id: "c-productos",
  name: "Productos",
  description: "Lo que vende Grupo Delta, con su precio de lista.",
  source: "Manual",
  valueType: "Text",
  isActive: true,
  usable: true,
  canManage: true,
  itemCounts: { total: 2, active: 2 },
  modifiedAtUtc: "2026-11-20T13:00:00Z",
  version: 7,
  usedByCount: 2,
  ...withoutFields(),
  fields: [fieldPrecio],
  ...extra,
});

const items: FormCatalogItemRow[] = [
  { id: "i-arena", position: 1, text: "Arena fina", code: "ARE1", detail: null, value: null, isActive: true, textRepeated: false, fields: {} },
  { id: "i-cemento", position: 2, text: "Cemento x 50 kg", code: "CEM50", detail: null, value: null, isActive: true, textRepeated: false, fields: {} },
];

const usedByForms: FormCatalogUsedByRow[] = [
  { formId: "f-entrega", name: "Entrega de pedido" },
  { formId: "f-visita", name: "Visita a cliente" },
];

const pagedItems = (rows: FormCatalogItemRow[]) => ({
  items: rows,
  page: 1,
  pageSize: 10,
  totalCount: rows.length,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

const pagedUsedBy = (rows: FormCatalogUsedByRow[], page = 1, pageSize = 10, totalCount = rows.length) => ({
  items: rows,
  page,
  pageSize,
  totalCount,
  totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  hasPrevious: page > 1,
  hasNext: page * pageSize < totalCount,
});

let usedByRequests: URL[] = [];
let puts: UpdateFormCatalogRequest[] = [];

function serve({
  detail = catalog(),
  usedBy = () => HttpResponse.json(pagedUsedBy(usedByForms)),
  put = () => HttpResponse.json({ version: 8, itemIdentityMap: [], fieldIdentityMap: [] }),
}: {
  detail?: FormCatalogResponse;
  usedBy?: (url: URL) => Response;
  put?: () => Response;
} = {}) {
  usedByRequests = [];
  puts = [];
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.get(`${base}/c-productos`, () => HttpResponse.json(detail)),
    http.get(`${base}/c-productos/items`, () => HttpResponse.json(pagedItems(items))),
    http.get(`${base}/c-productos/used-by`, ({ request }) => {
      const url = new URL(request.url);
      usedByRequests.push(url);
      return usedBy(url);
    }),
    http.put(`${base}/c-productos`, async ({ request }) => {
      puts.push((await request.json()) as UpdateFormCatalogRequest);
      return put();
    }),
  );
}

async function openMenu(user: { keyboard: (text: string) => Promise<void> }, name: string) {
  screen.getByRole("button", { name }).focus();
  await user.keyboard("{Enter}");
}

beforeAll(async () => {
  await import("./CatalogEditorPage");
  await import("./FormPage");
  await import("./FormEditorPage");
});
beforeEach(() => serve());

describe("CatalogEditorPage · «Lo usan» y usos en catálogos (E14 F7)", () => {
  it("con `forms.read` muestra «Usado en 2 formularios · Activo» en la banda y la sección paginada «Lo usan» sin cantidad en el encabezado", async () => {
    const { container, router, user } = mountForms(ownerWithForms, usedByPath);

    expect(await screen.findByText("Usado en 2 formularios")).toBeVisible();
    const section = await screen.findByRole("region", { name: "Lo usan" });
    expect(within(section).getByRole("heading", { level: 2, name: "Lo usan" })).toHaveTextContent("Lo usan");
    const link = await within(section).findByRole("link", { name: "Entrega de pedido" });
    expect(link).toHaveAttribute("href", "/org/formularios/f-entrega");
    expect(within(section).getByRole("link", { name: "Visita a cliente" })).toHaveAttribute("href", "/org/formularios/f-visita");
    expect(usedByRequests.at(-1)?.searchParams.get("sort")).toBe("name");
    expect(await axe(container)).toHaveNoViolations();

    // Ordena desde su propio encabezado `Formulario` con prefijo `usedBy.`, sin mezclar con las opciones.
    await user.click(within(section).getByRole("button", { name: /Formulario/ }));
    await waitFor(() => expect(usedByRequests.at(-1)?.searchParams.get("sort")).toBe("-name"));
    expect(router.state.location.search).toContain("usedBy.sort=-name");
  });

  it("pagina la segunda página de «Lo usan» sin alterar la página de opciones, y muestra vacío o error cuando corresponde", async () => {
    const twelveForms = Array.from({ length: 12 }, (_, idx) => ({ formId: `f-${idx + 1}`, name: `Formulario ${idx + 1}` }));
    serve({
      detail: catalog({ usedByCount: 12 }),
      usedBy: (url) => {
        const page = Number(url.searchParams.get("page") ?? "1");
        const slice = twelveForms.slice((page - 1) * 10, page * 10);
        return HttpResponse.json(pagedUsedBy(slice, page, 10, 12));
      },
    });
    const first = mountForms(ownerWithForms, usedByPath);
    const section = await screen.findByRole("region", { name: "Lo usan" });
    expect(await within(section).findByRole("link", { name: "Formulario 1" })).toBeVisible();
    await first.user.click(within(section).getByRole("button", { name: "Página siguiente" }));
    expect(await within(section).findByRole("link", { name: "Formulario 11" })).toBeVisible();
    await openTab(first.user, "Opciones");
    expect(screen.getByRole("textbox", { name: "Texto de Arena fina" })).toBeVisible();
    first.unmount();

    // Vacío: sin «Usado en 0 formularios» en la banda, y «Ningún formulario lo usa.» en la sección.
    serve({ detail: catalog({ usedByCount: 0 }), usedBy: () => HttpResponse.json(pagedUsedBy([])) });
    const empty = mountForms(ownerWithForms, path);
    expect(await screen.findByRole("textbox", { name: "Texto de Arena fina" })).toBeVisible();
    expect(screen.queryByText(/Usado en/)).not.toBeInTheDocument();
    await openTab(empty.user, "Lo usan");
    const emptySection = screen.getByRole("region", { name: "Lo usan" });
    expect(await within(emptySection).findByText("Ningún formulario lo usa.")).toBeVisible();
    expect(within(emptySection).queryByRole("navigation", { name: "Paginado" })).not.toBeInTheDocument();
    empty.unmount();

    // Error con reintento.
    let fail = true;
    serve({
      usedBy: () => fail
        ? HttpResponse.json({ status: 500, title: "Error" }, { status: 500 })
        : HttpResponse.json(pagedUsedBy(usedByForms)),
    });
    const failed = mountForms(ownerWithForms, usedByPath);
    const failedSection = await screen.findByRole("region", { name: "Lo usan" });
    expect(await within(failedSection).findByText("No pudimos cargar los formularios que lo usan.")).toBeVisible();
    fail = false;
    await failed.user.click(within(failedSection).getByRole("button", { name: "Reintentar" }));
    expect(await within(failedSection).findByRole("link", { name: "Entrega de pedido" })).toBeVisible();
  });

  it("sin `forms.read` no muestra «Usado en…» ni la sección «Lo usan», ni consulta `used-by`", async () => {
    serve({ detail: catalog({ usedByCount: null }) });
    mountForms(formsOwner, path);
    expect(await screen.findByRole("textbox", { name: "Texto de Arena fina" })).toBeVisible();
    expect(screen.queryByText(/Usado en/)).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Lo usan" })).not.toBeInTheDocument();
    expect(usedByRequests).toHaveLength(0);
  });

  it("en el teléfono (390 px y 320 px) muestra «Usado en 2 formularios · Activo» en la barra y las filas de «Lo usan» sin violaciones axe", async () => {
    const restore = asPhone();
    try {
      const { container, unmount } = mountForms(ownerWithForms, usedByPath);
      expect(await screen.findByText(/Usado en 2 formularios/)).toBeVisible();
      const section = await screen.findByRole("region", { name: "Lo usan" });
      expect(await within(section).findByRole("link", { name: "Entrega de pedido" })).toHaveAttribute("href", "/org/formularios/f-entrega");
      expect(await axe(container)).toHaveNoViolations();
      unmount();

      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query === "(max-width: 767px)" || query === "(max-width: 359px)", media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
      }));
      serve({ detail: catalog({ usedByCount: 0 }), usedBy: () => HttpResponse.json(pagedUsedBy([])) });
      const narrow = mountForms(ownerWithForms, usedByPath);
      const narrowSection = await screen.findByRole("region", { name: "Lo usan" });
      expect(await within(narrowSection).findByText("Ningún formulario lo usa.")).toBeVisible();
      expect(await axe(narrow.container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it("al dar de baja un catálogo usado advierte que los formularios publicados no se van a poder mandar", async () => {
    const { user, unmount } = mountForms(ownerWithForms, path);
    await screen.findByRole("textbox", { name: "Texto de Arena fina" });
    await openMenu(user, "Acciones de Productos");
    await user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    const usedDialog = await screen.findByRole("dialog", { name: "¿Dar de baja «Productos»?" });
    expect(within(usedDialog).getByText(
      "Los formularios publicados que lo usan no se van a poder mandar, y no se va a poder elegir en preguntas nuevas. Se puede reactivar desde acá.",
    )).toBeVisible();
    await user.click(within(usedDialog).getByRole("button", { name: "Cancelar" }));
    unmount();

    // Si no lo usa ningún formulario, conserva el texto estándar de baja.
    serve({ detail: catalog({ usedByCount: 0 }), usedBy: () => HttpResponse.json(pagedUsedBy([])) });
    const unused = mountForms(ownerWithForms, path);
    await screen.findByRole("textbox", { name: "Texto de Arena fina" });
    await openMenu(unused.user, "Acciones de Productos");
    await unused.user.click(await screen.findByRole("menuitem", { name: /Dar de baja/ }));
    const unusedDialog = await screen.findByRole("dialog", { name: "¿Dar de baja «Productos»?" });
    expect(within(unusedDialog).getByText("Sus opciones dejan de poder elegirse. Se puede reactivar desde acá.")).toBeVisible();
  });

  it("muestra «No se puede borrar: la eligió una respuesta. Podés darla de baja.» ante `Forms.Catalog.ItemInUse` con `uses: records` (129)", async () => {
    serve({
      put: () => HttpResponse.json({
        code: "Forms.Catalog.ItemInUse",
        status: 409,
        title: "Conflict",
        errors: { "deleteItems.0": ["No se puede borrar porque está en uso."] },
        uses: ["records"],
      }, { status: 409 }),
    });
    const { user } = mountForms(ownerWithForms, path);
    await screen.findByRole("textbox", { name: "Texto de Cemento x 50 kg" });
    await user.click(screen.getByRole("button", { name: "Borrar Cemento x 50 kg" }));
    await user.click(await screen.findByRole("button", { name: "Borrar opción" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Productos»" });
    expect(within(dialog).getByText("No se puede borrar: la eligió una respuesta. Podés darla de baja.")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("No se puede borrar: la eligió una respuesta. Podés darla de baja.")).toBeVisible();
  });

  it("ante `409 Forms.Catalog.FieldInUse` al guardar restaura el campo y abre «Quitar «Precio»» con «Ir a la pregunta» (y sin nombres cuando `forms` es `null`)", async () => {
    const formDetail: FormDetailResponse = {
      id: "f-entrega",
      name: "Entrega de pedido",
      prefix: "ENT",
      prefixLocked: true,
      audience: "Employees",
      submitLabel: "Enviar",
      version: 3,
      canManage: true,
      canPublish: true,
      hasConnectedNumber: true,
      hasRecords: false,
      modifiedAtUtc: "2026-11-20T12:00:00Z",
      activeVersion: { id: "v-1", number: 1, publishedAtUtc: "2026-11-20T12:00:00Z" },
      questions: [
        {
          fieldId: "q-prod",
          type: "Choice",
          label: "Producto",
          help: null,
          required: true,
          catalogId: "c-productos",
          presentation: { title: ["text"], description: ["field:f-precio"] },
          options: [],
        },
      ],
      titles: [],
    };
    server.use(
      http.get("/api/organization/forms/f-entrega", () => HttpResponse.json(formDetail)),
      http.get(`${base}`, () => HttpResponse.json({
        items: [{ id: "c-productos", name: "Productos", source: "Manual", valueType: "Text", optionsCount: 2, isActive: true, usable: true, usedByCount: 1 }],
        page: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false,
      })),
    );
    serve({
      put: () => HttpResponse.json({
        code: "Forms.Catalog.FieldInUse",
        status: 409,
        title: "Conflict",
        detail: "Un formulario usa este campo.",
        errors: { "fields.0": ["Un formulario usa este campo."] },
        uses: ["presentation"],
        forms: [{ formId: "f-entrega", formName: "Entrega de pedido", fieldId: "q-prod", questionLabel: "Producto", version: "Active" }],
      }, { status: 409 }),
    });
    // Re-registrar la ruta del formulario después de `serve()`
    server.use(http.get("/api/organization/forms/f-entrega", () => HttpResponse.json(formDetail)));

    const { user, router, unmount } = mountForms(ownerWithForms, path);
    await screen.findByRole("textbox", { name: "Texto de Arena fina" });

    // Quitamos el campo «Precio» en «Campos de …» y guardamos: el servidor responde 409 FieldInUse.
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const fieldsModal = await screen.findByRole("dialog", { name: "Campos de «Productos»" });
    await user.click(within(fieldsModal).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(await screen.findByRole("alertdialog", { name: "Quitar «Precio»" })).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(fieldsModal).getByRole("button", { name: "Listo" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const inUseDialog = await screen.findByRole("alertdialog", { name: "Quitar «Precio»" });
    expect(within(inUseDialog).getByText("El campo está en uso. Sacá esos usos para poder quitarlo.")).toBeVisible();
    expect(within(inUseDialog).getByText("«Producto» en Entrega de pedido, en la versión activa")).toBeVisible();
    // El campo no quedó quitado: vuelve a la lista.
    expect(screen.getByRole("button", { name: "Precio", hidden: true })).toBeInTheDocument();

    // «Ir a la pregunta» navega al formulario y abre directamente la pregunta «Producto».
    await user.click(within(inUseDialog).getByRole("link", { name: "Ir a la pregunta" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Entrega de pedido" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/formularios/f-entrega");
    expect(await screen.findByDisplayValue("Producto")).toBeVisible();
    unmount();

    // Sin `forms.read`: `forms` es `null` -> muestra el diálogo sin nombres ni «Ir a la pregunta» y restaura el campo.
    serve({
      detail: catalog({ usedByCount: null, fields: [{ ...fieldPrecio, usedIn: null }] }),
      put: () => HttpResponse.json({
        code: "Forms.Catalog.FieldInUse",
        status: 409,
        title: "Conflict",
        detail: "Un formulario usa este campo.",
        errors: { "fields.0": ["Un formulario usa este campo."] },
        uses: ["presentation"],
        forms: null,
      }, { status: 409 }),
    });
    const noRead = mountForms(formsOwner, path);
    await screen.findByRole("textbox", { name: "Texto de Arena fina" });
    await openTab(noRead.user, "Campos");
    await noRead.user.click(screen.getByRole("button", { name: "Editar campos" }));
    const modal2 = await screen.findByRole("dialog", { name: "Campos de «Productos»" });
    await noRead.user.click(within(modal2).getByRole("button", { name: "Quitar campo" }));
    await noRead.user.click(within(await screen.findByRole("alertdialog", { name: "Quitar «Precio»" })).getByRole("button", { name: "Quitar el campo" }));
    await noRead.user.click(within(modal2).getByRole("button", { name: "Listo" }));
    await noRead.user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const noReadDialog = await screen.findByRole("alertdialog", { name: "Quitar «Precio»" });
    expect(within(noReadDialog).getByText("El campo está en uso. Sacá esos usos para poder quitarlo.")).toBeVisible();
    expect(within(noReadDialog).queryByRole("link", { name: "Ir a la pregunta" })).not.toBeInTheDocument();
    expect(within(noReadDialog).queryByText(/Entrega de pedido/)).not.toBeInTheDocument();
    await noRead.user.click(within(noReadDialog).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(screen.getByRole("button", { name: "Precio" })).toBeVisible();
  });
});
