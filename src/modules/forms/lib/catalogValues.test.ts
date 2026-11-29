import { describe, expect, it, vi } from "vitest";
import { createFormatters } from "@/shared/format/formatters";
import type { FormatState } from "@/shared/format/useFormat";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { codeFromText, compareCanonicalDecimals, displayValue, editableValue, sameText, uniqueCode } from "./catalogValues";

// Los números los formatea shared/format, el de verdad; la fecha, una marca para ver que pasa por formatDate.
const esAR = {
  ...createFormatters({ referenceData: referenceDataFixture("es-AR"), culture: "es-AR", timeZone: "UTC", translate: (key: string) => key }),
  isLoading: false, formatDate: (value: string) => `fecha ${value}`,
} as unknown as FormatState;

describe("los valores y los códigos de un catálogo", () => {
  it("el código sale del texto: las iniciales con tres palabras o más, si no, las tres primeras letras, sin acentos", () => {
    expect(codeFromText("Seguimiento")).toBe("SEG");
    expect(codeFromText("Gran Buenos Aires")).toBe("GBA");
    expect(codeFromText("Reparación")).toBe("REP");
    expect(uniqueCode("SEG", new Set(["SEG", "SEG2"]))).toBe("SEG3");
    expect(uniqueCode("VEN", new Set(["SEG"]))).toBe("VEN");
  });

  it("el código sale igual en un navegador en turco: «iva» da IVA y no İVA", () => {
    const turkish = vi.spyOn(String.prototype, "toLocaleUpperCase").mockImplementation(function (this: string) {
      return this.replaceAll("i", "İ").toUpperCase();
    });
    try {
      expect(codeFromText("iva incluido")).toBe("IVA");
    } finally {
      turkish.mockRestore();
    }
  });

  it("el canónico se ve con la región del idioma, sin perder dígitos, y se escribe sin miles", () => {
    expect(displayValue("2500.5", "DecimalNumber", esAR)).toBe("2.500,5");
    expect(displayValue("-123456789012345678", "WholeNumber", esAR)).toBe("-123.456.789.012.345.678");
    expect(displayValue("2026-11-27", "Date", esAR)).toBe("fecha 2026-11-27");
    expect(displayValue(null, "Text", esAR)).toBe("");
    expect(editableValue("2500.5", "DecimalNumber", esAR)).toBe("2500,5");
  });

  it("dos textos son el mismo sin mirar mayúsculas, espacios, acentos descompuestos ni navegador en turco (KAN-183)", () => {
    expect(sameText(" Venta ", "venta")).toBe(true);
    expect(sameText("Venta", "Ventas")).toBe(false);
    expect(sameText("ÁREA", "A\u0301REA")).toBe(true);
    expect(sameText("Ámbito", "a\u0301mbito")).toBe(true);
    const turkish = vi.spyOn(String.prototype, "toLocaleLowerCase").mockImplementation(function (this: string) {
      return this.replaceAll("I", "ı").toLowerCase();
    });
    try {
      expect(sameText("CODIGO", "codigo")).toBe(true);
    } finally {
      turkish.mockRestore();
    }
  });

  it("compara decimales canónicos con signos, ceros y más de 15 dígitos sin pasar por Number (KAN-181)", () => {
    expect(compareCanonicalDecimals("10", "5")).toBe(1);
    expect(compareCanonicalDecimals("-10", "-5")).toBe(-1);
    expect(compareCanonicalDecimals("1.50", "1.5")).toBe(0);
    expect(compareCanonicalDecimals("-0.0", "0")).toBe(0);
    expect(compareCanonicalDecimals("9007199254740993", "9007199254740992")).toBe(1);
  });
});
