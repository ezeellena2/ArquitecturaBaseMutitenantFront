import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProviders } from "@/app/providers";
import { ApiError } from "@/shared/api/ApiError";
import { createQueryClient } from "@/shared/api/queryClient";
import type { FormCatalogFieldDetail, FormCatalogResponse } from "../api/types";
import { newFieldDraft, type CatalogFieldDraft } from "../lib/catalogFields";
import { withoutFields } from "../test/support";
import { useCatalogDraft } from "./useCatalogDraft";

const rubro: FormCatalogFieldDetail = { id: "f-rubro", key: "rubro", name: "Rubro", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
const proveedores: FormCatalogResponse = {
  id: "c-proveedores", name: "Proveedores", source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
  itemCounts: { total: 0, active: 0 }, modifiedAtUtc: "2026-11-20T13:00:00Z", version: 3, ...withoutFields(), fields: [rubro],
};
const added = (localKey: string, extra: Partial<CatalogFieldDraft>): CatalogFieldDraft => ({ ...newFieldDraft(), localKey, ...extra });

function mount(saved: FormCatalogResponse | undefined) {
  const client = createQueryClient({ queries: { retry: false } });
  const wrapper = ({ children }: { children: ReactNode }) => <AppProviders client={client}>{children}</AppProviders>;
  return renderHook(() => useCatalogDraft({ pageRows: [], extraRows: [], saved, valueType: "Text" }), { wrapper }).result;
}

// El respaldo de «Guardar cambios» y «Crear catálogo» (KAN-181): si un campo del borrador quedó inválido (el modal lo frena, pero
// el borrador puede llegar así), no viaja, se dice arriba de la tabla con «Revisar» y queda en el campo solo lo que falta.
describe("useCatalogDraft, el respaldo de los campos al guardar (KAN-181)", () => {
  it("con un campo sin catálogo y una clave repetida no arma el PUT, dice el primero y guarda solo lo que falta", async () => {
    const result = mount(proveedores);
    await waitFor(() => expect(result.current.fields.fields).toHaveLength(1));
    const zona = added("local-zona", { name: "Zona", key: "zona", type: "Catalog" });
    const repetido = added("local-rubro", { name: "Rubro", key: "rubro" });
    act(() => result.current.setFields({ fields: [...result.current.fields.fields, zona, repetido], confirmedRemovals: [] }));
    let request: ReturnType<typeof result.current.buildRequest> | undefined;
    act(() => { request = result.current.buildRequest(3, true); });
    expect(request).toBeNull();
    expect(result.current.fieldIssue).toEqual({ localKey: "local-zona", part: "catalog", message: "Elegí un catálogo.", invalid: null });
    expect(result.current.fields.fields.map((field) => [field.localKey, field.errors])).toEqual([
      ["f-rubro", undefined], ["local-zona", { catalog: "Elegí un catálogo." }], ["local-rubro", undefined]]);
  });

  it("en uno nuevo, sin id, «Crear catálogo» dice que falta el catálogo y no que es este (KAN-181)", async () => {
    const result = mount(undefined);
    act(() => result.current.setFields({ fields: [added("local-zona", { name: "Zona", key: "zona", type: "Catalog" })], confirmedRemovals: [] }));
    let items: ReturnType<typeof result.current.createItems> | undefined;
    act(() => { items = result.current.createItems(); });
    expect(items).toBeNull();
    await waitFor(() => expect(result.current.fieldIssue?.message).toBe("Elegí un catálogo."));
  });

  it("con los campos bien, el PUT lleva la lista entera", async () => {
    const result = mount(proveedores);
    await waitFor(() => expect(result.current.fields.fields).toHaveLength(1));
    act(() => result.current.setFields({ fields: [...result.current.fields.fields, added("local-zona", { name: "Zona", key: "zona" })], confirmedRemovals: [] }));
    let request: ReturnType<typeof result.current.buildRequest> | undefined;
    act(() => { request = result.current.buildRequest(3, true); });
    expect(request?.fields?.map((field) => field.key)).toEqual(["rubro", "zona"]);
    expect(result.current.fieldIssue).toBeNull();
  });
});

// La foto del modal de opciones se toma mientras vuela el PUT; si el 2xx entra con el modal abierto, «Cancelar» vuelve a la
// foto sin lo que viajó (KAN-152): ni el borrado hecho, ni la opción ya creada como nueva, ni la edición ya guardada.
describe("useCatalogDraft, «Cancelar» del modal después de un guardado (KAN-152)", () => {
  it("la foto pierde lo que viajó y conserva lo escrito después del envío", () => {
    const row = (id: string, position: number, text: string) =>
      ({ id, position, text, code: id.toUpperCase(), detail: null, value: null, isActive: true, textRepeated: false, fields: {} });
    const pageRows = [row("i-sur", 1, "Zona Sur"), row("i-norte", 2, "Zona Norte"), row("i-este", 3, "Zona Este")];
    const client = createQueryClient({ queries: { retry: false } });
    const wrapper = ({ children }: { children: ReactNode }) => <AppProviders client={client}>{children}</AppProviders>;
    const { result } = renderHook(() => useCatalogDraft({ pageRows, extraRows: [], saved: proveedores, valueType: "Text" }), { wrapper });

    let localId = "";
    act(() => { localId = result.current.add(); });
    act(() => result.current.edit(localId, { text: "Zona Oeste" }));
    act(() => result.current.edit("i-norte", { text: "Zona Norte 2" }));
    act(() => result.current.remove("i-sur"));
    let request: ReturnType<typeof result.current.buildRequest> = null;
    act(() => { result.current.attempt(); request = result.current.buildRequest(3, true); });
    const sent = result.current.captureSent(request!);
    // Mientras vuela: un detalle en Zona Este, y después se abre el modal (la foto).
    act(() => result.current.edit("i-este", { detail: "Ruta 9" }));
    const photo = result.current.takeSnapshot();
    // En el modal: otro texto para Zona Norte; entra el 2xx y se cancela.
    act(() => result.current.edit("i-norte", { text: "Zona Norte 3" }));
    act(() => result.current.commitSaved(sent, { itemIdentityMap: [{ localId, itemId: "i-oeste" }] }));
    act(() => result.current.restoreSnapshot(photo));

    expect([...result.current.deletes]).toEqual([]);
    expect(result.current.rows.some((item) => item.isNew)).toBe(false);
    expect(result.current.edits).toEqual({ "i-este": { detail: "Ruta 9" } });
    act(() => { request = result.current.buildRequest(4, true); });
    expect(request!.deleteItems).toBeUndefined();
    expect(request!.items?.map((item) => item.itemId ?? item.localId)).toEqual(["i-este"]);
  });
});

// Un rechazo de `deleteItems.{i}` de una opción que no se dibuja no tiene fila donde verse: la página lo dice en la franja.
describe("useCatalogDraft, un rechazo sin fila a la vista", () => {
  it("un borrado rechazado de una opción que no está en la tabla queda marcado para la franja; uno a la vista, no", () => {
    const reclamo = { id: "i-rec", position: 1, text: "Reclamo", code: "REC", detail: null, value: null, isActive: true, textRepeated: false, fields: {} };
    const client = createQueryClient({ queries: { retry: false } });
    const wrapper = ({ children }: { children: ReactNode }) => <AppProviders client={client}>{children}</AppProviders>;
    const { result } = renderHook(() => useCatalogDraft({ pageRows: [reclamo], extraRows: [], saved: proveedores, valueType: "Text" }), { wrapper });
    const notFound = new ApiError(404, { code: "Forms.Catalog.ItemNotFound", detail: "La opción ya no está en el catálogo.",
      errors: { "deleteItems.0": ["La opción ya no está en el catálogo."] } });

    act(() => result.current.remove("i-rec"));
    act(() => { result.current.buildRequest(3, true); });
    act(() => result.current.applyServerErrors(notFound));
    expect(result.current.rows.find((row) => row.key === "i-rec")?.errors.row).toBe("La opción ya no está en el catálogo.");
    expect(result.current.hiddenRowErrors).toBe(false);

    // El borrado de una opción que no está en la página ni en el borrador (no se dibuja): su rechazo no tiene fila.
    act(() => result.current.restore("i-rec"));
    act(() => result.current.remove("i-sur"));
    act(() => { result.current.buildRequest(3, true); });
    act(() => result.current.applyServerErrors(notFound));
    expect(result.current.rows.some((row) => row.key === "i-sur")).toBe(false);
    expect(result.current.hiddenRowErrors).toBe(true);
  });
});

// KAN-290: al rechazar con `Forms.Catalog.FieldRemovalNotConfirmed`, `fields.{i}` indexa los activos guardados (leídos).
describe("useCatalogDraft, quitar un campo sin confirmar (KAN-290)", () => {
  const zona: FormCatalogFieldDetail = { id: "f-zona", key: "zona", name: "Zona", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false };
  const conDosCampos: FormCatalogResponse = { ...proveedores, fields: [rubro, zona] };

  it("identifica por su nombre real tanto al quitar el último campo como al quitar el primero", async () => {
    const result = mount(conDosCampos);
    await waitFor(() => expect(result.current.fields.fields).toHaveLength(2));

    // Quita el último (`Zona`, índice 1).
    act(() => result.current.setFields({ fields: [result.current.fields.fields[0]!], confirmedRemovals: [] }));
    act(() => { result.current.buildRequest(3, true); });
    act(() => result.current.applyServerErrors(new ApiError(400, {
      code: "Forms.Catalog.FieldRemovalNotConfirmed",
      detail: "Confirmá que quitás sus valores.",
      errors: { "fields.1": ["Confirmá que quitás sus valores."] },
    })));
    expect(result.current.fieldIssue).toEqual({
      localKey: "f-zona", fieldName: "Zona", part: "row", message: "Confirmá que quitás sus valores.", invalid: null,
    });

    // Quita el primero (`Rubro`, índice 0) y deja `Zona`.
    act(() => result.current.reset());
    await waitFor(() => expect(result.current.fields.fields).toHaveLength(2));
    act(() => result.current.setFields({ fields: [result.current.fields.fields[1]!], confirmedRemovals: [] }));
    act(() => { result.current.buildRequest(3, true); });
    act(() => result.current.applyServerErrors(new ApiError(400, {
      code: "Forms.Catalog.FieldRemovalNotConfirmed",
      detail: "Confirmá que quitás sus valores.",
      errors: { "fields.0": ["Confirmá que quitás sus valores."] },
    })));
    expect(result.current.fieldIssue).toEqual({
      localKey: "f-rubro", fieldName: "Rubro", part: "row", message: "Confirmá que quitás sus valores.", invalid: null,
    });
    expect(result.current.fields.fields[0]?.errors).toBeUndefined();
  });
});
