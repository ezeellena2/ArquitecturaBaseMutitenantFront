import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { server } from "@/test/mocks/server";
import { pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormCatalogPresentationDetail, FormCatalogRow } from "../../api/types";
import { catalogFieldLimits, newFieldDraft, type CatalogFieldDraft, type CatalogFieldsDraft } from "../../lib/catalogFields";
import { CatalogFieldsDialog } from "./CatalogFieldsDialog";

// Tablero FRM-Catalogo-Campos: «Proveedores» con CUIT (texto de hasta 13, obligatorio y único, con 1.097 valores) y Zona (de «Zonas»).
const saved = (id: string, name: string, extra: Partial<CatalogFieldDraft> = {}): CatalogFieldDraft =>
  ({ ...newFieldDraft(), localKey: id, id, key: name.toLowerCase(), keyEdited: true, name, ...extra });
const cuit = saved("f-cuit", "CUIT", { required: true, unique: true, maxLength: "13", valuesCount: 1097 });
// FRM-Catalogo-16: Zona es un campo de papel «Filtro»; CUIT, «Dato».
const zona = saved("f-zona", "Zona", { type: "Catalog", sourceCatalogId: "c-zonas", sourceCatalogName: "Zonas", required: true, role: "Filter" });
const proveedores: CatalogFieldsDraft = { fields: [cuit, zona], confirmedRemovals: [] };

const row = (id: string, name: string, optionsCount: number): FormCatalogRow =>
  ({ id, name, source: "Manual", valueType: "Text", optionsCount, isActive: true, usable: true });
const catalogs = [row("c-motivos", "Motivos de visita", 3), row("c-productos", "Productos", 10), row("c-proveedores", "Proveedores", 1097),
  row("c-recargo", "Recargo por zona", 6), row("c-tipos", "Tipos de producto", 12), row("c-zonas", "Zonas", 6)];

let requests: URL[] = [];
beforeEach(() => {
  requests = [];
  server.use(http.get("/api/organization/forms/catalogs", ({ request }) => {
    const url = new URL(request.url);
    requests.push(url);
    const search = (url.searchParams.get("search") ?? "").toLowerCase();
    const items = catalogs.filter((catalog) => catalog.name.toLowerCase().includes(search));
    return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
  }));
});

function mount({ value = proveedores, readOnly = false, removedKeys = [], presentation = null, phone = false }: {
  value?: CatalogFieldsDraft; readOnly?: boolean; removedKeys?: readonly string[]; presentation?: FormCatalogPresentationDetail | null; phone?: boolean;
} = {}) {
  const result: { done: CatalogFieldsDraft[]; closed: number } = { done: [], closed: 0 };
  function Harness() {
    const [open, setOpen] = useState(true);
    return open ? <CatalogFieldsDialog catalogId="c-proveedores" catalogName="Proveedores" value={value} removedKeys={removedKeys} presentation={presentation}
      readOnly={readOnly} onDone={(next) => result.done.push(next)} onClose={() => { result.closed++; setOpen(false); }} /> : null;
  }
  const chrome = { phone, parent: null, subtitle: null, hideBottomNav: () => {} };
  renderWithProviders(<MemoryRouter><AppChromeProvider value={chrome}><Harness /></AppChromeProvider></MemoryRouter>);
  return { result, user: userEvent.setup() };
}

const dialog = () => screen.getByRole("dialog", { name: "Campos de «Proveedores»" });
const items = () => within(within(dialog()).getByRole("list", { name: "Campos" })).getAllByRole("listitem");
const names = () => items().map((item) => within(item).getAllByRole("button")[0]!.querySelector("span:nth-child(2)")?.textContent);
const textbox = (name: string) => within(dialog()).getByRole("textbox", { name });

describe("CatalogFieldsDialog (FRM-Catalogo-Campos)", () => {
  it("la lista tiene el número, el nombre, el tipo y el papel, cada uno en su columna (263), y el campo, su nombre, su clave con su candado, su tipo, el largo y las reglas", async () => {
    mount();
    expect(await within(dialog()).findByText("2 de 20")).toBeInTheDocument();
    const [first, second] = items().map((item) => [...within(item).getAllByRole("button")[0]!.children].map((cell) => cell.textContent));
    // Nunca «De un catálogo · Filtro» en una celda (FRM-Catalogo-16).
    expect(first).toEqual(["1", "CUIT", "", "Texto", "Dato"]);
    expect(second).toEqual(["2", "Zona", "", "De un catálogo", "Filtro"]);
    const field = within(dialog()).getByRole("region", { name: "Campo 1 de 2" });
    expect(within(field).getByRole("textbox", { name: "Nombre" })).toHaveValue("CUIT");
    // Guardada, la clave queda fija: se lee, con su candado (130).
    expect(within(field).getByRole("textbox", { name: "Clave" })).toHaveAttribute("readonly");
    expect(within(field).getByRole("img", { name: "No cambia: el campo ya está guardado" })).toBeInTheDocument();
    expect(within(field).getByRole("button", { name: pickerName("Tipo") })).toHaveAccessibleName("Tipo Texto");
    expect(within(field).getByRole("textbox", { name: "Largo" })).toHaveValue("13");
    expect(within(field).getByRole("checkbox", { name: "Obligatorio" })).toBeChecked();
    expect(within(field).getByRole("checkbox", { name: "Único" })).toBeChecked();
    expect(await axe(dialog())).toHaveNoViolations();
  });

  it("agregar, subir, bajar y quitar: uno nuevo va con «—» y «Nuevo», su clave nace del nombre y nace opcional", async () => {
    const { user, result } = mount();
    await within(dialog()).findByText("2 de 20");
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    expect(within(dialog()).getByText("3 de 20")).toBeInTheDocument();
    const field = within(dialog()).getByRole("region", { name: "Nuevo campo" });
    expect(within(field).getByRole("textbox", { name: "Nombre" })).toHaveFocus();
    await user.paste("Plazo de pago");
    expect(within(field).getByRole("textbox", { name: "Clave" })).toHaveValue("plazo_de_pago");
    expect(within(items()[2]!).getByText("Nuevo")).toBeInTheDocument();
    expect(within(items()[2]!).getByRole("img", { name: "Sin dato" })).toBeInTheDocument();
    // Nace opcional: «Obligatorio» apagado, con su motivo (130).
    const required = within(field).getByRole("checkbox", { name: "Obligatorio" });
    expect(required).toHaveAttribute("aria-disabled", "true");
    expect(required).toHaveAccessibleDescription("Un campo nuevo nace opcional: para hacerlo obligatorio, todas las opciones activas necesitan un valor.");
    await user.click(within(dialog()).getByRole("button", { name: "Subir Plazo de pago" }));
    expect(names()).toEqual(["CUIT", "Plazo de pago", "Zona"]);
    await user.click(within(dialog()).getByRole("button", { name: "Subir Plazo de pago" }));
    expect(names()).toEqual(["Plazo de pago", "CUIT", "Zona"]);
    expect(within(dialog()).getByRole("button", { name: "Subir Plazo de pago" })).toBeDisabled();
    await user.click(within(dialog()).getByRole("button", { name: "Bajar Plazo de pago" }));
    expect(names()).toEqual(["CUIT", "Plazo de pago", "Zona"]);
    // Uno nuevo se quita sin preguntar.
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(names()).toEqual(["CUIT", "Zona"]);
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done).toEqual([proveedores]);
  });

  it("escribe en una copia hasta «Listo», que avisa si hay un campo nuevo; «Cancelar» y Esc la descartan", async () => {
    const first = mount();
    await first.user.clear(textbox("Nombre"));
    await first.user.paste("Cuit del proveedor");
    await first.user.click(within(dialog()).getByRole("button", { name: "Cancelar" }));
    expect(first.result).toEqual({ done: [], closed: 1 });
    expect(proveedores.fields[0]!.name).toBe("CUIT");
  });

  it("«Listo» deja los campos con el nuevo y avisa que se guarde el catálogo; un nuevo sin nada escrito no queda", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Plazo de pago");
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done).toHaveLength(1);
    expect(result.done[0]!.fields.map((field) => [field.id, field.name, field.key, field.required])).toEqual([
      ["f-cuit", "CUIT", "cuit", true], ["f-zona", "Zona", "zona", true], [null, "Plazo de pago", "plazo_de_pago", false]]);
    expect(await screen.findByText("Guardá el catálogo para cargar los valores de los campos nuevos.")).toBeInTheDocument();
  });

  it("Esc descarta la copia", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.keyboard("{Escape}");
    expect(result).toEqual({ done: [], closed: 1 });
  });

  it("llega al tope de 20 con su motivo en «Agregar campo»", async () => {
    const full = Array.from({ length: catalogFieldLimits.active }, (_, index) => saved(`f-${index}`, `Campo ${index + 1}`));
    mount({ value: { fields: full, confirmedRemovals: [] } });
    expect(await within(dialog()).findByText("20 de 20")).toBeInTheDocument();
    const add = within(dialog()).getByRole("button", { name: "Agregar campo" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    expect(add).toHaveAccessibleDescription("Llegó a 20 campos, el máximo de un catálogo.");
  });

  it("la clave nueva se escribe hasta guardar: choca con otra sin mirar mayúsculas, y con un lugar o una quitada suma un número", async () => {
    const { user } = mount({ removedKeys: ["plazo"] });
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Cuit");
    expect(textbox("Clave")).toHaveValue("cuit");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Ya la usa «CUIT».");
    await user.clear(textbox("Nombre"));
    await user.paste("Plazo");
    expect(textbox("Clave")).toHaveValue("plazo_2");
    await user.clear(textbox("Nombre"));
    await user.paste("Código");
    expect(textbox("Clave")).toHaveValue("codigo");
    await user.clear(textbox("Nombre"));
    await user.paste("Detail");
    expect(textbox("Clave")).toHaveValue("detail_2");
    // Escrita a mano, deja de seguir al nombre y lleva el tope del contrato (269).
    // Borrarla la devuelve al nombre; escribirla encima la deja fija hasta guardar.
    await user.clear(textbox("Clave"));
    expect(textbox("Clave")).toHaveValue("detail_2");
    await user.tripleClick(textbox("Clave"));
    await user.paste("Mi Clave");
    expect(textbox("Clave")).toHaveValue("miclave");
    expect(textbox("Clave")).toHaveAttribute("maxlength", String(catalogFieldLimits.key));
    expect(textbox("Nombre")).toHaveAttribute("maxlength", String(catalogFieldLimits.name));
    await user.type(textbox("Nombre"), "s");
    expect(textbox("Clave")).toHaveValue("miclave");
  });

  it("quitar uno guardado pregunta; con valores pide marcar la casilla, y si está en «En WhatsApp», lo dice", async () => {
    const { user, result } = mount({ presentation: { title: ["text"], description: ["field:f-zona"] } });
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    let question = screen.getByRole("alertdialog", { name: "Quitar «CUIT»" });
    expect(question).toHaveAccessibleDescription("Se quita de la tabla, de la plantilla y del Excel.");
    const confirm = within(question).getByRole("button", { name: "Quitar el campo" });
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    expect(confirm).toHaveAccessibleDescription("Marcá la confirmación para quitarlo.");
    await user.click(confirm);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(within(question).getByRole("checkbox", { name: "Sí, quitar el campo y sus 1.097 valores" }));
    await user.click(within(question).getByRole("button", { name: "Quitar el campo" }));
    expect(names()).toEqual(["Zona"]);
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    question = screen.getByRole("alertdialog", { name: "Quitar «Zona»" });
    expect(question).toHaveAccessibleDescription("Se quita de la tabla, de la plantilla y del Excel. También se saca de «En WhatsApp» de este catálogo.");
    expect(within(question).queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(within(question).getByRole("button", { name: "Cancelar" }));
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done).toEqual([{ fields: [zona], confirmedRemovals: ["f-cuit"] }]);
  });

  it("la ✕ de la pregunta de quitar es «Cancelar»: vuelve al campo sin cerrar «Campos de …» (FRM-Catalogo-Campos, «Quitar un campo»)", async () => {
    const { user, result } = mount();
    await within(dialog()).findByText("2 de 20");
    await user.click(within(items()[1]!).getAllByRole("button")[0]!);
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    const question = screen.getByRole("alertdialog", { name: "Quitar «Zona»" });
    await user.click(within(question).getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(within(dialog()).getByRole("region", { name: "Campo 2 de 2" })).toBeInTheDocument();
    expect(names()).toEqual(["CUIT", "Zona"]);
    expect(result.closed).toBe(0);
  });

  it("«Tipo» tiene el ancho de los demás campos (FRM-Catalogo-Campos)", async () => {
    mount();
    const field = await within(dialog()).findByRole("region", { name: "Campo 1 de 2" });
    expect(within(field).getByRole("button", { name: pickerName("Tipo") }).className).not.toMatch(/max-w-/);
  });

  it("el combo del catálogo abre con los primeros a mano activos, busca adentro de la lista y cerrado dice solo el catálogo (262)", async () => {
    const { user, result } = mount();
    await user.click(within(items()[1]!).getAllByRole("button")[0]!);
    const combo = within(dialog()).getByRole("button", { name: pickerName("Catálogo") });
    expect(combo).toHaveAccessibleName("Catálogo Zonas");
    expect(requests).toHaveLength(0);
    await user.click(combo);
    const productos = await screen.findByRole("option", { name: /^Productos/ });
    expect(productos).toHaveTextContent("10 opciones");
    expect(requests[0]!.searchParams.get("source")).toBe("Manual");
    expect(requests[0]!.searchParams.get("status")).toBe("Active");
    expect(screen.getByText("6 catálogos")).toBeInTheDocument();
    // El catálogo que se edita no es su propia fuente.
    const self = screen.getByRole("option", { name: /^Proveedores/ });
    expect(self).toHaveAttribute("aria-disabled", "true");
    const search = screen.getByRole("combobox");
    expect(search).toHaveFocus();
    await user.type(search, "zo");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2));
    expect(requests.at(-1)!.searchParams.get("search")).toBe("zo");
    await user.type(search, "rro");
    expect(await screen.findByText("Ningún catálogo coincide con «zorro».")).toBeInTheDocument();
    await user.clear(search);
    await user.click(await screen.findByRole("option", { name: /^Recargo por zona/ }));
    expect(combo).toHaveAccessibleName("Catálogo Recargo por zona");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done[0]!.fields[1]).toMatchObject({ sourceCatalogId: "c-recargo", sourceCatalogName: "Recargo por zona" });
  });

  it("cambiar el tipo deja solo lo que le sirve: el rango de un número, el catálogo de «De un catálogo»", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Número entero" }));
    expect(within(dialog()).queryByRole("textbox", { name: "Largo" })).not.toBeInTheDocument();
    await user.click(textbox("Desde"));
    await user.paste("0");
    await user.click(textbox("Hasta"));
    await user.paste("1.500");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent(/./);
    await user.clear(textbox("Hasta"));
    await user.paste("365");
    expect(within(dialog()).queryByRole("alert")).not.toBeInTheDocument();
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done[0]!.fields[0]).toMatchObject({ type: "WholeNumber", maxLength: "", min: "0", max: "365" });
  });

  it("quitar un campo guardado y agregar otro con su nombre usa «_2», y escribir una clave reservada o quitada frena «Listo» (KAN-174)", async () => {
    const { user, result } = mount();
    await user.click(within(items()[1]!).getAllByRole("button")[0]!);
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(screen.getByRole("alertdialog", { name: "Quitar «Zona»" })).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Zona");
    expect(textbox("Clave")).toHaveValue("zona_2");

    await user.tripleClick(textbox("Clave"));
    await user.paste("code");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Esa clave está reservada.");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);

    await user.tripleClick(textbox("Clave"));
    await user.paste("zona");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Ya la usó un campo quitado.");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);

    await user.clear(textbox("Clave"));
    expect(textbox("Clave")).toHaveValue("zona_2");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done[0]!.fields.map((field) => field.key)).toEqual(["cuit", "zona_2"]);
  });

  it("frena «Listo» y enfoca el campo si falta el catálogo, el largo sale de 1–300 o el mínimo supera al máximo (KAN-181)", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Región");
    await user.click(within(dialog()).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "De un catálogo" }));
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);
    const combo = within(dialog()).getByRole("button", { name: pickerName("Catálogo") });
    expect(combo).toHaveAttribute("aria-invalid", "true");
    expect(combo).toHaveFocus();
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Elegí un catálogo.");

    await user.click(within(dialog()).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Número entero" }));
    await user.click(textbox("Desde"));
    await user.paste("10");
    await user.click(textbox("Hasta"));
    await user.paste("5");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("El mínimo no puede ser mayor que el máximo.");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);

    await user.click(within(dialog()).getByRole("button", { name: pickerName("Tipo") }));
    await user.click(await screen.findByRole("option", { name: "Texto" }));
    await user.click(textbox("Largo"));
    await user.paste("400");
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Puede ir de 1 a 300.");
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);
  });

  it("la clave repetida que frenó «Listo» se va del primero al cambiar el nombre del segundo: no queda fija (KAN-181)", async () => {
    const { user, result } = mount();
    for (let index = 0; index < 2; index++) {
      await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
      await user.paste("Rubro");
    }
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Ya la usa «Rubro».");
    await user.click(within(items()[3]!).getAllByRole("button")[0]!);
    await user.clear(textbox("Nombre"));
    await user.paste("Rubro 2");
    await user.click(within(items()[2]!).getAllByRole("button")[0]!);
    expect(textbox("Nombre")).toHaveValue("Rubro");
    expect(within(dialog()).queryByRole("alert")).not.toBeInTheDocument();
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done[0]!.fields.map((field) => field.key)).toEqual(["cuit", "zona", "rubro", "rubro_2"]);
  });

  it("agregar «Zona» y después quitar el guardado le da «zona_2» al nuevo, como el servidor; una clave escrita a mano queda (KAN-174)", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Zona");
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.paste("Otra zona");
    await user.tripleClick(textbox("Clave"));
    await user.paste("zona_vieja");
    await user.click(within(items()[1]!).getAllByRole("button")[0]!);
    await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));
    await user.click(within(screen.getByRole("alertdialog", { name: "Quitar «Zona»" })).getByRole("button", { name: "Quitar el campo" }));
    await user.click(within(items()[1]!).getAllByRole("button")[0]!);
    expect(textbox("Clave")).toHaveValue("zona_2");
    expect(within(dialog()).queryByRole("alert")).not.toBeInTheDocument();
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.done[0]!.fields.map((field) => field.key)).toEqual(["cuit", "zona_2", "zona_vieja"]);
  });

  it("un campo nuevo sin nombre dice solo «Escribí el nombre del campo.»: la clave nace de él (KAN-181)", async () => {
    const { user, result } = mount();
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    await user.click(within(dialog()).getByRole("checkbox", { name: "Único" }));
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(result.closed).toBe(0);
    expect(within(dialog()).getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["Escribí el nombre del campo."]);
  });

  it("muestra el contador al llegar al tope en nombre y en clave, y lo oculta antes del límite (KAN-167)", async () => {
    const { user } = mount();
    await within(dialog()).findByText("2 de 20");
    await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
    expect(within(dialog()).queryByText(`${catalogFieldLimits.name}/${catalogFieldLimits.name}`)).not.toBeInTheDocument();
    await user.paste("A".repeat(catalogFieldLimits.name + 15));
    expect(textbox("Nombre")).toHaveValue("A".repeat(catalogFieldLimits.name));
    expect(within(dialog()).getByText(`${catalogFieldLimits.name}/${catalogFieldLimits.name}`)).toBeInTheDocument();

    expect(within(dialog()).queryByText(`${catalogFieldLimits.key}/${catalogFieldLimits.key}`)).not.toBeInTheDocument();
    await user.click(textbox("Clave"));
    await user.clear(textbox("Clave"));
    await user.paste("a".repeat(catalogFieldLimits.key + 20));
    expect(textbox("Clave")).toHaveValue("a".repeat(catalogFieldLimits.key));
    expect(within(dialog()).getByText(`${catalogFieldLimits.key}/${catalogFieldLimits.key}`)).toBeInTheDocument();
  });

  describe("«Papel» (FRM-Catalogo-16)", () => {
    it("va en la pieza, después de las reglas, con «Dato» y «Filtro» y su ayuda en la (i) (262); elegirlo lo cambia en su columna y en «Listo»", async () => {
      const { user, result } = mount();
      await within(dialog()).findByText("2 de 20");
      const field = within(dialog()).getByRole("region", { name: "Campo 1 de 2" });
      const role = within(field).getByRole("button", { name: pickerName("Papel") });
      expect(role).toHaveAccessibleName("Papel Dato");
      expect(role).toHaveAccessibleDescription(
        "Filtro: decide qué opciones ve cada persona, o arma un filtro fijo de una pregunta. Dato: se muestra con la opción elegida. Los dos se guardan con la respuesta.");
      const labels = [...field.querySelectorAll("label")].map((label) => label.textContent);
      expect(labels.indexOf("Papel")).toBeGreaterThan(labels.indexOf("Reglas"));
      await user.click(role);
      expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["Dato", "Filtro"]);
      await user.click(screen.getByRole("option", { name: "Filtro" }));
      expect(within(field).getByRole("button", { name: pickerName("Papel") })).toHaveAccessibleName("Papel Filtro");
      expect([...within(items()[0]!).getAllByRole("button")[0]!.children].map((cell) => cell.textContent)).toEqual(["1", "CUIT", "", "Texto", "Filtro"]);
      expect(await axe(dialog())).toHaveNoViolations();
      await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
      expect(result.done[0]!.fields.map((item) => item.role)).toEqual(["Filter", "Filter"]);
    });

    it("un campo nuevo nace «Dato»", async () => {
      const { user } = mount();
      await user.click(within(dialog()).getByRole("button", { name: "Agregar campo" }));
      const field = within(dialog()).getByRole("region", { name: "Nuevo campo" });
      expect(within(field).getByRole("button", { name: pickerName("Papel") })).toHaveAccessibleName("Papel Dato");
    });

    it("en uso por un filtro, el motivo que rechazó el servidor va debajo de «Papel», y cambiarlo otra vez lo saca", async () => {
      const reason = "Lo usa un filtro de «Proveedores a consultar», de Visita a cliente.";
      const rejected = { ...zona, role: "Data" as const, errors: { role: reason } };
      const { user } = mount({ value: { fields: [cuit, rejected], confirmedRemovals: [] } });
      await user.click(within(dialog()).getByRole("button", { name: /Zona/ }));
      const field = within(dialog()).getByRole("region", { name: "Campo 2 de 2" });
      const role = within(field).getByRole("button", { name: pickerName("Papel") });
      expect(role).toHaveAttribute("aria-invalid", "true");
      expect(role).toHaveAccessibleDescription(expect.stringContaining(reason) as string);
      expect(within(field).getByRole("alert")).toHaveTextContent(reason);
      await user.click(role);
      await user.click(await screen.findByRole("option", { name: "Filtro" }));
      expect(within(field).queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("quien solo lee ve los mismos datos, sin editar, y lo cierra", async () => {
    const { user, result } = mount({ readOnly: true });
    expect(within(dialog()).queryByRole("button", { name: "Agregar campo" })).not.toBeInTheDocument();
    expect(within(dialog()).queryByRole("button", { name: "Quitar campo" })).not.toBeInTheDocument();
    expect(within(dialog()).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(dialog()).getByText("Hasta 13 caracteres")).toBeInTheDocument();
    expect(within(dialog()).getByText("Obligatorio · Único")).toBeInTheDocument();
    expect(within(dialog()).getByText("Papel")).toBeInTheDocument();
    await user.click(within(dialog()).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(result).toEqual({ done: [], closed: 1 });
  });

  describe("en el teléfono (M-FRM-Catalogo-Campos)", () => {
    let restore: () => void = () => {};
    beforeEach(() => { restore = asPhone(); });
    afterEach(() => restore());

    it("ocupa la pantalla: primero la lista y, al tocar un campo, el campo con «Volver a la lista»", async () => {
      const { user } = mount({ phone: true });
      const screenDialog = screen.getByRole("dialog", { name: "Campos" });
      expect(await within(screenDialog).findByText("Campos · 2 de 20")).toBeInTheDocument();
      const card = within(screenDialog).getAllByRole("listitem")[0]!;
      expect(within(card).getByText("Tipo")).toBeInTheDocument();
      expect(within(card).getByText("Texto")).toBeInTheDocument();
      // M-FRM-Catalogo-16: el papel, en su renglón, nunca junto al tipo con «·» (263).
      expect(within(card).getByText("Papel")).toBeInTheDocument();
      expect(within(card).getByText("Dato")).toBeInTheDocument();
      expect(within(within(screenDialog).getAllByRole("listitem")[1]!).getByText("Filtro")).toBeInTheDocument();
      expect(within(screenDialog).queryByText(/·\s*(Dato|Filtro)/)).not.toBeInTheDocument();
      await user.click(within(card).getByRole("button"));
      expect(screen.getByRole("dialog", { name: "Campo 1 de 2" })).toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("CUIT");
      await user.click(screen.getByRole("button", { name: "Volver a la lista" }));
      expect(screen.getByRole("dialog", { name: "Campos" })).toBeInTheDocument();
      expect(await axe(screen.getByRole("dialog"))).toHaveNoViolations();
    });

    it("la clave guardada empieza después del candado: el campo del teléfono lleva 14 de relleno", async () => {
      const { user } = mount({ phone: true });
      const screenDialog = screen.getByRole("dialog", { name: "Campos" });
      await user.click(within(within(screenDialog).getAllByRole("listitem")[0]!).getByRole("button"));
      expect(screen.getByRole("textbox", { name: "Clave" })).toHaveClass("pl-8", "max-md:pl-10");
      expect(screen.getByRole("img", { name: "No cambia: el campo ya está guardado" })).toHaveClass("left-3", "max-md:left-3.5");
    });

    it("quitar pregunta en una hoja sobre la pantalla del campo, con su ✕, que vuelve al campo (M-FRM-Catalogo-Campos, «Quitar un campo»)", async () => {
      const { user, result } = mount({ phone: true });
      const screenDialog = screen.getByRole("dialog", { name: "Campos" });
      await user.click(within(within(screenDialog).getAllByRole("listitem")[1]!).getByRole("button"));
      await user.click(screen.getByRole("button", { name: "Quitar campo" }));
      const question = screen.getByRole("alertdialog", { name: "Quitar «Zona»" });
      // La pantalla «Campo 2 de 2» sigue debajo de la hoja.
      expect(screen.getByText("Campo 2 de 2")).toBeInTheDocument();
      expect(screen.getByDisplayValue("Zona")).toBeInTheDocument();
      expect(within(question).getByRole("button", { name: "Quitar el campo" })).toBeInTheDocument();
      await user.click(within(question).getByRole("button", { name: "Cerrar" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Campo 2 de 2" })).toBeInTheDocument();
      // Confirmar la quita deja la lista sin el campo, en la misma pantalla.
      await user.click(screen.getByRole("button", { name: "Quitar campo" }));
      await user.click(within(screen.getByRole("alertdialog", { name: "Quitar «Zona»" })).getByRole("button", { name: "Quitar el campo" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue("Zona")).not.toBeInTheDocument();
      expect(result.closed).toBe(0);
    });

    it("«Listo» desde la lista del teléfono abre el campo inválido y marca su error (KAN-181)", async () => {
      const incomplete = { ...newFieldDraft(), localKey: "local-reg", name: "Región", key: "region", type: "Catalog" as const };
      const { user, result } = mount({ phone: true, value: { fields: [cuit, incomplete], confirmedRemovals: [] } });
      const listDialog = screen.getByRole("dialog", { name: "Campos" });
      await user.click(within(listDialog).getByRole("button", { name: "Listo" }));
      expect(result.closed).toBe(0);
      expect(screen.getByRole("dialog", { name: "Nuevo campo" })).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("Elegí un catálogo.");
    });
  });

  // KAN-304: si entra un guardado mientras el modal está abierto, reconcilia el id recién guardado en la copia abierta.
  it("si un campo nuevo se guarda con el modal abierto, «Listo» no falla con «Ya la usó un campo quitado» y conserva el id (KAN-304)", async () => {
    const newZona: CatalogFieldDraft = { ...newFieldDraft(), localKey: "local-zona", name: "Zona", key: "zona" };
    const savedZona = saved("f-zona", "Zona");
    const unsavedDraft: CatalogFieldsDraft = { fields: [cuit, newZona], confirmedRemovals: [] };
    const savedDraftValue: CatalogFieldsDraft = { fields: [cuit, savedZona], confirmedRemovals: [] };
    const result: { done: CatalogFieldsDraft[]; closed: number } = { done: [], closed: 0 };

    const { rerender } = renderWithProviders(
      <AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: () => {} }}>
        <CatalogFieldsDialog catalogId="c-proveedores" catalogName="Proveedores" value={unsavedDraft} removedKeys={[]}
          savedSync={null} initialKey="local-zona" onDone={(next) => result.done.push(next)} onClose={() => { result.closed++; }} />
      </AppChromeProvider>,
    );
    const user = userEvent.setup();
    expect(within(dialog()).getByRole("textbox", { name: "Clave" })).toHaveValue("zona");
    await user.clear(within(dialog()).getByRole("textbox", { name: "Nombre" }));
    await user.type(within(dialog()).getByRole("textbox", { name: "Nombre" }), "Zona Sur");

    rerender(
      <AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: () => {} }}>
        <CatalogFieldsDialog catalogId="c-proveedores" catalogName="Proveedores" value={savedDraftValue} removedKeys={[]}
          savedSync={{ round: 1, sent: unsavedDraft, identities: [{ localId: "local-zona", fieldId: "f-zona" }] }}
          initialKey="local-zona" onDone={(next) => result.done.push(next)} onClose={() => { result.closed++; }} />
      </AppChromeProvider>,
    );

    expect(await within(dialog()).findByRole("img", { name: "No cambia: el campo ya está guardado" })).toBeVisible();
    await user.click(within(dialog()).getByRole("button", { name: "Listo" }));
    expect(within(dialog()).queryByText("Ya la usó un campo quitado.")).not.toBeInTheDocument();
    expect(result.closed).toBe(1);
    expect(result.done[0]?.fields[1]).toMatchObject({ id: "f-zona", localKey: "f-zona", key: "zona", name: "Zona Sur" });
  });

  describe("un campo en uso por formularios (E14 F7)", () => {
    const precioConFormsRead = saved("f-precio", "Precio", {
      type: "DecimalNumber",
      inUse: true,
      usedIn: [
        { formId: "f-entrega", formName: "Entrega de pedido", fieldId: "q-prod", questionLabel: "Producto", version: "Active" },
        { formId: "f-visita", formName: "Visita a cliente", fieldId: "q-mat", questionLabel: "Material", version: "Draft" },
      ],
    });
    const precioSinFormsRead = saved("f-precio", "Precio", {
      type: "DecimalNumber",
      inUse: true,
      usedIn: null,
    });

    it("con `forms.read` muestra «Quitar «Precio»» con los formularios/preguntas e «Ir a la pregunta», sin quitar el campo", async () => {
      const { user, result } = mount({ value: { fields: [precioConFormsRead, zona], confirmedRemovals: [] } });
      await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));

      const inUseDialog = screen.getByRole("alertdialog", { name: "Quitar «Precio»" });
      expect(within(inUseDialog).getByText("El campo está en uso. Sacá esos usos para poder quitarlo.")).toBeVisible();
      expect(within(inUseDialog).getByText("«Producto» en Entrega de pedido, en la versión activa")).toBeVisible();
      expect(within(inUseDialog).getByText("«Material» en Visita a cliente, en el borrador")).toBeVisible();
      const links = within(inUseDialog).getAllByRole("link", { name: "Ir a la pregunta" });
      expect(links[0]).toHaveAttribute("href", "/org/formularios/f-entrega?question=q-prod");
      expect(links[1]).toHaveAttribute("href", "/org/formularios/f-visita?question=q-mat");
      expect(within(inUseDialog).queryByRole("button", { name: "Quitar el campo" })).not.toBeInTheDocument();
      expect(await axe(inUseDialog)).toHaveNoViolations();

      await user.click(within(inUseDialog).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(names()).toEqual(["Precio", "Zona"]);
      expect(result.closed).toBe(0);
    });

    it("sin `forms.read` (`usedIn: null`) avisa que está en uso sin nombrar formularios ni mostrar «Ir a la pregunta»", async () => {
      const { user } = mount({ value: { fields: [precioSinFormsRead, zona], confirmedRemovals: [] } });
      await user.click(within(dialog()).getByRole("button", { name: "Quitar campo" }));

      const inUseDialog = screen.getByRole("alertdialog", { name: "Quitar «Precio»" });
      expect(within(inUseDialog).getByText("El campo está en uso. Sacá esos usos para poder quitarlo.")).toBeVisible();
      expect(within(inUseDialog).queryByRole("link", { name: "Ir a la pregunta" })).not.toBeInTheDocument();
      expect(within(inUseDialog).queryByRole("button", { name: "Quitar el campo" })).not.toBeInTheDocument();
      expect(await axe(inUseDialog)).toHaveNoViolations();

      await user.click(within(inUseDialog).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
      expect(names()).toEqual(["Precio", "Zona"]);
    });

    it("en el teléfono (390 px y 320 px) abre la hoja «Quitar «Precio»» con «Ir a la pregunta» y «Cerrar» sin violaciones axe", async () => {
      const singleUse = saved("f-precio", "Precio", {
        type: "DecimalNumber",
        inUse: true,
        usedIn: [{ formId: "f-entrega", formName: "Entrega de pedido", fieldId: "q-prod", questionLabel: "Producto", version: "Active" }],
      });
      const restore = asPhone();
      try {
        const { user } = mount({ phone: true, value: { fields: [singleUse, zona], confirmedRemovals: [] } });
        const screenDialog = screen.getByRole("dialog", { name: "Campos" });
        await user.click(within(within(screenDialog).getAllByRole("listitem")[0]!).getByRole("button"));
        await user.click(screen.getByRole("button", { name: "Quitar campo" }));

        const sheet = screen.getByRole("alertdialog", { name: "Quitar «Precio»" });
        expect(within(sheet).getByText(/El campo está en uso\. Sacá esos usos para poder quitarlo\./)).toBeVisible();
        expect(within(sheet).getByText(/«Producto» en Entrega de pedido, en la versión activa/)).toBeVisible();
        expect(within(sheet).getByRole("link", { name: "Ir a la pregunta" })).toHaveAttribute("href", "/org/formularios/f-entrega?question=q-prod");
        expect(await axe(sheet)).toHaveNoViolations();
        await user.click(within(sheet).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      } finally { restore(); }
    });
  });
});
