import { describe, expect, it } from "vitest";
import { addCivilDays } from "@/shared/format/civilDate";
import type { FormDashboardNumberCardResponse, FormDashboardResponse } from "../api/types";
import {
  automaticSettings,
  axisMarks,
  barHeights,
  breakdownRows,
  countedNumber,
  dashboardCards,
  hideCard,
  isAutomatic,
  peakIndexes,
  pruneSettings,
  setCountBy,
  showCard,
} from "./dashboard";

const amount: FormDashboardNumberCardResponse = {
  fieldId: "f-monto", label: "Monto estimado", decimals: 2, sum: "1217381", average: "50724.21", min: "0", max: "212000", buckets: [],
};

const data: FormDashboardResponse = {
  period: "Day",
  total: 24,
  buckets: [],
  numbers: [amount],
  choices: [{ fieldId: "f-venta", label: "¿Se concretó la venta?", type: "YesNo", answered: 22, options: [] }],
  respondents: [],
};

function days(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addCivilDays(from, index));
}

describe("tablero de respuestas (F8)", () => {
  it("arma las tarjetas en el orden automático, con sus claves", () => {
    expect(dashboardCards(data).map((card) => card.key)).toEqual(["received", "number:f-monto", "choice:f-venta", "respondents"]);
  });

  it("quita, devuelve, cuenta y vuelve al automático sin guardar lo que ya es automático", () => {
    const hidden = hideCard(automaticSettings, "choice:f-venta");
    expect(hidden.hiddenCards).toEqual(["choice:f-venta"]);
    expect(hideCard(hidden, "choice:f-venta")).toBe(hidden);
    expect(showCard(hidden, "choice:f-venta").hiddenCards).toEqual([]);

    const summed = setCountBy(automaticSettings, "respondents", "f-monto");
    expect(summed.countBy).toEqual({ respondents: "sum:f-monto" });
    expect(countedNumber(summed, "respondents", [amount])).toBe(amount);
    expect(setCountBy(summed, "respondents", null).countBy).toEqual({});
    expect(isAutomatic(setCountBy(summed, "respondents", null))).toBe(true);
    expect(isAutomatic(hidden)).toBe(false);
  });

  it("cuenta cantidad si el total que se eligió es de una pregunta que ya no está", () => {
    expect(countedNumber({ hiddenCards: [], countBy: { respondents: "sum:f-retirada" } }, "respondents", [amount])).toBeNull();
    expect(countedNumber({ hiddenCards: [], countBy: { respondents: "count" } }, "respondents", [amount])).toBeNull();
  });

  it("no guarda tarjetas ni totales que ya no existen en la versión activa", () => {
    const cards = dashboardCards(data);
    expect(pruneSettings({
      hiddenCards: ["choice:f-venta", "choice:f-retirada", "number:f-monto"],
      countBy: { "choice:f-venta": "sum:f-monto", respondents: "sum:f-retirada", "number:f-monto": "sum:f-monto", received: "count" },
    }, cards)).toEqual({ hiddenCards: ["choice:f-venta", "number:f-monto"], countBy: { "choice:f-venta": "sum:f-monto" } });
  });

  it("toma la parte del back, de la cantidad o del total que cuenta, y deja «Otras» al final", () => {
    const rows = breakdownRows(
      [{ label: "Sí", count: 14, share: 0.64, sums: { "f-monto": "900000" }, sumShares: { "f-monto": 0.74 } }],
      { label: "", count: 2, share: null, sums: {}, sumShares: {} },
      null,
      (row, others) => (others ? "Otras" : row.label),
    );
    expect(rows).toEqual([
      { key: "row-0", label: "Sí", others: false, count: 14, sum: null, share: 0.64 },
      { key: "others", label: "Otras", others: true, count: 2, sum: null, share: null },
    ]);
    const summed = breakdownRows(
      [{ label: "Sí", count: 14, share: 0.64, sums: { "f-monto": "900000" }, sumShares: { "f-monto": 0.74 } }],
      null,
      amount,
      (row) => row.label,
    );
    expect(summed[0]).toMatchObject({ sum: "900000", share: 0.74 });
  });

  it("lleva la barra más alta al tope y deja sin alto los períodos vacíos", () => {
    expect(barHeights([1, 0, 2, 3], 0.75)).toEqual([0.25, 0, 0.5, 0.75]);
    expect(barHeights([0, 0], 0.75)).toEqual([0, 0]);
    expect(barHeights([-5, 10], 0.66)).toEqual([0, 0.66]);
  });

  it("pone la cifra en la barra más alta y en la que sigue solo si no se pisan", () => {
    expect(peakIndexes([125, 0, 88, 212, 31, 160], 2)).toEqual([3, 5]);
    expect(peakIndexes([125, 0, 88, 212, 200, 160], 2)).toEqual([3, 5]);
    expect(peakIndexes([0, 0], 2)).toEqual([]);
  });

  it("por día, en la compu, marca los lunes con la fecha completa y saltea si no entran", () => {
    const starts = days("2026-09-26", 20);
    expect(axisMarks(starts, "Day", { phone: false, maxMarks: 10 }).map((mark) => starts[mark.index])).toEqual([
      "2026-09-28", "2026-10-05", "2026-10-12",
    ]);
    expect(axisMarks(starts, "Day", { phone: false, maxMarks: 2 }).map((mark) => starts[mark.index])).toEqual([
      "2026-09-28", "2026-10-12",
    ]);
    // Sin lunes en el rango, la primera.
    expect(axisMarks(days("2026-10-01", 3), "Day", { phone: false, maxMarks: 10 })).toEqual([{ index: 0, align: "start" }]);
  });

  it("por semana y por mes marca cada período, y de a parejo si no entran", () => {
    const weeks = ["2026-09-21", "2026-09-28", "2026-10-05", "2026-10-12"];
    expect(axisMarks(weeks, "Week", { phone: false, maxMarks: 10 }).map((mark) => mark.index)).toEqual([0, 1, 2, 3]);
    expect(axisMarks(weeks, "Month", { phone: false, maxMarks: 2 }).map((mark) => mark.index)).toEqual([0, 2]);
  });

  it("en el teléfono marca la primera y la última, pegadas a los bordes, y reparte las que entran", () => {
    const starts = days("2026-10-06", 10);
    expect(axisMarks(starts, "Day", { phone: true, maxMarks: 4 })).toEqual([
      { index: 0, align: "start" }, { index: 3, align: "center" }, { index: 6, align: "center" }, { index: 9, align: "end" },
    ]);
    expect(axisMarks(starts, "Day", { phone: true, maxMarks: 2 }).map((mark) => mark.index)).toEqual([0, 9]);
  });

  it("pega al borde la marca que se saldría de la tarjeta", () => {
    const weeks = Array.from({ length: 40 }, (_, index) => addCivilDays("2026-01-05", index * 7));
    const marks = axisMarks(weeks, "Week", { phone: false, maxMarks: 40 });
    expect(marks[1]).toEqual({ index: 1, align: "start" });
    expect(marks[20]).toEqual({ index: 20, align: "center" });
    expect(marks[38]).toEqual({ index: 38, align: "end" });
  });
});
