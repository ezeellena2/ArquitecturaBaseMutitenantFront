import { describe, expect, it } from "vitest";
import type { FormFormulaToken } from "../api/types";
import { createEmptyQuestion } from "./formDraft";
import { questionReferenceId } from "./formDraftLogic";
import { evaluateFormula, compileFormula, formulaSources, hasBrokenFormula, type FormulaData } from "./formula";

const values: FormulaData = {
  question: () => null,
  catalogField: () => null,
  rowSum: () => [],
};
const number = (value: string): FormFormulaToken => ({ kind: "number", value });
const op = (value: "+" | "-" | "*" | "/"): FormFormulaToken => ({ kind: "op", op: value });

describe("fórmulas del editor", () => {
  it("aplica precedencia, paréntesis y redondeo al par en ambos signos", () => {
    const calculate = (tokens: FormFormulaToken[], decimals = 2) => evaluateFormula({ tokens, decimals }, values);
    expect(calculate([number("1.23"), op("+"), number("2"), op("*"), number("3")])).toBe("7.23");
    expect(calculate([{ kind: "open" }, number("1"), op("+"), number("2"), { kind: "close" }, op("*"), number("3")])).toBe("9.00");
    expect(calculate([number("2.205")])).toBe("2.20");
    expect(calculate([number("-2.215")])).toBe("-2.22");
    expect(calculate([number("1"), op("/"), number("3")], 6)).toBe("0.333333");
  });

  it("mantiene vacíos la falta de datos, división por cero y ambos desbordes", () => {
    const calculate = (tokens: FormFormulaToken[], currency?: string) => evaluateFormula({ tokens, decimals: 2, currency }, values);
    expect(calculate([number("1"), op("/"), number("0")])).toBeNull();
    expect(calculate([{ kind: "question", fieldId: "number" }])).toBeNull();
    expect(calculate([number("10000000000000")], "ARS")).toBeNull();
    expect(calculate([number("1000000000000000")])).toBeNull();
    expect(calculate([number("79228162514264337593543950335"), op("+"), number("1"), op("-"), number("79228162514264337593543950335")])).toBeNull();
  });

  it("suma los ítems que tienen valor y conserva el estado de un prefijo incompleto", () => {
    const formula = { decimals: 2, tokens: [{ kind: "rowSum", fieldId: "price" } satisfies FormFormulaToken] };
    expect(evaluateFormula(formula, { ...values, rowSum: () => [null, "2.20", "0"] })).toBe("2.20");
    expect(evaluateFormula(formula, { ...values, rowSum: () => [null] })).toBeNull();
    expect(compileFormula([number("12"), op("+")])).toMatchObject({ state: "operand", operator: "+" });
    expect(compileFormula([{ kind: "open" }, number("12")])).toMatchObject({ state: "close" });
  });

  it("distingue los datos del mismo ítem de las sumas que un cálculo exterior puede usar", () => {
    const outside = createEmptyQuestion("Number");
    const block = createEmptyQuestion("Rows");
    const rowsOf = questionReferenceId(block);
    const quantity = { ...createEmptyQuestion("Number"), rowsOf };
    const subtotal = { ...createEmptyQuestion("Calculation"), rowsOf };
    const total = createEmptyQuestion("Calculation");
    const all = [outside, block, quantity, subtotal, total].map((question) => ({ itemKind: "question" as const, question }));
    expect(formulaSources(all, subtotal)).toMatchObject({ questions: [quantity], rowSums: [] });
    expect(formulaSources(all, total)).toMatchObject({ questions: [outside], rowSums: [quantity, subtotal] });
  });
  it("marca rota la fórmula que usa una pregunta que ya no está antes ni es numérica", () => {
    const price = createEmptyQuestion("Number");
    const total = { ...createEmptyQuestion("Calculation"), calculation: { decimals: 0, tokens: [{ kind: "question", fieldId: questionReferenceId(price) }] as FormFormulaToken[] } };
    const items = (...questions: (typeof price)[]) => questions.map((question) => ({ itemKind: "question" as const, question }));

    expect(hasBrokenFormula(total, items(price, total))).toBe(false);
    expect(hasBrokenFormula(total, items(total, price))).toBe(true);
    expect(hasBrokenFormula(total, items({ ...price, kind: "ShortText" }, total))).toBe(true);
    expect(hasBrokenFormula(total, items(total))).toBe(true);
  });
});
