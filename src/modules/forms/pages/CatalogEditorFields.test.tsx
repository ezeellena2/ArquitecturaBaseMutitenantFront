import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { asPhone, cardData } from "@/test/utils/phone";
import type { FormCatalogFieldDetail, FormCatalogItemRow, FormCatalogResponse } from "../api/types";
import { formsOwner, formsReader, mountForms, withoutFields } from "../test/support";

// Los campos de un catálogo en el editor (verificación de la E13). Fuera de su celda, el teléfono, la tabla de lectura y «Por
// ejemplo» reciben el borrador, que ya viene con la región del idioma («12/03/2021», «2500,5») y en el tipo guardado, y lo leen
// así antes de formatearlo.
const base = "/api/organization/forms/catalogs";
const url = "/org/formularios/catalogos/c-motivos";
const path = `${url}?tab=options`;
const fieldsPath = `${url}?tab=fields`;
/** Las pestañas del catálogo (V4A-Manual): lo que no está abierto sigue montado, escondido. */
const openTab = (user: { click: (element: Element) => Promise<void> }, name: string) => user.click(screen.getByRole("tab", { name }));

const alta: FormCatalogFieldDetail = { id: "f-alta", key: "alta", name: "Alta", type: "Date", required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
const tasa: FormCatalogFieldDetail = { id: "f-tasa", key: "tasa", name: "Tasa", type: "DecimalNumber", required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
const catalog: FormCatalogResponse = {
  id: "c-motivos", name: "Motivos de visita", description: null, source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
  itemCounts: { total: 2, active: 2 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 7, ...withoutFields(), fields: [alta, tasa],
};
const item = (id: string, position: number, text: string, code: string, fields: FormCatalogItemRow["fields"]): FormCatalogItemRow =>
  ({ id, position, text, code, detail: null, value: null, isActive: true, textRepeated: false, fields });
const items = [item("i-seg", 1, "Seguimiento", "SEG", { "f-alta": "2021-03-12", "f-tasa": "2500.5" }), item("i-ven", 2, "Venta nueva", "VEN", {})];
const itemsResponse = () => HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false });

beforeAll(async () => { await import("./CatalogEditorPage"); });
beforeEach(() => {
  server.use(
    http.get(`${base}/c-motivos`, () => HttpResponse.json(catalog)),
    http.get(`${base}/c-motivos/items`, itemsResponse),
  );
});

describe("los valores de los campos fuera de su celda (E13)", () => {
  describe("en el teléfono (M-FRM-Catalogo-13)", () => {
    let restore: () => void = () => {};
    beforeEach(() => { restore = asPhone(); });
    afterEach(() => restore());

    it("una fecha y un número con valor se leen con la región del idioma, sin romper la pantalla; sin valor, «—»", async () => {
      mountForms(formsOwner, path);
      const [seguimiento, venta] = (await screen.findAllByRole("listitem")).filter((card) => card.querySelector("dl"));
      expect(within(seguimiento!).getByText("Seguimiento")).toBeInTheDocument();
      expect(cardData(seguimiento!)).toEqual([["Código", "SEG"], ["Alta", "12/03/2021"], ["Tasa", "2.500,5"]]);
      expect(cardData(venta!).slice(1).map(([name, value]) => [name, value.trim()])).toEqual([["Alta", "—"], ["Tasa", "—"]]);
      expect(screen.queryByText("No pudimos abrir esta pantalla")).not.toBeInTheDocument();
    });

    it("la tarjeta muestra el Detalle después de los campos cuando no está vacío (KAN-180)", async () => {
      server.use(http.get(`${base}/c-motivos/items`, () => HttpResponse.json({
        items: [{ ...items[0]!, detail: "Abrasivos" }, items[1]!],
        page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false,
      })));
      mountForms(formsOwner, path);
      const [seguimiento, venta] = (await screen.findAllByRole("listitem")).filter((card) => card.querySelector("dl"));
      expect(cardData(seguimiento!)).toEqual([["Código", "SEG"], ["Alta", "12/03/2021"], ["Tasa", "2.500,5"], ["Detalle", "Abrasivos"]]);
      expect(cardData(venta!).some(([name]) => name === "Detalle")).toBe(false);
    });
  });

  it("un campo de texto sin largo lleva el tope de 300 en la tabla y en el modal de la opción (KAN-166)", async () => {
    const obs: FormCatalogFieldDetail = { id: "f-obs", key: "obs", name: "Observaciones", type: "Text", maxLength: null,
      required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
    server.use(http.get(`${base}/c-motivos`, () => HttpResponse.json({ ...catalog, fields: [obs] })));
    const { user } = mountForms(formsOwner, path);
    const cell = await screen.findByRole("textbox", { name: "Observaciones de Seguimiento" });
    expect(cell).toHaveAttribute("maxLength", "300");
    await user.click(screen.getByRole("button", { name: "Editar Seguimiento" }));
    const dialog = await screen.findByRole("dialog", { name: "Opciones de «Motivos de visita»" });
    expect(within(dialog).getByRole("textbox", { name: "Observaciones" })).toHaveAttribute("maxLength", "300");
  });

  it("«Por ejemplo» lee el valor con el tipo guardado: con «Zona» cambiada a Número entero dice «Capital», nunca la identidad de su opción", async () => {
    const zona: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Catalog", sourceCatalogId: "c-zonas", sourceCatalogName: "Zonas",
      required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
    const capital: FormCatalogItemRow = { ...item("z-cap", 1, "Capital", "CAP", {}) };
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json({ ...catalog, fields: [zona], presentation: { title: ["text"], description: ["field:f-zona"] } })),
      http.get(`${base}/c-motivos/items`, () => HttpResponse.json({ items: [item("i-seg", 1, "Seguimiento", "SEG", { "f-zona": "z-cap" })],
        page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get(`${base}/c-zonas/items`, () => HttpResponse.json({ items: [capital], page: 1, pageSize: 100, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
    );
    const { user } = mountForms(formsOwner, `${url}?tab=whatsapp`);
    const example = () => screen.getByRole("group", { name: "Por ejemplo" });
    await waitFor(() => expect(example()).toHaveTextContent("SeguimientoCapital"));
    await openTab(user, "Campos");
    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    const dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Número entero" }));
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await openTab(user, "WhatsApp");
    expect(example()).toHaveTextContent("SeguimientoCapital");
    expect(example()).not.toHaveTextContent("z-cap");
  });

  it("quien solo lee ve la fecha y el número en la tabla de lectura de la compu", async () => {
    let releaseItems!: () => void;
    const pendingItems = new Promise<void>((resolve) => { releaseItems = resolve; });
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json({ ...catalog, canManage: false })),
      http.get(`${base}/c-motivos/items`, async () => {
        await pendingItems;
        return itemsResponse();
      }),
    );
    mountForms(formsReader, path);
    // El encabezado viene con el catálogo. Las opciones se cargan aparte.
    try {
      await screen.findByRole("columnheader", { name: "Alta" });
      expect(screen.queryByRole("row", { name: /Seguimiento/ })).not.toBeInTheDocument();
    } finally {
      releaseItems();
    }
    const row = await screen.findByRole("row", { name: /Seguimiento/ });
    expect(within(row).getByText("Seguimiento")).toBeInTheDocument();
    expect(within(row).getByText("12/03/2021")).toBeInTheDocument();
    expect(within(row).getByText("2.500,5")).toBeInTheDocument();
  });
});

describe("la pestaña «Campos» (V4A-Manual) y el encabezado de Opciones con campos", () => {
  it("lista cada campo con su tipo y su papel; uno rechazado se dice arriba, queda marcado y «Revisar» toma el foco", async () => {
    let puts = 0;
    server.use(http.put(`${base}/c-motivos`, () => {
      puts++;
      return HttpResponse.json({ status: 400, code: "Forms.Catalog.FieldTypeNotConvertible", traceId: "t",
        errors: { "fields.0.type": ["1 opción tiene un valor que no es un número entero."] }, invalidCount: 1,
        invalidRows: [{ position: 1, itemId: "i-seg", text: "Seguimiento", reason: "invalid" }] }, { status: 400 });
    }));
    const { user, container } = mountForms(formsOwner, fieldsPath);
    const row = async (name: string) => (await screen.findByRole("button", { name })).closest("tr")!;
    expect([...(await row("Tasa")).cells].map((cell) => cell.textContent)).toEqual(["Tasa", "Número con decimales", "Dato"]);
    expect(await axe(container)).toHaveNoViolations();
    // El nombre abre «Campos de …» en ese campo.
    await user.click(screen.getByRole("button", { name: "Alta" }));
    const dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Número entero" }));
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(puts).toBe(1));
    expect((await screen.findByRole("button", { name: "Revisar" })).closest("[role=alert]")).toHaveTextContent("«Alta» · Tipo: 1 opción tiene un valor que no es un número entero.");
    expect((await row("Alta")).cells[0]).toHaveTextContent("Tiene un error");
    expect((await row("Tasa")).cells[0]).not.toHaveTextContent("Tiene un error");
    await waitFor(() => expect(screen.getByRole("button", { name: "Revisar" })).toHaveFocus());
  });

  // KAN-290: quitar un campo sin confirmar muestra el aviso con el nombre real del campo quitado, sea el último o el primero.
  it("muestra el aviso de confirmar quitar valores sobre el campo real al quitar el último y al quitar el primero (KAN-290)", async () => {
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json({ ...catalog, fields: [{ ...alta, valuesCount: 0 }, { ...tasa, valuesCount: 0 }] })),
      http.put(`${base}/c-motivos`, async ({ request }) => {
        const body = await request.json() as { fields?: { id?: string }[] };
        const kept = body.fields?.[0]?.id;
        const missingIndex = kept === "f-alta" ? "fields.1" : "fields.0";
        return HttpResponse.json({
          status: 400, code: "Forms.Catalog.FieldRemovalNotConfirmed", traceId: "t",
          errors: { [missingIndex]: ["Confirmá que quitás sus valores."] },
        }, { status: 400 });
      }),
    );

    const { user } = mountForms(formsOwner, fieldsPath);
    await user.click(await screen.findByRole("button", { name: "Editar campos" }));
    let dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: /Tasa/ }));
    await user.click(within(dialog).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(dialog).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("«Tasa»: Confirmá que quitás sus valores.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Descartar" }));
    await user.click(await screen.findByRole("button", { name: "Editar campos" }));
    dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(dialog).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("«Alta»: Confirmá que quitás sus valores.")).toBeVisible();
  });

  // KAN-304: si el modal «Campos de …» queda abierto mientras vuela un guardado que crea un campo, al terminar el guardado
  // la copia del modal recibe su id para que «Listo» y «Cancelar» no vuelvan a uno sin id ni disparen clave quitada.
  it.each(["Listo", "Cancelar"] as const)("al tocar «%s» luego de terminar un guardado con «Campos de …» abierto, conserva el id del campo creado (KAN-304)", async (action) => {
    let releaseSave!: () => void;
    let currentCatalog: FormCatalogResponse = { ...catalog, fields: [alta], version: 7 };
    const sentBodies: Array<{ fields?: Array<{ id?: string; localId?: string; key: string; name: string; type: FormCatalogFieldDetail["type"] }> }> = [];
    server.use(
      http.get(`${base}/c-motivos`, () => HttpResponse.json(currentCatalog)),
      http.put(`${base}/c-motivos`, async ({ request }) => {
        const body = await request.json() as { version: number; fields?: Array<{ id?: string; localId?: string; key: string; name: string; type: FormCatalogFieldDetail["type"] }> };
        sentBodies.push(body);
        await new Promise<void>((resolve) => { releaseSave = resolve; });
        const created = body.fields?.find((field) => !field.id && field.localId);
        const fieldIdentityMap = created ? [{ localId: created.localId!, fieldId: "f-zona" }] : [];
        currentCatalog = {
          ...currentCatalog,
          version: body.version + 1,
          fields: (body.fields ?? []).map((field) => ({
            id: field.id ?? "f-zona", key: field.key, name: field.name, type: field.type, required: false, unique: false, isActive: true, valuesCount: 0, inUse: false,
          })),
        };
        return HttpResponse.json({ version: currentCatalog.version, itemIdentityMap: [], fieldIdentityMap });
      }),
    );

    const { user } = mountForms(formsOwner, fieldsPath);
    await user.click(await screen.findByRole("button", { name: "Editar campos" }));
    let dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: "Agregar campo" }));
    await user.type(within(dialog).getByRole("textbox", { name: "Nombre" }), "Zona");
    await user.click(within(dialog).getByRole("button", { name: "Listo" }));

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(sentBodies).toHaveLength(1));

    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: /Zona/ }));
    expect(within(dialog).getByRole("textbox", { name: "Clave" })).toHaveValue("zona");

    releaseSave();
    await waitFor(() => expect(within(dialog).getByRole("img", { name: "No cambia: el campo ya está guardado" })).toBeVisible());

    await user.click(within(dialog).getByRole("button", { name: action }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Ya la usó un campo quitado.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Editar campos" }));
    dialog = await screen.findByRole("dialog", { name: "Campos de «Motivos de visita»" });
    await user.click(within(dialog).getByRole("button", { name: /Zona/ }));
    expect(within(dialog).getByRole("img", { name: "No cambia: el campo ya está guardado" })).toBeVisible();
  });

  describe("en el teléfono", () => {
    let restore: () => void = () => {};
    beforeEach(() => { restore = asPhone(); });
    afterEach(() => restore());

    it("en uno nuevo, «Agregar opción» y «Agregar campos» son dos botones iguales y sin «+»; en uno guardado, «Columnas» va a todo el ancho antes de la búsqueda", async () => {
      const nuevo = mountForms(formsOwner, "/org/formularios/catalogos/nuevo");
      const fieldsButton = await screen.findByRole("button", { name: "Agregar campos · 0" });
      const add = screen.getByRole("button", { name: "Agregar opción" });
      expect(add.parentElement).toBe(fieldsButton.parentElement);
      for (const button of [add, fieldsButton]) {
        expect(button).toHaveClass("h-11", "border-[var(--borde2)]");
        expect(button.querySelector("svg")).toBeNull();
      }
      nuevo.unmount();
      mountForms(formsOwner, path);
      const columns = await screen.findByRole("button", { name: /Columnas/ });
      expect(columns).toHaveClass("w-full", "h-11");
      const search = screen.getByRole("searchbox", { name: "Buscar opción" });
      expect(columns.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });
});
