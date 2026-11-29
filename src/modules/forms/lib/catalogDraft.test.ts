import { describe, expect, it, vi } from "vitest";
import { createFormatters } from "@/shared/format/formatters";
import type { FormatState } from "@/shared/format/useFormat";
import { referenceDataFixture } from "@/test/mocks/handlers";
import type { FormCatalogItemRow } from "../api/types";
import { catalogRows, cleanEdits, type CatalogDraftState, type ItemEdits, type NewItem } from "./catalogDraft";

// Cuántas veces se compara un texto o un código (KAN-106): con cada fila contra todas las demás, crece con el cuadrado.
const compared = vi.hoisted(() => ({ count: 0 }));
vi.mock("./catalogValues", async (importOriginal) => {
  const original = await importOriginal<typeof import("./catalogValues")>();
  const { sameText, textKey } = original;
  return {
    ...original,
    sameText: (a: string, b: string) => { compared.count++; return sameText(a, b); },
    textKey: (value: string) => { compared.count++; return textKey(value); },
  };
});

const format = {
  ...createFormatters({ referenceData: referenceDataFixture("es-AR"), culture: "es-AR", timeZone: "UTC", translate: (key: string) => key }),
  isLoading: false, parseDecimalText: (input: string) => input.replace(",", "."),
} as unknown as FormatState;
const t = (key: string, options?: Record<string, unknown>) => options?.n !== undefined ? `${key}:${String(options.n)}` : key;
const saved = (id: string, position: number, text: string, code: string): FormCatalogItemRow =>
  ({ id, position, text, code, detail: null, value: "1", isActive: true, textRepeated: false, fields: {} });
const empty: CatalogDraftState = { edits: {}, added: [], deletes: new Set(), moves: [], positions: {}, sort: null, serverErrors: {} };
const rows = (state: CatalogDraftState, showErrors: boolean) =>
  catalogRows({ pageRows: [saved("i-1", 1, "Uno", "UNO"), saved("i-2", 2, "Dos", "DOS")], extraRows: [], state, valueType: "WholeNumber", showErrors, format, t });

describe("las filas del borrador de un catálogo", () => {
  it("antes de intentar guardar, una opción nueva sin valor no se ve en rojo, pero igual frena el guardado", () => {
    const state = { ...empty, added: [{ localId: "local-1", code: "", text: "", detail: "", value: "", isActive: true }] };
    const [, , fresh] = rows(state, false);
    expect(fresh.errors).toEqual({});
    expect(fresh.problems.value).toBe("forms:catalog.errors.valueRequired");
    expect(rows(state, true)[2].errors.value).toBe("forms:catalog.errors.valueRequired");
  });

  it("el error del servidor se ve siempre, y el código repetido o largo, después de intentar", () => {
    const state = { ...empty, edits: { "i-2": { code: "UNO" } }, serverErrors: { "i-1": { text: "Ya existe." } } };
    expect(rows(state, false)[0].errors).toEqual({ text: "Ya existe." });
    expect(rows(state, true)[1].errors.code).toBe("forms:catalog.errors.duplicateCode:1");
    // La guardada que ya tenía el código no se marca: el repetido es de la que lo escribió.
    expect(rows(state, true)[0].problems.code).toBeUndefined();
    const long = { ...empty, edits: { "i-1": { code: "X".repeat(41) } } };
    expect(rows(long, true)[0].errors.code).toBe("forms:catalog.errors.codeTooLong:40");
  });

  it("lo que vuelve a lo guardado deja de ser un cambio", () => {
    expect(cleanEdits({ text: "Uno", code: "U1" }, { text: "Uno", code: "UNO", detail: "", value: "1", isActive: true })).toEqual({ code: "U1" });
  });
});

describe("los repetidos del borrador de un catálogo (KAN-106)", () => {
  const added = (localId: string, text: string, code: string): NewItem => ({ localId, code, text, detail: "", value: "", isActive: true });
  const page = [saved("i-1", 1, "Uno", "UNO"), saved("i-2", 2, "Dos", "DOS"), saved("i-3", 3, "Tres", "TRES")];
  const table = (state: Partial<CatalogDraftState>, extraRows: FormCatalogItemRow[] = []) =>
    catalogRows({ pageRows: page, extraRows, state: { ...empty, ...state }, valueType: "Text", showErrors: true, format, t });
  const codeErrors = (rows: ReturnType<typeof table>) => Object.fromEntries(rows.map((row) => [row.key, row.problems.code]));
  const repeated = (rows: ReturnType<typeof table>) => Object.fromEntries(rows.map((row) => [row.key, row.textRepeated]));

  it("el código repetido se marca en la que lo escribió, con el número de la guardada, sin mirar mayúsculas ni espacios, y sí las tildes", () => {
    const rows = table({ edits: { "i-3": { code: " uno " } }, added: [added("n-1", "Cuatro", "dos"), added("n-2", "Cinco", "DÓS")] });
    expect(codeErrors(rows)).toEqual({
      "i-1": undefined, "i-2": undefined, "i-3": "forms:catalog.errors.duplicateCode:1",
      "n-1": "forms:catalog.errors.duplicateCode:2", "n-2": undefined,
    });
  });

  it("se compara con el código del borrador, no con el guardado; dos nuevas con el mismo código no se marcan entre sí", () => {
    const rows = table({ edits: { "i-1": { code: "UNO2" } }, added: [added("n-1", "Cuatro", "UNO"), added("n-2", "Cinco", "uno2"), added("n-3", "Seis", "NUEVO"), added("n-4", "Siete", "nuevo")] });
    expect(codeErrors(rows)).toEqual({
      "i-1": undefined, "i-2": undefined, "i-3": undefined,
      "n-1": undefined, "n-2": "forms:catalog.errors.duplicateCode:1", "n-3": undefined, "n-4": undefined,
    });
  });

  it("con dos guardadas que ya tienen el código, la nueva dice la primera de la tabla, con los movimientos pendientes", () => {
    const twice = [saved("i-1", 1, "Uno", "MISMO"), saved("i-2", 2, "Dos", "MISMO")];
    const rows = catalogRows({ pageRows: twice, extraRows: [], state: { ...empty, positions: { "i-1": 2, "i-2": 1 }, added: [added("n-1", "Tres", "mismo")] },
      valueType: "Text", showErrors: true, format, t });
    expect(rows.map((row) => [row.key, row.problems.code])).toEqual([["i-2", undefined], ["i-1", undefined], ["n-1", "forms:catalog.errors.duplicateCode:1"]]);
  });

  it("una que se borra al guardar no cuenta como repetida, ni de código ni de texto, y la que se borra igual mira a las demás", () => {
    // «Uno» (con el texto cambiado a «tres») y «Dos» se borran al guardar: «dos» y «UNO» de la nueva ya no repiten.
    const rows = table({ deletes: new Set(["i-1", "i-2"]), edits: { "i-1": { text: "tres" } }, added: [added("n-1", "dos", "UNO"), added("n-2", " Tres ", "TRES")] });
    expect(codeErrors(rows)).toMatchObject({ "n-1": undefined, "n-2": "forms:catalog.errors.duplicateCode:3" });
    expect(repeated(rows)).toEqual({ "i-1": true, "i-2": false, "i-3": false, "n-1": false, "n-2": true });
  });

  it("el texto repetido se calcula en la nueva o la que se cambió; una guardada sin tocar dice lo que leyó del servidor", () => {
    const read = [saved("i-1", 1, "Uno", "UNO"), { ...saved("i-2", 2, "Dos", "DOS"), textRepeated: true }, saved("i-3", 3, "Tres", "TRES")];
    const rows = catalogRows({ pageRows: read, extraRows: [], valueType: "Text", showErrors: true, format, t,
      state: { ...empty, edits: { "i-3": { text: "UNO" } }, added: [added("n-1", "tres", "N1"), added("n-2", "Úno", "N2"), added("n-3", "  ", "N3")] } });
    // «tres» ya no repite: la única «Tres» pasó a «UNO». «Úno» lleva tilde. Uno en blanco nunca repite.
    expect(repeated(rows)).toEqual({ "i-1": false, "i-2": true, "i-3": true, "n-1": false, "n-2": false, "n-3": false });
  });

  it("cuentan las guardadas de otras páginas que el borrador toca; las que no toca, no se ven y no cuentan", () => {
    const elsewhere = [saved("i-40", 40, "Cuarenta", "CUA"), saved("i-41", 41, "Cuarenta y uno", "CYU")];
    const rows = table({ edits: { "i-40": { text: "Cuarenta" } }, added: [added("n-1", "cuarenta", "cua"), added("n-2", "Cuarenta y uno", "CYU")] }, elsewhere);
    expect(rows.map((row) => row.key)).toEqual(["i-1", "i-2", "i-3", "i-40", "n-1", "n-2"]);
    expect(codeErrors(rows)).toMatchObject({ "n-1": "forms:catalog.errors.duplicateCode:40", "n-2": undefined });
    expect(repeated(rows)).toMatchObject({ "i-40": true, "n-1": true, "n-2": false });
  });

  it("con 500 opciones cambiadas, cada una se compara una vez y no contra todas las demás", () => {
    const many = Array.from({ length: 500 }, (_, i) => saved(`i-${i + 1}`, i + 1, `Opción ${i + 1}`, `C${i + 1}`));
    const edits = Object.fromEntries(many.map((row, i): [string, ItemEdits] => [row.id, { code: `X${i + 1}`, text: `Texto ${i + 1}` }]));
    compared.count = 0;
    const rows = catalogRows({ pageRows: many, extraRows: [], state: { ...empty, edits }, valueType: "Text", showErrors: true, format, t });
    expect(rows).toHaveLength(500);
    expect(compared.count).toBeLessThanOrEqual(5 * 500);
  });
});
