import { File as FetchFile } from "node:buffer";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { server } from "@/test/mocks/server";
import { choose, pickerName } from "@/test/picker";
import { asPhone } from "@/test/utils/phone";
import { saveBlobAs } from "@/shared/lib/saveFile";
import type { FormCatalogFieldDetail, FormCatalogImportErrorRow, FormCatalogImportPreviewResponse, FormCatalogItemRow, FormCatalogResponse } from "../../api/types";
import { formsOwner, mountForms, withoutFields } from "../../test/support";

// La plantilla se guarda en el disco: acá solo se mira con qué nombre.
vi.mock("@/shared/lib/saveFile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/saveFile")>();
  const saveBlobAs = vi.fn();
  return {
    ...actual,
    saveBlobAs,
    saveResponseAs: async (response: Response, fallback: string) => {
      saveBlobAs(await response.blob(), actual.contentDispositionFileName(response.headers.get("content-disposition"), fallback));
    },
  };
});

const base = "/api/organization/forms/catalogs";
const catalog: FormCatalogResponse = {
  id: "c-prov", name: "Proveedores", source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
  itemCounts: { total: 1097, active: 1097 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 7, ...withoutFields(),
};
const items: FormCatalogItemRow[] = [
  { id: "i-1", position: 1, text: "Abrasivos del Sur", code: "PRV-0001", detail: "CUIT 30-71234567-1", value: null, isActive: true, textRepeated: false, fields: {} },
];

function paged<T>(rows: readonly T[], page: number, totalCount: number, pageSize = 10) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  return { items: [...rows], page, pageSize, totalCount, totalPages, hasPrevious: page > 1, hasNext: page < totalPages };
}

const errorsPage1: FormCatalogImportErrorRow[] = [
  { row: 37, column: "code", code: "Forms.Catalog.DuplicateCode", otherRow: 52 },
  { row: 88, column: "text", code: "Forms.Catalog.ItemTextTooLong" },
  { row: 90, column: "code", code: "Forms.Catalog.ItemTextTooLong" },
];
const errorsPage2: FormCatalogImportErrorRow[] = [{ row: 415, column: "code", code: "Forms.Catalog.DuplicateCode", otherRow: 477 }];

// Tablero FRM-Catalogo-Importar, «Revisión»: proveedores.xlsx, 1.106 filas leídas y 1.084 sin cambios.
function previewOf(page: number, overrides: Partial<FormCatalogImportPreviewResponse> = {}): FormCatalogImportPreviewResponse {
  return {
    version: 7, sha256: "a1b2c3", sheetName: "Hoja 1", rowsRead: 1106, unchanged: 1084, errorRows: 12, deactivationShare: 0.003, errorShare: 0.011,
    confirmDeactivations: false, confirmErrors: false,
    errors: paged(page === 1 ? errorsPage1 : errorsPage2, page, 12),
    added: paged([{ row: 1098, code: "PRV-1098", text: "Bulones Mar del Plata" }], page, 1),
    changed: paged([
      { row: 11, code: "PRV-0010", column: "text", before: "Cementos del Plata", after: "Cementos del Plata S.A." },
      { row: 11, code: "PRV-0010", column: "detail", before: "CUIT 30-69001234-8", after: "CUIT 30-69001234-9" },
    ], page, 2),
    deactivated: paged([{ code: "PRV-0005", text: "Aluminios Cuyo" }], page, 1),
    ...overrides,
  };
}

interface Sent { mode: string; version: string; page: string | null; fileName: string; fileText: string }
interface Applied { mode: string; version: string; sha256: string; skipErrorRows: string; confirmedDeactivations: string; idempotencyKey: string | null }
let previews: Sent[] = [];
let applies: Applied[] = [];
let catalogReads = 0;

function serve({ preview = (page: number) => HttpResponse.json(previewOf(page)), apply = () => HttpResponse.json({ version: 8 }), current = () => catalog }: {
  preview?: (page: number) => Response; apply?: () => Response; current?: () => FormCatalogResponse;
} = {}) {
  previews = []; applies = []; catalogReads = 0;
  server.use(
    http.get(`${base}/c-prov`, () => { catalogReads++; return HttpResponse.json(current()); }),
    http.get(`${base}/c-prov/items`, () => HttpResponse.json(paged(items, 1, 1))),
    http.post(`${base}/c-prov/imports/previews`, async ({ request }) => {
      const form = await request.formData();
      const file = form.get("file") as File;
      const page = form.get("page") as string | null;
      previews.push({ mode: String(form.get("mode")), version: String(form.get("version")), page, fileName: file.name, fileText: await file.text() });
      return preview(Number(page ?? 1));
    }),
    http.post(`${base}/c-prov/imports`, async ({ request }) => {
      const form = await request.formData();
      applies.push({ mode: String(form.get("mode")), version: String(form.get("version")), sha256: String(form.get("sha256")), skipErrorRows: String(form.get("skipErrorRows")),
        confirmedDeactivations: String(form.get("confirmedDeactivations")), idempotencyKey: request.headers.get("Idempotency-Key") });
      return apply();
    }),
  );
}

async function openImport() {
  const mounted = mountForms(formsOwner, "/org/formularios/catalogos/c-prov?tab=options");
  await screen.findByRole("textbox", { name: "Texto de Abrasivos del Sur" });
  await mounted.user.click(screen.getByRole("button", { name: "Importar" }));
  const dialog = await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" });
  return { ...mounted, dialog };
}

async function reviewFile(mounted: Awaited<ReturnType<typeof openImport>>) {
  const { user, dialog } = mounted;
  fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [new FetchFile(["xlsx"], "proveedores.xlsx")] } });
  expect(within(dialog).getByText("proveedores.xlsx")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
  await within(dialog).findByText("Filas leídas");
}

const problem = (status: number, code: string, detail: string) =>
  HttpResponse.json({ status, code, title: "Error", detail }, { status, headers: { "Content-Type": "application/problem+json" } });

beforeAll(async () => { await import("../../pages/CatalogEditorPage"); });
// El multipart viaja con el `fetch` de Node: el `FormData` y el `File` de jsdom no le llegan enteros.
beforeEach(async () => {
  const nativeForm = await new Request("http://localhost/form", { method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" }, body: "--test--\r\n" }).formData();
  vi.stubGlobal("FormData", nativeForm.constructor);
  vi.stubGlobal("File", FetchFile);
  serve();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("Importar opciones en el teléfono (M-V4A-Importar)", () => {
  async function openFromMenu() {
    asPhone();
    const mounted = mountForms(formsOwner, "/org/formularios/catalogos/c-prov?tab=options");
    await screen.findByText("Abrasivos del Sur", { selector: "li *" });
    const trigger = screen.getByRole("button", { name: "Acciones de Proveedores" });
    await mounted.user.click(trigger);
    return { ...mounted, trigger };
  }

  it("se abre desde el ⋮ de «Opciones», se pega en un cuadro de texto que se puede corregir y, al cerrar, el foco vuelve al ⋮", async () => {
    const { user, trigger } = await openFromMenu();
    await user.click(await screen.findByRole("menuitem", { name: "Importar" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" });
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    await choose(user, "Desde", "Pegar desde Excel");
    const box = within(dialog).getByRole("textbox", { name: "Filas pegadas" });
    expect(box).toHaveAttribute("placeholder", "Código, Texto, Detalle");
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(box).toHaveAccessibleDescription("Pegá las filas.");
    await user.click(box);
    await user.paste("PRV-1098\tBulones Mar del Plat");
    await user.keyboard("a");
    expect(box).toHaveValue("PRV-1098\tBulones Mar del Plata");
    expect(within(within(dialog).getByRole("table", { name: "Filas pegadas" })).getByText("Bulones Mar del Plata")).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("la revisión lista cada fila con su problema y cada cambio con su antes y su después, sin tablas de cinco columnas", async () => {
    const { user } = await openFromMenu();
    await user.click(await screen.findByRole("menuitem", { name: "Importar" }));
    const dialog = await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" });
    fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [new FetchFile(["xlsx"], "proveedores.xlsx")] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    const errors = await within(dialog).findByRole("list", { name: "Errores" });
    expect(within(errors).getAllByRole("listitem")[0]).toHaveTextContent("Fila 37CódigoEstá repetido en la fila 52.");
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("tab", { name: /^Cambios/ }));
    const changes = within(within(dialog).getByRole("list", { name: "Cambios" })).getAllByRole("listitem");
    expect(changes[0]).toHaveTextContent("Fila 11PRV-0010TextoAntesCementos del PlataDespuésCementos del Plata S.A.");
    // La misma fila no se repite en su segundo cambio.
    expect(changes[1]).not.toHaveTextContent("Fila 11");
    await user.click(within(dialog).getByRole("button", { name: /^Aplicar sin/ }));
    await waitFor(() => expect(applies).toHaveLength(1));
  });

  it("con cambios sin guardar queda apagado, con su motivo", async () => {
    asPhone();
    const { user } = mountForms(formsOwner, "/org/formularios/catalogos/c-prov?tab=options");
    await screen.findByText("Abrasivos del Sur", { selector: "li *" });
    await user.click(screen.getByRole("button", { name: "Borrar Abrasivos del Sur" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar opción" }));
    await user.click(screen.getByRole("button", { name: "Acciones de Proveedores" }));
    const action = await screen.findByRole("menuitem", { name: "Importar" });
    expect(action).toHaveAttribute("aria-disabled", "true");
    expect(action).toHaveAccessibleDescription("Guardá o descartá los cambios antes de importar.");
  });
});

describe("ImportDialog (FRM-Catalogo-Importar)", () => {
  it("«Desde» va en la pieza (262): pegar arma la grilla del catálogo, marca «Pegá las filas.», deja afuera una columna ajena y revisa lo pegado como un CSV que agrega", async () => {
    const mounted = await openImport();
    const { user, dialog } = mounted;
    expect(within(dialog).getByRole("button", { name: pickerName("Desde") })).toHaveTextContent("Subir un archivo");
    // La (i) de cada renglón describe su campo (pantallas-y-ui).
    expect(within(dialog).getByRole("button", { name: pickerName("Desde") })).toHaveAccessibleDescription(/Pegar suma filas al catálogo/);
    expect(within(dialog).getByRole("button", { name: "Elegir archivo" })).toHaveAccessibleDescription("XLSX o CSV en UTF-8, de hasta 10 MiB y 10.000 filas.");
    await choose(user, "Desde", "Pegar desde Excel");

    const grid = within(dialog).getByRole("table", { name: "Filas pegadas" });
    expect(within(grid).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Código", "Texto", "Detalle"]);
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Pegá las filas.");
    expect(previews).toHaveLength(0);

    await user.click(within(dialog).getByRole("textbox", { name: "Pegá acá las filas" }));
    await user.paste("Código\tTexto\tDetalle\tRubro\nPRV-1098\tBulones Mar del Plata\tCUIT 30-71567890-2\tBulones\nPRV-1099\tCerámicos \"Neuquén\"\t\tBulones\n");
    const filled = within(dialog).getByRole("table", { name: "Filas pegadas" });
    expect(within(filled).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Código", "Texto", "Detalle", "Rubro"]);
    expect(within(filled).getAllByRole("row")).toHaveLength(3);
    expect(within(dialog).getByText("«Rubro» no es una columna del catálogo: no se manda.")).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();

    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    await within(dialog).findByText("Filas leídas");
    expect(previews).toEqual([{ mode: "Append", version: "7", page: "1", fileName: "filas-pegadas.csv",
      fileText: '"Code","Text","Detail"\r\n"PRV-1098","Bulones Mar del Plata","CUIT 30-71567890-2"\r\n"PRV-1099","Cerámicos ""Neuquén""",""' }]);
    // Desde «Revisar», el origen no cambia: hay que cancelar y volver a importar.
    expect(within(dialog).getByRole("button", { name: pickerName("Desde") })).toHaveAttribute("aria-disabled", "true");
    expect(within(dialog).getByRole("button", { name: "Limpiar" })).toHaveAttribute("aria-disabled", "true");
  });

  it("subir un archivo: «Revisar» sin archivo marca el campo; la revisión trae el archivo, la hoja y las listas con su segunda página, «Tiene más de 30 caracteres.» en una fila y «Cambios» lado a lado", async () => {
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Elegí un archivo.");

    await reviewFile(mounted);
    expect(previews).toEqual([expect.objectContaining({ mode: "Replace", version: "7", page: "1", fileName: "proveedores.xlsx" })]);
    for (const text of ["proveedores.xlsx", "Hoja 1", "1.106", "1.084"]) expect(within(dialog).getAllByText(text).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole("tab", { name: "Errores 12" })).toHaveAttribute("aria-selected", "true");
    const errors = within(dialog).getByRole("table", { name: "Errores" });
    expect(within(errors).getByRole("row", { name: "88 Texto Tiene más de 30 caracteres." })).toBeVisible();
    // Un código largo dice el tope del código, no el del texto.
    expect(within(errors).getByRole("row", { name: "90 Código Tiene más de 40 caracteres." })).toBeVisible();
    expect(within(errors).getByRole("row", { name: "37 Código Está repetido en la fila 52." })).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" })).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Página siguiente" }));
    await within(dialog).findByRole("row", { name: "415 Código Está repetido en la fila 477." });
    expect(previews.at(-1)).toEqual(expect.objectContaining({ page: "2", mode: "Replace", fileName: "proveedores.xlsx" }));

    await user.click(within(dialog).getByRole("tab", { name: "Cambios 2" }));
    await waitFor(() => expect(previews.at(-1)?.page).toBe("1"));
    const changes = await within(dialog).findByRole("table", { name: "Cambios" });
    expect(within(changes).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Fila", "Código", "Columna", "Antes", "Después"]);
    expect(within(changes).getByRole("row", { name: "11 PRV-0010 Texto Cementos del Plata Cementos del Plata S.A." })).toBeVisible();
    expect(within(changes).getByRole("row", { name: "Detalle CUIT 30-69001234-8 CUIT 30-69001234-9" })).toBeVisible();
    expect(await axe(dialog)).toHaveNoViolations();
  });

  it("con muchas bajas, aplicar espera «Dar de baja 412 opciones»; manda la cantidad confirmada y el editor vuelve a leer el catálogo", async () => {
    serve({ preview: (page) => HttpResponse.json(previewOf(page, { confirmDeactivations: true, deactivationShare: 0.38, deactivated: paged([{ code: "PRV-0005", text: "Aluminios Cuyo" }], page, 412) })) });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    expect(within(dialog).getByRole("tab", { name: "Bajas 412" })).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByText("Antes de aplicar")).toBeVisible();
    const applyButton = within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" });
    expect(applyButton).toHaveAttribute("aria-disabled", "true");
    expect(applyButton).toHaveAccessibleDescription("Confirmá las bajas para aplicar.");
    await user.click(applyButton);
    expect(applies).toHaveLength(0);

    const readsBefore = catalogReads;
    await user.click(within(dialog).getByRole("checkbox", { name: /^Dar de baja 412 opciones \(el 38\s?%\)\.$/ }));
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Importar opciones a «Proveedores»" })).not.toBeInTheDocument());
    expect(applies).toEqual([{ mode: "Replace", version: "7", sha256: "a1b2c3", skipErrorRows: "true", confirmedDeactivations: "412", idempotencyKey: expect.any(String) }]);
    expect(await screen.findByText("Importamos las opciones.")).toBeVisible();
    await waitFor(() => expect(catalogReads).toBeGreaterThan(readsBefore));
  });

  it("al aplicar, la versión que respondió queda en el catálogo: importar de nuevo enseguida revisa con ella aunque el editor no terminó de releer", async () => {
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    // La relectura del editor después de aplicar tarda hasta el final de la prueba.
    let release = () => {};
    const reread = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(`${base}/c-prov`, async () => { await reread; return HttpResponse.json({ ...catalog, version: 8 }); }));
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" }));
    expect(await screen.findByText("Importamos las opciones.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Importar opciones a «Proveedores»" })).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Importar" }));
    const again = await screen.findByRole("dialog", { name: "Importar opciones a «Proveedores»" });
    await reviewFile({ ...mounted, dialog: again });
    expect(previews.map((sent) => sent.version)).toEqual(["7", "8"]);
    release();
  });

  it("con muchas filas con error, aplicar espera «Aplicar sin las 140 filas con errores» y no da de baja sin confirmar", async () => {
    serve({ preview: (page) => HttpResponse.json(previewOf(page, { confirmErrors: true, errorRows: 140, errorShare: 0.13, errors: paged(errorsPage1, page, 140) })) });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    expect(within(dialog).getByRole("tab", { name: "Errores 140" })).toHaveAttribute("aria-selected", "true");
    const applyButton = within(dialog).getByRole("button", { name: "Aplicar sin las 140 filas con errores" });
    expect(applyButton).toHaveAccessibleDescription("Confirmá que se aplica sin esas filas.");
    await user.click(within(dialog).getByRole("checkbox", { name: /^Aplicar sin las 140 filas con errores \(el 13\s?%\)\.$/ }));
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 140 filas con errores" }));
    await waitFor(() => expect(applies).toHaveLength(1));
    expect(applies[0]).toEqual(expect.objectContaining({ skipErrorRows: "true", confirmedDeactivations: "0" }));
  });

  it("si cada fila con error tiene varios errores, la confirmación y el botón cuentan filas con error (`errorRows`) y no errores individuales (KAN-148)", async () => {
    serve({ preview: (page) => HttpResponse.json(previewOf(page, { confirmErrors: true, errorRows: 10, errorShare: 0.1, errors: paged(errorsPage1, page, 20) })) });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    expect(within(dialog).getByRole("tab", { name: "Errores 20" })).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByRole("checkbox", { name: /^Aplicar sin las 10 filas con errores \(el 10\s?%\)\.$/ })).toBeVisible();
    await user.click(within(dialog).getByRole("checkbox", { name: /^Aplicar sin las 10 filas con errores \(el 10\s?%\)\.$/ }));
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 10 filas con errores" }));
    await waitFor(() => expect(applies).toHaveLength(1));
    expect(applies[0]).toEqual(expect.objectContaining({ skipErrorRows: "true" }));
  });

  it("un archivo vacío se frena antes de mandarlo, sin proponer bajas, y deja el origen destrabado", async () => {
    const { user, dialog } = await openImport();
    fireEvent.change(dialog.querySelector("input[type=file]")!, { target: { files: [new File([], "vacio.csv", { type: "text/csv" })] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(await within(dialog).findByText("El archivo está vacío. Elegí uno con opciones.")).toBeVisible();
    expect(previews).toEqual([]);
    expect(within(dialog).getByRole("button", { name: "Cambiar" })).not.toHaveAttribute("aria-disabled");
  });

  it("un archivo de más de 10 MiB se frena antes de subir y deja el origen destrabado para elegir otro (KAN-146)", async () => {
    const mounted = await openImport();
    const { user, dialog } = mounted;
    const huge = new FetchFile(["x"], "enorme.xlsx");
    Object.defineProperty(huge, "size", { value: 10 * 1024 * 1024 + 1 });
    fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [huge] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("El archivo pasa los topes.");
    expect(previews).toHaveLength(0);
    // El origen no quedó trabado: se puede cambiar el archivo y revisar de nuevo.
    expect(within(dialog).getByRole("button", { name: "Cambiar" })).not.toHaveAttribute("aria-disabled", "true");
    expect(within(dialog).getByRole("button", { name: pickerName("Desde") })).not.toHaveAttribute("aria-disabled", "true");
    await reviewFile(mounted);
    expect(previews).toHaveLength(1);
  });

  it("si el servidor responde 413 FileInvalid en file, muestra el error en el campo y destraba el origen (KAN-146)", async () => {
    let first = true;
    serve({
      preview: (page) => {
        if (first) {
          first = false;
          return HttpResponse.json({
            status: 413, code: "Forms.CatalogImport.FileInvalid", title: "Datos inválidos", detail: "El archivo no es un XLSX ni un CSV en UTF-8.",
            errors: { file: ["El archivo pasa los topes."] },
          }, { status: 413, headers: { "Content-Type": "application/problem+json" } });
        }
        return HttpResponse.json(previewOf(page));
      },
    });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [new FetchFile(["xlsx"], "grande.xlsx")] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("El archivo pasa los topes.");
    expect(within(dialog).getByRole("button", { name: "Cambiar" })).not.toHaveAttribute("aria-disabled", "true");
    expect(within(dialog).getByRole("button", { name: pickerName("Desde") })).not.toHaveAttribute("aria-disabled", "true");
    await reviewFile(mounted);
    expect(previews).toHaveLength(2);
  });

  // Un 413 sin `errors`, como el de un back anterior o un proxy, y un 408 de una subida que tardó demasiado (KAN-147).
  it.each([
    { status: 413, detail: "La solicitud es demasiado grande.", text: "El archivo pasa los topes." },
    { status: 408, detail: "La solicitud tardó demasiado.", text: "La subida tardó demasiado. Probá con una conexión más rápida o con menos filas." },
  ])("un $status sin `errors` dice en el campo «$text» y destraba el origen (KAN-146)", async ({ status, detail, text }) => {
    let first = true;
    serve({
      preview: (page) => {
        if (!first) return HttpResponse.json(previewOf(page));
        first = false;
        return problem(status, "Request.Invalid", detail);
      },
    });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [new FetchFile(["xlsx"], "grande.xlsx")] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
    expect(within(dialog).getByRole("button", { name: "Cambiar" })).not.toHaveAttribute("aria-disabled", "true");
    await reviewFile(mounted);
    expect(previews).toHaveLength(2);
  });

  it("con un back anterior, que no manda `errorRows`, la confirmación y el botón cuentan los errores y se puede aplicar (ADR 0060)", async () => {
    serve({
      preview: (page) => {
        const old: Record<string, unknown> = { ...previewOf(page, { confirmErrors: true, errorShare: 0.1, errors: paged(errorsPage1, page, 20) }) };
        delete old.errorRows;
        return HttpResponse.json(old);
      },
    });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    await user.click(within(dialog).getByRole("checkbox", { name: /^Aplicar sin las 20 filas con errores \(el 10\s?%\)\.$/ }));
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 20 filas con errores" }));
    await waitFor(() => expect(applies).toHaveLength(1));
    expect(applies[0]).toEqual(expect.objectContaining({ skipErrorRows: "true" }));
  });

  it("el 409: «Otra persona guardó el catálogo. Revisá de nuevo.», y «Revisar de nuevo» revisa el mismo archivo con la versión de ahora", async () => {
    let version = 7;
    serve({ apply: () => problem(409, "General.ConcurrencyConflict", "Otra persona cambió el catálogo."), current: () => ({ ...catalog, version }) });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    version = 8;
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Otra persona guardó el catálogo. Revisá de nuevo.");
    await user.click(within(dialog).getByRole("button", { name: "Revisar de nuevo" }));
    await waitFor(() => expect(previews).toHaveLength(2));
    expect(previews[1]).toEqual(expect.objectContaining({ version: "8", page: "1", fileName: "proveedores.xlsx", mode: "Replace" }));
    expect(await within(dialog).findByRole("button", { name: "Aplicar sin las 12 filas con errores" })).toBeVisible();
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("«Revisar de nuevo» con el catálogo que ya no está: el 404 va solo en la franja del diálogo, no también abajo", async () => {
    serve({ apply: () => problem(409, "General.ConcurrencyConflict", "Otra persona cambió el catálogo.") });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" }));
    await within(dialog).findByRole("alert");
    server.use(http.get(`${base}/c-prov`, () => problem(404, "Forms.Catalog.NotFound", "Ese catálogo ya no está.")));
    await user.click(within(dialog).getByRole("button", { name: "Revisar de nuevo" }));
    expect(await within(dialog).findByText("Ese catálogo ya no está.")).toBeVisible();
    expect(screen.getAllByText("Ese catálogo ya no está.")).toHaveLength(1);
  });

  it("otra importación en curso (Busy): la franja con su texto y solo «Cerrar»", async () => {
    serve({ apply: () => problem(409, "Forms.CatalogImport.Busy", "Ya tenés una importación o una exportación en curso. Probá en un momento.") });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);
    await user.click(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Ya tenés una importación o una exportación en curso. Probá en un momento.");
    const footer = dialog.querySelector<HTMLElement>("[data-slot=dialog-footer]")!;
    expect(within(footer).getAllByRole("button").map((button) => button.textContent)).toEqual(["Cerrar"]);
    await user.click(within(footer).getByRole("button", { name: "Cerrar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Importar opciones a «Proveedores»" })).not.toBeInTheDocument());
  });

  it("un valor ambiguo de un catálogo decimal dice las dos formas de escribirlo", async () => {
    serve({
      current: () => ({ ...catalog, valueType: "DecimalNumber" }),
      preview: (page) => HttpResponse.json(previewOf(page, { errorRows: 1, errors: paged([{ row: 3, column: "value", code: "Forms.CatalogImport.ValueAmbiguous", value: "1.500" }], page, 1) })),
    });
    const mounted = await openImport();
    await reviewFile(mounted);
    expect(within(mounted.dialog).getByRole("row", { name: "3 Valor «1.500» se lee de dos formas. Escribí 1500 o 1,5." })).toBeVisible();
  });

  it("mientras cambia de página en la revisión, deshabilita pestañas y paginador sin mandar otro preview (KAN-157)", async () => {
    let resolvePage2 = (_response: Response) => {};
    let calls = 0;
    serve({
      preview: (page) => {
        calls++;
        if (calls === 1) return HttpResponse.json(previewOf(page));
        return new Promise<Response>((resolve) => { resolvePage2 = resolve; }) as unknown as Response;
      },
    });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);

    await user.click(within(dialog).getByRole("button", { name: "Página siguiente" }));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Página siguiente" })).toBeDisabled());
    expect(within(dialog).getByRole("button", { name: "Página anterior" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: pickerName("Filas por página") })).toBeDisabled();
    expect(within(dialog).getByRole("tab", { name: "Altas 1" })).toBeDisabled();
    await user.click(within(dialog).getByRole("tab", { name: "Altas 1" }));
    expect(previews).toHaveLength(2);

    resolvePage2(HttpResponse.json(previewOf(2)));
    await waitFor(() => expect(within(dialog).getByText("Página 2 de 2")).toBeVisible());
    expect(within(dialog).getByRole("tab", { name: "Altas 1" })).toBeEnabled();
  });

  it("si cambiar de página en la revisión responde Busy (409), avisa en la franja pero conserva «Aplicar» (KAN-157)", async () => {
    let calls = 0;
    serve({
      preview: (page) => ++calls === 1
        ? HttpResponse.json(previewOf(page))
        : problem(409, "Forms.CatalogImport.Busy", "Ya tenés una importación o una exportación en curso. Probá en un momento."),
    });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await reviewFile(mounted);

    await user.click(within(dialog).getByRole("button", { name: "Página siguiente" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Ya tenés una importación o una exportación en curso. Probá en un momento.");
    expect(within(dialog).getByRole("button", { name: "Aplicar sin las 12 filas con errores" })).toBeVisible();
  });
});

describe("ImportDialog con los campos del catálogo (E13, FRM-Catalogo-Importar con una columna más por campo)", () => {
  const field = (id: string, key: string, name: string, type: FormCatalogFieldDetail["type"], isActive = true): FormCatalogFieldDetail =>
    ({ id, key, name, type, required: false, unique: false, isActive, valuesCount: 0, inUse: false });
  const withFields: FormCatalogResponse = { ...catalog, fields: [field("f-cuit", "cuit", "CUIT", "Text"), field("f-viejo", "viejo", "Viejo", "Text", false),
    field("f-plazo", "plazo_de_pago", "Plazo de pago", "WholeNumber"), field("f-iva", "retiene_iva", "Retiene IVA", "YesNo")] };
  const headers = (dialog: HTMLElement) => within(within(dialog).getByRole("table", { name: "Filas pegadas" })).getAllByRole("columnheader");

  async function pasteInto(mounted: Awaited<ReturnType<typeof openImport>>, text: string) {
    await choose(mounted.user, "Desde", "Pegar desde Excel");
    await mounted.user.click(within(mounted.dialog).getByRole("textbox", { name: "Pegá acá las filas" }));
    await mounted.user.paste(text);
  }

  it("la grilla trae una columna por campo activo antes del detalle; con encabezados, un campo se reconoce por su nombre o por su clave, y una columna que no es de ningún campo sigue en rojo", async () => {
    serve({ current: () => withFields });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    await choose(user, "Desde", "Pegar desde Excel");
    expect(headers(dialog).map((header) => header.textContent)).toEqual(["Código", "Texto", "CUIT", "Plazo de pago", "Retiene IVA", "Detalle"]);

    await user.click(within(dialog).getByRole("textbox", { name: "Pegá acá las filas" }));
    await user.paste("Código\tTexto\tplazo_de_pago\tcuit\tRubro\nPRV-1098\tBulones Mar del Plata\t30\t30-71567890-2\tBulones\n");
    expect(headers(dialog).map((header) => header.textContent)).toEqual(["Código", "Texto", "CUIT", "Plazo de pago", "Retiene IVA", "Detalle", "Rubro"]);
    const [rubro] = headers(dialog).slice(-1);
    expect(rubro).toHaveClass("text-[var(--peligro)]");
    expect(headers(dialog).filter((header) => header.classList.contains("text-[var(--peligro)]"))).toEqual([rubro]);
    expect(within(dialog).getByText("«Rubro» no es una columna del catálogo: no se manda.")).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "PRV-1098 Bulones Mar del Plata 30-71567890-2 30 Bulones" })).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    await within(dialog).findByText("Filas leídas");
    expect(previews.map((sent) => sent.fileText)).toEqual(['"Code","Text","cuit","plazo_de_pago"\r\n"PRV-1098","Bulones Mar del Plata","30-71567890-2","30"']);
  });

  it("sin encabezados, las celdas llenan los campos en el orden de la plantilla y cada uno viaja con su clave", async () => {
    serve({ current: () => withFields });
    const mounted = await openImport();
    await pasteInto(mounted, "PRV-1098\tBulones Mar del Plata\t30-71567890-2\t30\tSí\tCUIT del proveedor\n");
    expect(headers(mounted.dialog).map((header) => header.textContent)).toEqual(["Código", "Texto", "CUIT", "Plazo de pago", "Retiene IVA", "Detalle"]);
    expect(within(mounted.dialog).getByText("1 fila")).toBeVisible();
    await mounted.user.click(within(mounted.dialog).getByRole("button", { name: "Revisar" }));
    await within(mounted.dialog).findByText("Filas leídas");
    expect(previews.map((sent) => sent.fileText)).toEqual([
      '"Code","Text","cuit","plazo_de_pago","retiene_iva","Detail"\r\n"PRV-1098","Bulones Mar del Plata","30-71567890-2","30","Sí","CUIT del proveedor"']);
  });

  it("«Descargar la plantilla» pide la de este catálogo, con catalogId, y la guarda con el nombre que manda el servidor", async () => {
    serve({ current: () => withFields });
    const asked: URLSearchParams[] = [];
    server.use(http.get(`${base}/template`, ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      return new HttpResponse(new Blob(["xlsx"]), { headers: { "Content-Disposition": "attachment; filename=\"proveedores-plantilla.xlsx\"" } });
    }));
    const { user, dialog } = await openImport();
    await user.click(within(dialog).getByRole("button", { name: "Descargar la plantilla" }));
    await waitFor(() => expect(saveBlobAs).toHaveBeenCalledWith(expect.anything(), "proveedores-plantilla.xlsx"));
    expect(asked.map((search) => Object.fromEntries(search))).toEqual([{ valueType: "Text", catalogId: "c-prov" }]);
  });

  // KAN-289: los códigos de error de los campos (requerido, repetido e inválido por tipo) muestran mensajes específicos en «Errores».
  it("traduce los errores de campos (requerido, repetido e inválido según el tipo del campo) sin caer en «No se puede importar.»", async () => {
    const allFieldTypes: FormCatalogResponse = {
      ...catalog,
      fields: [
        { ...field("f-cuit", "cuit", "CUIT", "Text"), maxLength: 13 },
        field("f-plazo", "plazo_de_pago", "Plazo de pago", "WholeNumber"),
        field("f-saldo", "saldo", "Saldo", "DecimalNumber"),
        field("f-fecha", "fecha_alta", "Fecha", "Date"),
        field("f-iva", "retiene_iva", "Retiene IVA", "YesNo"),
        field("f-zona", "zona", "Zona", "Catalog"),
      ],
    };
    const errors = [
      { row: 2, column: "CUIT", code: "Forms.Catalog.FieldValueRequired", value: null, otherRow: null },
      { row: 3, column: "CUIT", code: "Forms.Catalog.FieldValueDuplicate", value: null, otherRow: 1 },
      { row: 4, column: "CUIT", code: "Forms.Catalog.FieldValueDuplicate", value: null, otherRow: null },
      { row: 5, column: "CUIT", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 6, column: "Plazo de pago", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 7, column: "Saldo", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 8, column: "Fecha", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 9, column: "Retiene IVA", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 10, column: "Zona", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
      { row: 11, column: "Otro", code: "Forms.Catalog.FieldValueInvalid", value: null, otherRow: null },
    ];
    serve({
      current: () => allFieldTypes,
      preview: () => HttpResponse.json({
        ...previewOf(1),
        errorRows: errors.length,
        errors: paged(errors, 1, errors.length),
      }),
    });
    const mounted = await openImport();
    await reviewFile(mounted);
    const { dialog } = mounted;
    expect(within(dialog).getByRole("row", { name: "2 CUIT Falta el dato." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "3 CUIT Está repetido en la fila 1." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "4 CUIT Está repetido." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "5 CUIT Tiene más de 13 caracteres." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "6 Plazo de pago Escribí un número entero." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "7 Saldo Escribí un número." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "8 Fecha Escribí una fecha." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "9 Retiene IVA Escribí «Sí» o «No»." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "10 Zona Elegí una opción activa del catálogo." })).toBeVisible();
    expect(within(dialog).getByRole("row", { name: "11 Otro El valor no corresponde al campo." })).toBeVisible();
    expect(within(dialog).queryByText("No se puede importar.")).not.toBeInTheDocument();
  });
});

describe("ImportDialog, lo que se ve (FRM-Catalogo-Importar, verificación de la E12)", () => {
  it("«Descargar la plantilla» lleva el documento del lienzo y «Revisando» dibuja en gris la forma de la revisión", async () => {
    serve({ preview: () => new Promise<Response>(() => {}) as unknown as Response });
    const mounted = await openImport();
    const { user, dialog } = mounted;
    expect(within(dialog).getByRole("button", { name: "Descargar la plantilla" }).querySelector("svg")).toHaveClass("lucide-file-text");
    fireEvent.change(within(dialog).getByLabelText("Archivo"), { target: { files: [new FetchFile(["xlsx"], "proveedores.xlsx")] } });
    await user.click(within(dialog).getByRole("button", { name: "Revisar" }));
    const shape = await waitFor(() => { const found = dialog.querySelector("[data-slot=import-reviewing]"); expect(found).not.toBeNull(); return found as HTMLElement; });
    expect(shape.querySelector("[data-slot=skeleton]")).toBeNull();
    expect(shape.querySelector(".bg-\\[var\\(--cab\\)\\]")).not.toBeNull();
  });
});
