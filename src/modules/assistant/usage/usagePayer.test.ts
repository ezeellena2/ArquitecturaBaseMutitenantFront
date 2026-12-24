import { describe, expect, it } from "vitest";
import { budgetNotice, budgetPayer, payerSentence } from "./usagePayer";

const usd = (amount: number) => ({ amount, currency: "USD" });

describe("quién paga el tope del mes", () => {
  it.each([
    ["con costo de Plataforma", { budget: usd(100), platformKeyCost: usd(80) }, "PlatformKey"],
    ["con costo de Plataforma en cero", { budget: usd(100), platformKeyCost: usd(0) }, "PlatformKey"],
    ["sin costo de Plataforma", { budget: usd(100), platformKeyCost: null }, "OwnKey"],
    ["con las dos claves en el mes no hay tope", { budget: null, platformKeyCost: usd(20) }, null],
    ["sin consumo", { budget: null, platformKeyCost: null }, null],
    ["sin el dato", { budget: usd(100) }, null],
  ] as const)("%s", (_, data, payer) => { expect(budgetPayer(data)).toBe(payer); });
});

describe("aviso del tope", () => {
  it.each([
    ["WithinLimit", 0.7999, null], ["NearLimit", 0.8, "NearLimit"], ["NearLimit", 0.9999, "NearLimit"],
    ["LimitReached", 1, "LimitReached"], ["LimitReached", 1.25, "LimitReached"],
  ] as const)("%s con %s, en el mes en curso", (status, fraction, notice) => {
    expect(budgetNotice({ month: "2026-12", budgetProgress: { status, fraction } }, "2026-12")).toBe(notice);
  });
  it("un mes pasado o sin progreso no avisa en presente", () => {
    expect(budgetNotice({ month: "2026-11", budgetProgress: { status: "LimitReached", fraction: 1 } }, "2026-12")).toBeNull();
    expect(budgetNotice({ month: "2026-12", budgetProgress: null }, "2026-12")).toBeNull();
  });
});

describe("la frase de cada fila", () => {
  it.each([
    ["organization", "PlatformKey", "platform"], ["organization", "OwnKey", "own"], ["organization", null, null],
    ["personal", "PlatformKey", "personal"], ["operator", "PlatformKey", "operators"], ["day", null, null], ["person", null, null],
  ] as const)("%s con %s", (kind, fundingMode, sentence) => { expect(payerSentence({ kind, fundingMode })).toBe(sentence); });
});
