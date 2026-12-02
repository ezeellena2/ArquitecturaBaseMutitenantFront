import { describe, expect, it, vi } from "vitest";
import { createFormatters } from "@/shared/format/formatters";
import type { FormatState } from "@/shared/format/useFormat";
import { referenceDataFixture } from "@/test/mocks/handlers";
import type { FormCatalogItemRow } from "../api/types";
import {
  catalogRows, cleanEdits, reconcileSavedDraft, savedItemAfter,
  type CatalogDraftData, type CatalogDraftState, type CatalogSentSnapshot, type ItemEdits, type NewItem,
} from "./catalogDraft";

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

describe("reconcileSavedDraft (KAN-152)", () => {
  const emptyData: CatalogDraftData = {
    name: undefined, description: undefined, edits: {}, added: [], deletes: new Set(), moves: [], positions: {},
    sort: null, fieldsDraft: null, presentationDraft: null, selected: new Set(), touched: {},
  };
  const baseSent = (extra: Partial<CatalogSentSnapshot> = {}): CatalogSentSnapshot => ({
    name: "Sucursales", description: "", savedDescription: "", edits: {}, baseDrafts: {}, added: [], deletes: new Set(),
    movesCount: 0, positions: {}, sort: null, fieldsDraft: null, presentationDraft: null, selected: new Set(),
    inputsByKey: new Map(), baseTotal: 2, ...extra,
  });

  it("quita lo que viajó y conserva lo editado en otra opción, en la misma, en el nombre y un rollback al valor previo", () => {
    const ros = saved("i-ros", 1, "Rosario", "ROS");
    const cor = saved("i-cor", 2, "Córdoba", "COR");
    const men = saved("i-men", 3, "Mendoza", "MEN");
    const sent = baseSent({
      name: "Sucursales",
      edits: { "i-ros": { text: "Rosario Centro" }, "i-men": { text: "Mendoza Sur" } },
      baseDrafts: {
        "i-ros": { code: "ROS", text: "Rosario", detail: "", value: "1", isActive: true, fields: {} },
        "i-men": { code: "MEN", text: "Mendoza", detail: "", value: "1", isActive: true, fields: {} },
      },
      inputsByKey: new Map([
        ["i-ros", { itemId: "i-ros", code: "ROS", text: "Rosario Centro", detail: null, value: "1", isActive: true }],
        ["i-men", { itemId: "i-men", code: "MEN", text: "Mendoza Sur", detail: null, value: "1", isActive: true }],
      ]),
    });
    // Mientras vuela el PUT: i-ros suma detalle, i-cor cambia texto, i-men vuelve a su texto original ("Mendoza") y cambia el nombre.
    const current: CatalogDraftData = {
      ...emptyData,
      name: "Sucursales 2027",
      edits: { "i-ros": { text: "Rosario Centro", detail: "Av. Pellegrini" }, "i-cor": { text: "Córdoba Capital" } },
      touched: { "i-ros": ros, "i-cor": cor, "i-men": men },
    };

    const next = reconcileSavedDraft(current, sent, { itemIdentityMap: [] });
    expect(next.name).toBe("Sucursales 2027");
    expect(next.edits).toEqual({
      "i-ros": { detail: "Av. Pellegrini" },
      "i-cor": { text: "Córdoba Capital" },
      "i-men": { text: "Mendoza" },
    });
    // Las filas tocadas que siguen pendientes reflejan lo ya guardado en el servidor.
    expect(next.touched["i-ros"]?.text).toBe("Rosario Centro");
    expect(next.touched["i-men"]?.text).toBe("Mendoza Sur");
    expect(next.touched["i-cor"]?.text).toBe("Córdoba");
  });

  // Quitar una nueva mientras vuela el PUT que la crea no la saca del servidor: al volver, queda por borrar con su itemId (y se
  // ve en la tabla para restaurarla), en vez de reaparecer guardada y activa.
  it("una opción nueva quitada mientras se guarda queda por borrar con su itemId, en la posición que le dio el servidor", () => {
    const first: NewItem = { localId: "local-1", code: "N1", text: "Nueva", detail: "", value: "", isActive: true, fields: {} };
    const second: NewItem = { localId: "local-2", code: "N2", text: "Otra", detail: "", value: "", isActive: true, fields: {} };
    const sent = baseSent({
      baseTotal: 3,
      deletes: new Set(["i-sur"]),
      added: [first, second],
      inputsByKey: new Map([
        ["local-1", { localId: "local-1", code: "N1", text: "Nueva", detail: null, value: null, isActive: true }],
        ["local-2", { localId: "local-2", code: "N2", text: "Otra", detail: null, value: null, isActive: true }],
      ]),
    });
    // Mientras vuela el PUT, la persona quita «Nueva»; «Otra» sigue como viajó.
    const current: CatalogDraftData = { ...emptyData, deletes: new Set(["i-sur"]), added: [second] };

    const next = reconcileSavedDraft(current, sent, {
      itemIdentityMap: [{ localId: "local-1", itemId: "i-n1" }, { localId: "local-2", itemId: "i-n2" }],
    });
    expect(next.added).toEqual([]);
    expect([...next.deletes]).toEqual(["i-n1"]);
    expect(next.edits).toEqual({});
    // Quedaron 2 de las 3 guardadas: las nuevas van en la 2 y la 3, desde 0 como las del servidor.
    expect(next.touched["i-n1"]).toMatchObject({ id: "i-n1", position: 2, text: "Nueva", isActive: true });
    expect(next.touched["i-n2"]).toBeUndefined();
  });

  it("una nueva que viajó sin cambios y se eligió mientras se guardaba sigue elegida, con su itemId", () => {
    const first: NewItem = { localId: "local-1", code: "N1", text: "Nueva", detail: "", value: "", isActive: true, fields: {} };
    const second: NewItem = { localId: "local-2", code: "N2", text: "Otra", detail: "", value: "", isActive: true, fields: {} };
    const sent = baseSent({ added: [first, second] });
    const current: CatalogDraftData = { ...emptyData, added: [first, { ...second, detail: "Editada en vuelo" }], selected: new Set(["local-1"]) };

    const next = reconcileSavedDraft(current, sent, {
      itemIdentityMap: [{ localId: "local-1", itemId: "i-n1" }, { localId: "local-2", itemId: "i-n2" }],
    });
    expect(next.added).toEqual([]);
    expect([...next.selected]).toEqual(["i-n1"]);
    expect(next.edits).toEqual({ "i-n2": { detail: "Editada en vuelo" } });
    expect(next.touched["i-n1"]).toMatchObject({ id: "i-n1", position: 2 });
    expect(next.touched["i-n2"]).toMatchObject({ id: "i-n2", position: 3 });
  });

  it("una opción nueva editada mientras se guarda pasa a edits con su itemId del servidor, sin duplicarse", () => {
    const first: NewItem = { localId: "local-1", code: "N1", text: "Nueva", detail: "", value: "", isActive: true, fields: {} };
    const second: NewItem = { localId: "local-2", code: "N2", text: "Otra", detail: "", value: "", isActive: true, fields: {} };
    const sent = baseSent({
      added: [first],
      inputsByKey: new Map([["local-1", { localId: "local-1", code: "N1", text: "Nueva", detail: null, value: null, isActive: true }]]),
    });
    const current: CatalogDraftData = {
      ...emptyData,
      added: [{ ...first, detail: "Editada en vuelo" }, second],
    };

    const next = reconcileSavedDraft(current, sent, { itemIdentityMap: [{ localId: "local-1", itemId: "i-nueva" }] });
    expect(next.added).toEqual([second]);
    expect(next.edits).toEqual({ "i-nueva": { detail: "Editada en vuelo" } });
    expect(next.touched["i-nueva"]).toMatchObject({ id: "i-nueva", code: "N1", text: "Nueva", detail: null });
  });

  it("savedItemAfter aplica los valores guardados y conserva campos no tocados", () => {
    const row = { ...saved("i-1", 1, "Uno", "UNO"), fields: { "f-a": "10", "f-b": "20" } };
    const updated = savedItemAfter(row, { itemId: "i-1", code: "U1", text: "Uno nuevo", detail: "Det", value: "2", isActive: false, fields: { "f-a": null, "f-c": true } }, 3);
    expect(updated).toMatchObject({ position: 3, code: "U1", text: "Uno nuevo", detail: "Det", value: "2", isActive: false, fields: { "f-b": "20", "f-c": true } });
  });
});
