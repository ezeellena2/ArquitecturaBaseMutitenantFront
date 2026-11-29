import { describe, expect, it, vi } from "vitest";
import { capitalize, foldText, normalizeKey, stripDiacritics } from "./text";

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

  it("normalizeKey pasa a NFC y mayúscula invariante como IdentifierNormalizer.NormalizeKey, también en turco (KAN-183)", () => {
    expect(normalizeKey("  ÁREA ")).toBe(normalizeKey("A\u0301REA"));
    expect(normalizeKey("a\u0301rea")).toBe("ÁREA");
    const upper = vi.spyOn(String.prototype, "toLocaleUpperCase").mockImplementation(function (this: string) {
      return this.replaceAll("i", "İ").toUpperCase();
    });
    const lower = vi.spyOn(String.prototype, "toLocaleLowerCase").mockImplementation(function (this: string) {
      return this.replaceAll("I", "ı").toLowerCase();
    });
    try {
      expect(normalizeKey("codigo")).toBe("CODIGO");
      expect(normalizeKey("CODIGO")).toBe(normalizeKey("codigo"));
    } finally {
      upper.mockRestore();
      lower.mockRestore();
    }
  });

  // `ToUpperInvariant` de .NET pasa a mayúscula letra por letra, sin los casos especiales de JS que dan más de una letra, y deja
  // «ı» como está (lo comprobamos con .NET 10). `Trim()` saca lo que Unicode llama espacio (`White_Space`): también U+0085, y no
  // U+FEFF, al revés que el `trim()` de JS (KAN-183).
  it("normalizeKey no agranda una letra ni saca otros bordes que el back: «ß», «ﬁ» e «ı» quedan; U+0085 se va y U+FEFF queda", () => {
    expect(normalizeKey("straße")).toBe("STRAßE");
    expect(normalizeKey("ﬁla")).toBe("ﬁLA");
    expect(normalizeKey("ıd")).toBe("ıD");
    expect(normalizeKey("ǆ")).toBe("Ǆ");
    expect(normalizeKey("\u0085área ")).toBe("ÁREA");
    expect(normalizeKey("﻿área")).toBe("﻿ÁREA");
  });
});
