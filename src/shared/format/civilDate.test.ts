import { describe, expect, it } from "vitest";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { addCivilDays, civilWeekday } from "./civilDate";
import { createFormatters } from "./formatters";

function format(culture = "es-AR", timeZone = "America/Argentina/Buenos_Aires") {
  return createFormatters({ referenceData: referenceDataFixture(), culture, timeZone, now: "2026-11-01T01:30:00Z", translate: (key) => key });
}

describe("fechas civiles del tablero (E15)", () => {
  it("suma días sin zona, cruzando meses, años y bisiestos, y sin llevar los años tempranos al siglo XX", () => {
    expect(addCivilDays("2026-09-28", 6)).toBe("2026-10-04");
    expect(addCivilDays("2026-12-28", 6)).toBe("2027-01-03");
    expect(addCivilDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addCivilDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addCivilDays("0099-12-31", 1)).toBe("0100-01-01");
    expect(() => addCivilDays("2026-02-30", 1)).toThrow();
    expect(() => addCivilDays("2026-10-01T00:00:00Z", 1)).toThrow();
  });

  it("dice el día de la semana como ISO 8601: lunes 1 y domingo 7", () => {
    expect(civilWeekday("2026-09-28")).toBe(1);
    expect(civilWeekday("2026-10-04")).toBe(7);
    expect(civilWeekday("2026-10-15")).toBe(4);
  });

  // 205: el cartel de una semana es su rango, de lunes a domingo, con la fecha completa en las dos puntas.
  it("escribe una semana como su rango, en cada cultura", () => {
    expect(format().formatWeek("2026-09-21")).toBe("21/09/2026 – 27/09/2026");
    expect(format().formatWeek("2026-12-28")).toBe("28/12/2026 – 03/01/2027");
    expect(format("en-US").formatWeek("2026-09-21")).toBe("09/21/2026 – 09/27/2026");
  });
});
