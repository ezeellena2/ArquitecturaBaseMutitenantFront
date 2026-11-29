import { describe, expect, it } from "vitest";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { NumberAmbiguousError, parseDate, parseDateTime, parseDecimal, parseDecimalText, parseMoney, parsePercent, parseTime } from "./parsers";

const referenceData = referenceDataFixture();
const spanish = referenceData.cultures[0];
const english = referenceData.cultures[1];

describe("entrada según Cultures", () => {
  it("interpreta agrupación y decimal de cada cultura sin usar la configuración del navegador", () => {
    expect(parseDecimal("1.234,50", spanish)).toBe(1234.5);
    expect(parseDecimal("1,234.50", english)).toBe(1234.5);
    expect(parseDecimal("-12,5", spanish)).toBe(-12.5);
    expect(parseDecimal("  ", spanish)).toBeNull();
    expect(() => parseDecimal("12.34,5", spanish)).toThrow();
    expect(() => parseDecimal("1,234.5", spanish)).toThrow();
    expect(() => parseDecimal("Infinity", english)).toThrow();
  });

  // 207: lo que se lee distinto con y sin los miles es un error de su campo, que pide escribirlo sin separador de miles.
  it("marca como ambiguo el número con un solo separador de miles y sin decimales, en la región de cada idioma", () => {
    for (const input of ["1.500", "12.500", "125.500", "-1.500", " 1.500 "]) {
      expect(() => parseDecimal(input, spanish), input).toThrow(NumberAmbiguousError);
    }
    for (const input of ["1,500", "125,500", "-1,500"]) {
      expect(() => parseDecimal(input, english), input).toThrow(NumberAmbiguousError);
    }
    expect(parseDecimal("1500", spanish)).toBe(1500);
    expect(parseDecimal("1,5", spanish)).toBe(1.5);
    expect(parseDecimal("1500,5", spanish)).toBe(1500.5);
    expect(parseDecimal("1.500,5", spanish)).toBe(1500.5);
    expect(parseDecimal("1.234.567", spanish)).toBe(1234567);
    expect(parseDecimal("1.5", english)).toBe(1.5);
    expect(parseDecimal("1,500.5", english)).toBe(1500.5);
    expect(parseDecimal("1,234,567", english)).toBe(1234567);
    expect(() => parseDecimal("1.5", spanish)).not.toThrow(NumberAmbiguousError);
    expect(() => parseDecimal("1.5", spanish)).toThrow();
  });

  it("el monto y el porcentaje ambiguos se marcan igual que el número", () => {
    expect(() => parseMoney("1.500", "ARS", spanish, referenceData)).toThrow(NumberAmbiguousError);
    expect(parseMoney("1.500,00", "ARS", spanish, referenceData)).toEqual({ amount: 1500, currency: "ARS" });
    expect(() => parsePercent("1.500", spanish)).toThrow(NumberAmbiguousError);
    expect(() => parsePercent("1,500%", english)).toThrow(NumberAmbiguousError);
  });

  it("emite el contrato Money y valida los decimales desde Currencies, sin redondear", () => {
    expect(parseMoney("1.234,50", "ARS", spanish, referenceData))
      .toEqual({ amount: 1234.5, currency: "ARS" });
    expect(parseMoney("", "ARS", spanish, referenceData)).toBeNull();
    expect(() => parseMoney("1,234", "ARS", spanish, referenceData)).toThrow();
    expect(() => parseMoney("1,00", "XXX", spanish, referenceData)).toThrow();

    const noMinorUnits = {
      ...referenceData,
      currencies: [{ ...referenceData.currencies[0], minorUnits: 0 }],
    };
    expect(parseMoney("1234", "ARS", spanish, noMinorUnits))
      .toEqual({ amount: 1234, currency: "ARS" });
    expect(() => parseMoney("1234,5", "ARS", spanish, noMinorUnits)).toThrow();
  });

  it("rechaza decimales que Number no puede conservar sin redondeo silencioso", () => {
    expect(parseMoney("1.234.567.890.123,45", "ARS", spanish, referenceData))
      .toEqual({ amount: 1234567890123.45, currency: "ARS" });
    expect(() => parseMoney("123.456.789.012.345,67", "ARS", spanish, referenceData)).toThrow();
    expect(() => parseDecimal("123.456.789.012.345,67", spanish)).toThrow();
    expect(() => parseDecimal(`0,${"0".repeat(323)}1`, spanish)).toThrow();
  });

  it("no ofrece una moneda deshabilitada para un dato nuevo", () => {
    const disabled = {
      ...referenceData,
      currencies: [{ ...referenceData.currencies[0], isEnabled: false }],
    };
    expect(() => parseMoney("1", "ARS", spanish, disabled)).toThrow();
  });

  it("convierte el porcentaje visible a la fracción HTTP y preserva el vacío", () => {
    expect(parsePercent("12,5", spanish)).toBe(0.125);
    expect(parsePercent("12.5", english)).toBe(0.125);
    expect(parsePercent("8,2", spanish)).toBe(0.082);
    expect(parsePercent("", spanish)).toBeNull();
    expect(() => parsePercent("12.5", spanish)).toThrow();
  });

  it("interpreta DateOnly por DatePattern, valida calendario y no mueve la fecha por zona", () => {
    expect(parseDate("27/09/2026", spanish)).toBe("2026-09-27");
    expect(parseDate("09/27/2026", english)).toBe("2026-09-27");
    expect(parseDate("29/02/2024", spanish)).toBe("2024-02-29");
    expect(parseDate("", spanish)).toBeNull();
    expect(() => parseDate("31/02/2026", spanish)).toThrow();
    expect(() => parseDate("02/29/2025", english)).toThrow();
    expect(() => parseDate("2026-09-27", spanish)).toThrow();
  });

  it("interpreta TimeOnly según TimePattern y emite HH:mm:ss sin zona", () => {
    expect(parseTime("14:35", spanish)).toBe("14:35:00");
    expect(parseTime("2:35 PM", english)).toBe("14:35:00");
    expect(parseTime("12:05 AM", english)).toBe("00:05:00");
    expect(parseTime("", spanish)).toBeNull();
    expect(() => parseTime("24:00", spanish)).toThrow();
    expect(() => parseTime("2:35", english)).toThrow();
  });

  it("lee los designadores de Cultures y rechaza los del host cuando difieren", () => {
    const custom = { ...english, amDesignator: "a. m.", pmDesignator: "p. m." };
    expect(parseTime("2:35 p. m.", custom)).toBe("14:35:00");
    expect(parseTime("12:05 a. m.", custom)).toBe("00:05:00");
    expect(() => parseTime("2:35 PM", custom)).toThrow();
    expect(parseDateTime("09/27/2026, 2:35 p. m.", custom, "UTC"))
      .toBe("2026-09-27T14:35:00Z");
  });

  it("convierte la fecha y hora de la cultura y zona efectiva a un instante UTC", () => {
    const zone = "America/Argentina/Buenos_Aires";
    // 205: la hora va después de una coma, como la escribe el patrón de la cultura.
    expect(parseDateTime("27/09/2026, 14:35", spanish, zone))
      .toBe("2026-09-27T17:35:00Z");
    expect(parseDateTime("09/27/2026, 2:35 PM", english, zone))
      .toBe("2026-09-27T17:35:00Z");
    expect(parseDateTime("", spanish, zone)).toBeNull();
    expect(() => parseDateTime("31/02/2026, 14:35", spanish, zone)).toThrow();
  });

  it("rechaza una hora local inexistente o ambigua durante cambio horario", () => {
    const zone = "America/New_York";
    expect(() => parseDateTime("03/08/2026, 2:30 AM", english, zone)).toThrow();
    expect(() => parseDateTime("11/01/2026, 1:30 AM", english, zone)).toThrow();
    expect(parseDateTime("11/01/2026, 2:30 AM", english, zone))
      .toBe("2026-11-01T07:30:00Z");
  });

  it("admite el símbolo visible del porcentaje además de su valor numérico", () => {
    expect(parsePercent("12,5%", spanish)).toBe(0.125);
    expect(parsePercent("12,5 %", spanish)).toBe(0.125);
    expect(parsePercent("12.5%", english)).toBe(0.125);
    expect(() => parsePercent("%", spanish)).toThrow();
  });
});

describe("la fecha civil de parseDate y parseDateTime", () => {
  it("rechazan con el mismo error el día que no existe o se sale de rango, y aceptan los bordes del calendario", () => {
    const zone = "America/Argentina/Buenos_Aires";
    for (const input of ["31/02/2026", "29/02/2025", "00/01/2026", "32/01/2026", "15/00/2026", "15/13/2026", "01/01/0000"]) {
      expect(() => parseDate(input, spanish), input).toThrow("La fecha civil no es válida.");
      expect(() => parseDateTime(`${input}, 14:35`, spanish, zone), input).toThrow("La fecha civil no es válida.");
    }
    expect(parseDate("29/02/2024", spanish)).toBe("2024-02-29");
    expect(parseDate("01/01/0001", spanish)).toBe("0001-01-01");
    expect(parseDate("31/12/9999", spanish)).toBe("9999-12-31");
    expect(parseDateTime("29/02/2024, 14:35", spanish, zone)).toBe("2024-02-29T17:35:00Z");
  });
});

describe("parseDecimalText (C6 de la E12)", () => {
  it("lee como parseDecimal y devuelve el texto canónico con punto", () => {
    expect(parseDecimalText("", spanish)).toBeNull();
    expect(parseDecimalText("4.800,50", spanish)).toBe("4800.50");
    expect(parseDecimalText("1500", spanish)).toBe("1500");
    expect(parseDecimalText("+007,5", spanish)).toBe("7.5");
    expect(parseDecimalText("-0", spanish)).toBe("0");
    expect(parseDecimalText("-1,25", spanish)).toBe("-1.25");
    expect(parseDecimalText("1,234.5", english)).toBe("1234.5");
  });

  it("«1.500» en español es el mismo NumberAmbiguousError, y lo que no es un número, un error", () => {
    expect(() => parseDecimalText("1.500", spanish)).toThrow(NumberAmbiguousError);
    expect(() => parseDecimalText("1,500", english)).toThrow(NumberAmbiguousError);
    expect(() => parseDecimalText("mil", spanish)).toThrow(Error);
    expect(() => parseDecimalText("1.5", spanish)).toThrow(Error);
  });

  it("uno de 18 dígitos llega entero, sin pasar por Number", () => {
    expect(parseDecimalText("123456789012345678", spanish)).toBe("123456789012345678");
    expect(parseDecimalText("123.456.789.012.345.678,0123456789", spanish)).toBe("123456789012345678.0123456789");
    expect(() => parseDecimal("123456789012345678", spanish)).toThrow(Error);
  });
});
