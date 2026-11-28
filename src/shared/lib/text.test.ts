import { describe, expect, it } from "vitest";
import { capitalize, foldText, stripDiacritics } from "./text";

describe("shared/lib/text", () => {
  it("stripDiacritics quita tildes y diacríticos conservando la caja", () => {
    expect(stripDiacritics("Árbol Ñandú Crème")).toBe("Arbol Nandu Creme");
    expect(stripDiacritics("Categorías")).toBe("Categorias");
  });

  it("stripDiacritics quita lo mismo que el back (`UnicodeCategory.NonSpacingMark`): las marcas sin espacio, también fuera del bloque U+0300–U+036F", () => {
    // Los puntos del hebreo y el selector de emoji (U+FE0F) son marcas sin espacio; el back también los saca.
    expect(stripDiacritics("שָׁלוֹם")).toBe("שלום");
    expect(stripDiacritics("1️")).toBe("1");
    // El círculo del número (U+20E3, una marca que encierra) y el signo de vocal del devanagari (U+093E, una marca con espacio)
    // no son tildes: el back los deja, y acá también.
    expect(stripDiacritics("1️⃣")).toBe("1⃣");
    expect(stripDiacritics("का")).toBe("का");
  });

  it("foldText pliega tildes y mayúsculas para búsqueda", () => {
    expect(foldText("Córdoba · ÁREA")).toBe("cordoba · area");
    expect(foldText("Español")).toBe("espanol");
  });

  it("capitalize pone en mayúscula la primera letra respetando cultura", () => {
    expect(capitalize("español", "es-AR")).toBe("Español");
    expect(capitalize("english", "en-US")).toBe("English");
    expect(capitalize("")).toBe("");
  });
});
