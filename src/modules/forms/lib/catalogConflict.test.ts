import { describe, expect, it } from "vitest";
import type { FormCatalogItemRow, FormCatalogResponse } from "../api/types";
import { conflictChanges } from "./catalogConflict";
import type { CatalogRowView } from "./catalogDraft";

const item = (id: string, position: number, text: string, extra: Partial<FormCatalogItemRow> = {}): FormCatalogItemRow =>
  ({ id, position, text, code: id.toUpperCase(), detail: null, value: null, isActive: true, textRepeated: false, fields: {}, ...extra });
const draftOf = (row: FormCatalogItemRow) => ({ code: row.code, text: row.text, detail: row.detail ?? "", value: row.value ?? "", isActive: row.isActive });
const view = (row: FormCatalogItemRow, extra: Partial<CatalogRowView> = {}, draft: Partial<CatalogRowView["draft"]> = {}): CatalogRowView =>
  ({ key: row.id, itemId: row.id, number: row.position, draft: { ...draftOf(row), ...draft }, isNew: false, pendingDelete: false, textRepeated: false, errors: {}, canMoveUp: false, canMoveDown: false, ...extra });
const fresh = (extra: Partial<FormCatalogResponse> = {}) => ({ id: "c", name: "Motivos", source: "Manual", valueType: "Text", isActive: true, usable: true, canManage: true,
  itemCounts: { total: 3, active: 3 }, modifiedAtUtc: "2026-11-27T12:00:00Z", version: 8, fields: [], ...extra }) as FormCatalogResponse;

describe("«Qué cambió» entre lo tuyo y lo guardado ahora (O15)", () => {
  const seg = item("seg", 1, "Seguimiento"), ven = item("ven", 2, "Venta"), rec = item("rec", 3, "Reclamo");

  it("lista solo lo distinto: cada opción cambiada de un lado o del otro, la nueva tuya y la que quitás; sin el nombre ni las cantidades si son iguales", () => {
    const rows = [
      view(seg, {}, { text: "Seguimiento programado" }),
      view(ven),
      view(rec, { pendingDelete: true }),
      { ...view(item("local-1", 0, "Garantía")), itemId: undefined, localId: "local-1", number: null, isNew: true },
    ];
    const changes = conflictChanges({ name: "Motivos", rows, total: 3, active: 3, fresh: fresh(), freshItems: [seg, item("ven", 2, "Venta nueva"), rec],
      savedRow: () => undefined, freshDraft: draftOf });
    expect(changes.map((change) => [change.key, change.yours, change.theirs])).toEqual([
      ["seg:text", { kind: "text", text: "Seguimiento programado", mono: false }, { kind: "text", text: "Seguimiento", mono: false }],
      ["ven:text", { kind: "text", text: "Venta", mono: false }, { kind: "text", text: "Venta nueva", mono: false }],
      ["rec", { kind: "removed" }, { kind: "text", text: "Reclamo", mono: false }],
      ["local-1", { kind: "text", text: "Garantía", mono: false }, { kind: "none" }],
    ]);
  });

  it("de los campos con el mismo nombre y orden, lo que cambió de cada uno (tipo, reglas, catálogo) y «En WhatsApp», de los dos lados", () => {
    const precio = { id: "f-precio", name: "Precio" }, cuit = { id: "f-cuit", name: "CUIT" };
    const changes = conflictChanges({ name: "Motivos", rows: [], total: 3, active: 3, freshItems: [], savedRow: () => undefined, freshDraft: draftOf,
      fresh: fresh(),
      fields: [{ ...precio, summary: "Texto" }, { ...cuit, summary: "Texto · Único" }, { id: null, name: "Nuevo", summary: "Texto" }],
      freshFields: [{ ...precio, summary: "Número entero · Obligatorio" }, { ...cuit, summary: "Texto" }],
      presentation: { yours: { title: ["text"], description: ["detail"] }, theirs: { title: ["text"], description: ["field:f-precio"] } },
      placeName: (place, side) => place === "field:f-precio" ? `Precio (${side})` : place });
    expect(changes.map((change) => [change.key, change.what, change.yours, change.theirs])).toEqual([
      ["fields", { kind: "fields" }, { kind: "text", text: "Precio · CUIT · Nuevo" }, { kind: "text", text: "Precio · CUIT" }],
      ["field:f-precio", { kind: "field", name: "Precio" }, { kind: "text", text: "Texto" }, { kind: "text", text: "Número entero · Obligatorio" }],
      ["field:f-cuit", { kind: "field", name: "CUIT" }, { kind: "text", text: "Texto · Único" }, { kind: "text", text: "Texto" }],
      ["presentation:description", { kind: "presentation", part: "description" }, { kind: "text", text: "detail" }, { kind: "text", text: "Precio (theirs)" }],
    ]);
  });

  it("el nombre y las cantidades, cuando cambian", () => {
    const changes = conflictChanges({ name: "Motivos de visita", rows: [], total: 3, active: 2, fresh: fresh({ itemCounts: { total: 3, active: 3 } }), freshItems: [],
      savedRow: () => undefined, freshDraft: draftOf });
    expect(changes.map((change) => change.key)).toEqual(["name", "counts"]);
  });

  it("cuando otra persona pasó un campo «De un catálogo» a Texto, lee cada lado con su campo y no muestra identidades ni filas iguales (KAN-175)", () => {
    const zonaFresh = { id: "f-zona", key: "zona", name: "Zona", type: "Text" as const, required: false, unique: false, isActive: true, valuesCount: 2, inUse: false };
    const rows = [
      view(seg, {}, { text: "Seguimiento programado", fields: { "f-zona": "z-cap" } }),
      view(ven, {}, { fields: { "f-zona": "z-nor" } }),
    ];
    const freshItems = [
      item("seg", 1, "Seguimiento", { fields: { "f-zona": "Capital" } }),
      item("ven", 2, "Venta", { fields: { "f-zona": "Capital" } }),
    ];
    const sourceNames: Record<string, string> = { "z-cap": "Capital", "z-nor": "Norte" };
    const changes = conflictChanges({
      name: "Motivos", rows, total: 2, active: 2,
      fresh: fresh({ itemCounts: { total: 2, active: 2 }, fields: [zonaFresh] }),
      freshItems, savedRow: () => undefined,
      freshDraft: (row) => ({ ...draftOf(row), fields: row.fields }),
      fields: [{ id: "f-zona", name: "Zona", summary: "De un catálogo · Zonas" }],
      freshFields: [{ id: "f-zona", name: "Zona", summary: "Texto" }],
      fieldText: (_id, value, side) => typeof value !== "string" ? "" : side === "yours" ? sourceNames[value] ?? "" : value,
    });
    expect(changes).toEqual([
      { key: "field:f-zona", what: { kind: "field", name: "Zona" }, yours: { kind: "text", text: "De un catálogo · Zonas" }, theirs: { kind: "text", text: "Texto" } },
      { key: "seg:text", what: { kind: "option", number: 1, field: "text" }, yours: { kind: "text", text: "Seguimiento programado", mono: false }, theirs: { kind: "text", text: "Seguimiento", mono: false } },
      { key: "ven:field:f-zona", what: { kind: "option", number: 2, fieldName: "Zona" }, yours: { kind: "text", text: "Norte" }, theirs: { kind: "text", text: "Capital" } },
    ]);
  });

  // Ana cambió el texto de una opción de la página 2 y volvió a la 1; Beto pasó «Zona» a Texto y guardó. La opción no está en la
  // página leída ahora: se compara con lo que Ana leyó, con su campo de entonces, y no sale «Capital» contra la identidad (KAN-175).
  it("una opción tocada fuera de la página leída ahora se compara con lo leído al abrir, con los campos de entonces (KAN-175)", () => {
    const zonaFresh = { id: "f-zona", key: "zona", name: "Zona", type: "Text" as const, required: false, unique: false, isActive: true, valuesCount: 2, inUse: false };
    const pagina2 = item("tra", 11, "Traslado", { fields: { "f-zona": "z-cap" } });
    // La lista de campos y su resumen, iguales de los dos lados: acá importa solo la opción.
    const zonaFields = [{ id: "f-zona", name: "Zona", summary: "Zona" }];
    const sides: Array<"yours" | "theirs"> = [];
    const changes = conflictChanges({
      name: "Motivos", rows: [view(pagina2, {}, { text: "Traslado al taller", fields: { "f-zona": "z-cap" } })], total: 3, active: 3,
      fresh: fresh({ fields: [zonaFresh] }), freshItems: [seg], savedRow: (key) => key === "tra" ? pagina2 : undefined, fields: zonaFields, freshFields: zonaFields,
      freshDraft: (row, side) => { sides.push(side); return { ...draftOf(row), fields: row.fields }; },
      fieldText: (_id, value, side) => typeof value !== "string" ? "" : side === "yours" ? ({ "z-cap": "Capital" } as Record<string, string>)[value] ?? "" : value,
    });
    expect(changes.map((change) => [change.key, change.yours, change.theirs])).toEqual([
      ["tra:text", { kind: "text", text: "Traslado al taller", mono: false }, { kind: "text", text: "Traslado", mono: false }],
    ]);
    expect(sides).toEqual(["yours"]);
  });

  it("un valor igual de un campo que se lee igual de los dos lados no es un cambio, aunque todavía cargue la fuente de un lado", () => {
    const zona = { id: "f-zona", key: "zona", name: "Zona", type: "Catalog" as const, sourceCatalogId: "c-zonas", required: false, unique: false, isActive: true, valuesCount: 1, inUse: false };
    const row = item("seg", 1, "Seguimiento", { fields: { "f-zona": "z-cap" } });
    const input = {
      name: "Motivos", rows: [view(row, {}, { fields: { "f-zona": "z-cap" } })], total: 3, active: 3, fresh: fresh({ fields: [zona] }),
      fields: [{ id: "f-zona", name: "Zona", summary: "Zona" }], freshFields: [{ id: "f-zona", name: "Zona", summary: "Zona" }],
      freshItems: [row], savedRow: () => undefined, freshDraft: (candidate: FormCatalogItemRow) => ({ ...draftOf(candidate), fields: candidate.fields }),
      // La fuente de «Lo guardado ahora» todavía no llegó: su texto sale vacío.
      fieldText: (_id: string, value: unknown, side: "yours" | "theirs") => side === "yours" && value === "z-cap" ? "Capital" : "",
    };
    expect(conflictChanges({ ...input, readsAlike: () => true })).toEqual([]);
    expect(conflictChanges({ ...input, readsAlike: () => false }).map((change) => change.key)).toEqual(["seg:field:f-zona"]);
  });
});
