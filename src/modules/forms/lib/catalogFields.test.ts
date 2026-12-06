import { describe, expect, it, vi } from "vitest";
import { createFormatters } from "@/shared/format/formatters";
import { parseDecimalText } from "@/shared/format/parsers";
import type { FormatState } from "@/shared/format/useFormat";
import { referenceDataFixture } from "@/test/mocks/handlers";
import type { FormCatalogFieldDetail } from "../api/types";
import {
  checkCatalogFields, fieldInPresentation, fieldInputsOf, fieldUsingKey, freeKey, isReservedFieldKey, keyFromName, newFieldDraft, removedFieldKeysOf,
  sameFieldsDraft, savedFieldsAfter, sortAfterFields, sortableFieldsOf, sortKindOf, sortOrderKey, typedKey, validateCatalogField,
  type CatalogFieldDraft,
} from "./catalogFields";

const field = (id: string | null, key: string, name = key): CatalogFieldDraft => ({ ...newFieldDraft(), localKey: id ?? `local-${key}`, id, key, name });

describe("catalogFields", () => {
  it("la clave nace del nombre como en el servidor: minúsculas, sin acentos, con _ y hasta 40", () => {
    expect(keyFromName("Plazo de pago")).toBe("plazo_de_pago");
    expect(keyFromName("  Código  ")).toBe("codigo");
    expect(keyFromName("2024 · Ventas")).toBe("campo_2024_ventas");
    expect(keyFromName("¿?")).toBe("campo");
    expect(keyFromName("a".repeat(50))).toHaveLength(40);
  });

  it("la clave saca las mismas marcas que el servidor y no depende del idioma del navegador", () => {
    // `FormCatalogField.KeyFromName` saca solo las marcas sin espacio: el selector de emoji (U+FE0F) se va y el círculo
    // del número (U+20E3) separa, como cualquier otro carácter que no es una letra ni un número.
    expect(keyFromName("Nivel 1️⃣2️⃣3️⃣")).toBe("nivel_1_2_3");
    expect(keyFromName("a️b")).toBe("ab");
    // El servidor pasa a minúsculas con la cultura invariante: en un navegador en turco, «IVA» sigue siendo «iva» y no «ıva».
    const turkish = vi.spyOn(String.prototype, "toLocaleLowerCase").mockImplementation(function (this: string) {
      return this.replaceAll("I", "ı").toLowerCase();
    });
    try {
      expect(keyFromName("IVA incluido")).toBe("iva_incluido");
    } finally {
      turkish.mockRestore();
    }
  });

  it("una clave que choca con un lugar de la presentación o con una quitada suma un número", () => {
    expect(freeKey("text", [])).toBe("text_2");
    expect(freeKey("zona", ["zona", "zona_2"])).toBe("zona_3");
    expect(freeKey("cuit", [])).toBe("cuit");
    expect(freeKey("a".repeat(40), ["a".repeat(40)])).toBe(`${"a".repeat(38)}_2`);
  });

  it("lo que se escribe en la clave queda en minúsculas, números y _", () => {
    expect(typedKey("Mi Clave-1")).toBe("miclave1");
  });

  it("dos claves chocan sin mirar mayúsculas", () => {
    const fields = [field("f-cuit", "CUIT"), field(null, "cuit", "Cuit")];
    expect(fieldUsingKey(fields, fields[1]!)?.name).toBe("CUIT");
    expect(fieldUsingKey(fields, field(null, "zona"))).toBeUndefined();
  });

  it("un campo está en «En WhatsApp» si es un lugar del título o de la descripción", () => {
    expect(fieldInPresentation({ title: ["text"], description: ["field:f-zona"] }, "f-zona")).toBe(true);
    expect(fieldInPresentation({ title: ["text"], description: ["detail"] }, "f-zona")).toBe(false);
    expect(fieldInPresentation(null, "f-zona")).toBe(false);
  });

  it("quitar el campo del orden pendiente lo cancela; «Texto», «Código» u otro campo lo conservan (224)", () => {
    const fields = [field("f-cuit", "cuit")];
    expect(sortAfterFields({ column: "f-plazo", descending: true }, fields)).toBeNull();
    expect(sortAfterFields({ column: "f-cuit", descending: true }, fields)).toEqual({ column: "f-cuit", descending: true });
    expect(sortAfterFields({ column: "Code", descending: false }, [])).toEqual({ column: "Code", descending: false });
    expect(sortAfterFields(null, fields)).toBeNull();
  });

  it("el sentido del orden se dice según el tipo de la columna", () => {
    const fields = [{ id: "f-n", type: "DecimalNumber" as const }, { id: "f-d", type: "Date" as const }, { id: "f-s", type: "YesNo" as const }, { id: "f-c", type: "Catalog" as const }];
    expect(sortKindOf("Text", fields)).toBe("text");
    expect(sortKindOf("f-n", fields)).toBe("number");
    expect(sortKindOf("f-d", fields)).toBe("date");
    expect(sortKindOf("f-s", fields)).toBe("yesNo");
    expect(sortKindOf("f-c", fields)).toBe("text");
    expect(sortOrderKey("text", true, true)).toBe("forms:catalog.sort.descendingInSentence");
    expect(sortOrderKey("date", false)).toBe("forms:catalog.sort.byKind.date.ascending");
  });

  it("«Listo» sin cambios no deja el catálogo con cambios", () => {
    const a = { fields: [field("f-cuit", "cuit")], confirmedRemovals: [] };
    expect(sameFieldsDraft(a, { fields: [{ ...a.fields[0]!, errors: { key: "x" } }], confirmedRemovals: [] })).toBe(true);
    expect(sameFieldsDraft(a, { fields: [{ ...a.fields[0]!, name: "CUIT" }], confirmedRemovals: [] })).toBe(false);
  });

  // E13 · F5: lo que viaja en el PUT o el POST, y cómo queda la ficha guardada mientras se relee.
  const referenceData = referenceDataFixture("es-AR");
  const profile = referenceData.cultures.find((culture) => culture.code === "es-AR")!;
  const esAR = {
    ...createFormatters({ referenceData, culture: "es-AR", timeZone: "UTC", translate: (key: string) => key }),
    isLoading: false,
    parseDecimalText: (input: string) => parseDecimalText(input, profile),
  } as unknown as FormatState;
  const t = (key: string) => key;

  it("la lista entera viaja en su orden: el guardado por su id, el nuevo por su id local; el largo, el rango y la fuente, solo en su tipo", () => {
    const plazo = { ...field("f-plazo", "plazo", "Plazo"), type: "WholeNumber" as const, min: "1.500", max: "12", maxLength: "40" };
    const zona = { ...field(null, "zona", "Zona"), type: "Catalog" as const, sourceCatalogId: "c-zonas", maxLength: "40" };
    const cuit = { ...field(null, "cuit", "CUIT"), maxLength: "13", sourceCatalogId: "c-otro" };
    expect(fieldInputsOf({ fields: [plazo, zona, cuit], confirmedRemovals: [] }, esAR, t)).toEqual([
      // «1.500» no se lee (207): va como está escrito y lo rechaza el servidor (lección 4).
      { id: "f-plazo", key: "plazo", name: "Plazo", type: "WholeNumber", sourceCatalogId: null, required: false, unique: false, maxLength: null, min: "1.500", max: "12", role: "Data" },
      { localId: "local-zona", key: "zona", name: "Zona", type: "Catalog", sourceCatalogId: "c-zonas", required: false, unique: false, maxLength: null, min: null, max: null, role: "Data" },
      { localId: "local-cuit", key: "cuit", name: "CUIT", type: "Text", sourceCatalogId: null, required: false, unique: false, maxLength: 13, min: null, max: null, role: "Data" },
    ]);
  });

  it("guardado, el nuevo toma el id que respondió el servidor y el que no sigue queda quitado", () => {
    const saved: FormCatalogFieldDetail[] = [
      { id: "f-plazo", key: "plazo", name: "Plazo", type: "WholeNumber", required: false, unique: false, isActive: true, valuesCount: 7, inUse: false },
      { id: "f-viejo", key: "viejo", name: "Viejo", type: "Text", required: false, unique: false, isActive: true, valuesCount: 2, inUse: false },
    ];
    const after = savedFieldsAfter([{ id: "f-plazo", key: "plazo", name: "Plazo de pago", type: "WholeNumber" }, { localId: "l-1", key: "cuit", name: "CUIT", type: "Text" }],
      [{ localId: "l-1", fieldId: "f-cuit" }], saved, () => null);
    expect(after.map((item) => [item.id, item.name, item.isActive, item.valuesCount])).toEqual([
      ["f-plazo", "Plazo de pago", true, 7], ["f-cuit", "CUIT", true, 0], ["f-viejo", "Viejo", false, 2]]);
  });

  it("suma en las claves quitadas los inactivos y los guardados sacados del borrador, y reserva «active» para campos nuevos (KAN-174 y KAN-176)", () => {
    const saved: FormCatalogFieldDetail[] = [
      { id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false },
      { id: "f-zona", key: "zona", name: "Zona", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false },
      { id: "f-rubro", key: "rubro", name: "Rubro", type: "Text", required: false, unique: false, isActive: false, valuesCount: 0, inUse: false },
    ];
    const removed = removedFieldKeysOf(saved, [field("f-cuit", "cuit", "CUIT")]);
    expect(removed).toEqual(["zona", "rubro"]);
    expect(freeKey("zona", removed)).toBe("zona_2");
    expect(isReservedFieldKey("code")).toBe(true);
    expect(isReservedFieldKey("active")).toBe(true);
    expect(freeKey(keyFromName("Active"), [])).toBe("active_2");
  });

  it("arma los campos ordenables con los guardados que siguen en el borrador y su tipo nuevo (KAN-171)", () => {
    const saved: FormCatalogFieldDetail[] = [
      { id: "f-cuit", key: "cuit", name: "CUIT", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false },
      { id: "f-zona", key: "zona", name: "Zona", type: "Catalog", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false },
      { id: "f-plazo", key: "plazo", name: "Plazo", type: "Text", required: false, unique: false, isActive: true, valuesCount: 0, inUse: false },
    ];
    const draft = {
      fields: [
        field("f-cuit", "cuit", "CUIT"),
        { ...field("f-plazo", "plazo", "Plazo de pago"), type: "WholeNumber" as const },
        field(null, "nuevo", "Nuevo"),
      ],
      confirmedRemovals: [],
    };
    expect(sortableFieldsOf(draft, saved)).toEqual([
      { id: "f-cuit", name: "CUIT", type: "Text", isActive: true },
      { id: "f-plazo", name: "Plazo de pago", type: "WholeNumber", isActive: true },
    ]);
  });

  it("valida fuente obligatoria, largo 1–300, mínimo mayor que máximo y claves reservadas o quitadas (KAN-181 y KAN-174)", () => {
    const ctx = { list: [] as CatalogFieldDraft[], removedKeys: ["zona"], catalogId: "c-propio", format: esAR, t };
    expect(validateCatalogField({ ...field(null, "zona_2", "Zona"), type: "Catalog" }, ctx).catalog)
      .toBe("forms:catalog.fieldsDialog.catalogRequired");
    expect(validateCatalogField({ ...field(null, "obs", "Obs"), maxLength: "400" }, ctx).length)
      .toBe("forms:catalog.fieldsDialog.lengthRange");
    expect(validateCatalogField({ ...field(null, "plazo", "Plazo"), type: "WholeNumber", min: "10", max: "5" }, ctx).range)
      .toBe("forms:catalog.fieldsDialog.rangeOrder");
    expect(validateCatalogField({ ...field(null, "code", "Código") }, ctx).key)
      .toBe("forms:catalog.fieldsDialog.keyReserved");
    expect(validateCatalogField({ ...field(null, "active", "Active") }, ctx).key)
      .toBe("forms:catalog.fieldsDialog.keyReserved");
    // Un campo ya guardado con clave «active» se sigue pudiendo editar sin error de clave (KAN-176).
    expect(validateCatalogField({ ...field("f-active", "active", "Active") }, ctx).key).toBeUndefined();
    expect(validateCatalogField({ ...field(null, "zona", "Zona") }, ctx).key)
      .toBe("forms:catalog.fieldsDialog.keyRemoved");
  });

  it("en un catálogo nuevo, sin id, un campo «De un catálogo» sin elegir dice que falta, no que es este catálogo (KAN-181)", () => {
    const ctx = { list: [] as CatalogFieldDraft[], removedKeys: [], catalogId: null, format: esAR, t };
    const region = { ...field(null, "region", "Región"), type: "Catalog" as const };
    expect(validateCatalogField(region, ctx).catalog).toBe("forms:catalog.fieldsDialog.catalogRequired");
    expect(validateCatalogField({ ...region, sourceCatalogId: "c-zonas" }, ctx).catalog).toBeUndefined();
    expect(validateCatalogField({ ...region, sourceCatalogId: "c-propio" }, { ...ctx, catalogId: "c-propio" }).catalog)
      .toBe("forms:catalog.fieldsDialog.sameCatalog");
  });

  it("un campo nuevo sin nombre dice solo que falta el nombre: la clave nace de él; escrita a mano y borrada, pide la clave", () => {
    const ctx = { list: [] as CatalogFieldDraft[], removedKeys: [], catalogId: "c-propio", format: esAR, t };
    expect(validateCatalogField({ ...newFieldDraft(), unique: true }, ctx)).toEqual({ name: "forms:catalog.fieldsDialog.nameRequired" });
    expect(validateCatalogField({ ...newFieldDraft(), name: "Rubro", keyEdited: true }, ctx).key).toBe("forms:catalog.fieldsDialog.keyRequired");
  });

  // «Listo» y el respaldo de «Guardar cambios» guardan en el campo solo lo que se ve al tocar el botón; lo que depende de otro
  // campo (la clave repetida) se recalcula al dibujarlo, así no queda fijo cuando se corrige del otro lado (KAN-181).
  it("checkCatalogFields descarta los nuevos en blanco, dice el primero que frena y guarda solo lo que falta, sin pisar al servidor", () => {
    const ctx = { removedKeys: [], catalogId: "c-propio", format: esAR, t };
    const rubro = field(null, "rubro", "Rubro"), otro = field(null, "rubro", "Rubro");
    const sinNombre = { ...field(null, "", ""), localKey: "local-sin", unique: true, errors: { type: "Del servidor." } };
    const checked = checkCatalogFields([rubro, { ...otro, localKey: "local-otro" }, sinNombre, newFieldDraft()], ctx);
    expect(checked.first).toEqual({ localKey: "local-rubro", part: "key", message: "forms:catalog.fieldsDialog.keyDuplicate" });
    expect(checked.fields.map((item) => item.errors)).toEqual([undefined, undefined, { type: "Del servidor.", name: "forms:catalog.fieldsDialog.nameRequired" }]);
    expect(checkCatalogFields([rubro], ctx)).toEqual({ fields: [rubro], first: null });
  });
});
