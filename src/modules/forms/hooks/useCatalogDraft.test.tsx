import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProviders } from "@/app/providers";
import { createQueryClient } from "@/shared/api/queryClient";
import type { FormCatalogFieldDetail, FormCatalogResponse } from "../api/types";
import { newFieldDraft, type CatalogFieldDraft } from "../lib/catalogFields";
import { withoutFields } from "../test/support";
import { useCatalogDraft } from "./useCatalogDraft";

const rubro: FormCatalogFieldDetail = { id: "f-rubro", key: "rubro", name: "Rubro", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0 };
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
