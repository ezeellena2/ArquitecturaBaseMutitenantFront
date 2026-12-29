// Contrasta la regla del editor y del marco con el mismo contrato de BrandPaletteRule del servidor.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { derivePalette, emptyColors, examples, factoryTokens, type BrandColors } from "./palette";
import { applyBrand } from "./applyBrand";

interface Pair {
  text: string | string[];
  over: string[];
  min: number;
  needs?: string;
  orElse?: string;
  whiteVeil?: number;
}

const contract: {
  cases: { name: string; colors: BrandColors; tokens: Record<string, string>; adjustments: unknown[] }[];
  tokens: string[];
  pairs: Pair[];
} = JSON.parse(readFileSync("../ArquitecturaBaseMutitenant/docs/contracts/brand-palette.json", "utf8"));

it.each(contract.cases)("coincide con el servidor en $name", ({ colors, tokens, adjustments }) => {
  expect(derivePalette(colors)).toEqual({ tokens, adjustments });
});

it("ofrece las cinco combinaciones del editor con sus seis opciones", () => {
  expect(Object.values(examples).map(example => example.colors)).toEqual(contract.cases.slice(0, 5).map(example => example.colors));
});

it("aísla dos documentos abiertos a la vez y deja intacta la hoja de impresión", () => {
  const acme = document.implementation.createHTMLDocument();
  const beta = document.implementation.createHTMLDocument();
  const leave = applyBrand({ version: 1, ...examples.sky }, acme);
  const logout = applyBrand({ version: 2, ...examples.night }, beta);
  expect(acme.documentElement.hasAttribute("data-cabecera")).toBe(true);
  expect(beta.documentElement.hasAttribute("data-cabecera")).toBe(false);
  expect(acme.documentElement.hasAttribute("data-enlaces")).toBe(false);
  expect(beta.documentElement.hasAttribute("data-enlaces")).toBe(true);
  leave?.();
  expect(acme.head.querySelector("style")).toBeNull();
  expect(beta.head.querySelector("style")?.textContent).toContain("@media screen");
  logout?.();
  expect(beta.documentElement.hasAttribute("data-enlaces")).toBe(false);
});

it("no incorpora CSS recibido ni claves de otra versión del contrato", () => {
  const invalid = { version: 1, font: "url(otra)", colors: { primary: "#ffffff; } body { display:none", extra: "#000000" } };
  expect(applyBrand(invalid)).toBeUndefined();
  expect(document.head.querySelector("style[data-organization-brand]")).toBeNull();
});

function brightness(hex: string, veil = 0) {
  return [1, 3, 5].reduce((sum, offset, channel) => {
    const raw = parseInt(hex.slice(offset, offset + 2), 16);
    const c = Math.round(raw + (255 - raw) * veil) / 255;
    return sum + [0.2126, 0.7152, 0.0722][channel] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
}

it("cumple los 22 pares de contraste sin alterar otros tokens en 2.000 paletas reproducibles", () => {
  expect(contract.pairs).toHaveLength(22);
  let state = 293;
  const color = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state % 5 === 0 ? null : "#" + (state >>> 8).toString(16).padStart(6, "0").toUpperCase();
  };
  const allowed = new Set(contract.tokens);
  for (let i = 0; i < 2000; i++) {
    const colors = { ...emptyColors };
    for (const key of Object.keys(colors) as (keyof BrandColors)[]) colors[key] = color();
    const { tokens } = derivePalette(colors);
    for (const [key, value] of Object.entries(tokens)) {
      if (!allowed.has(key) || !/^#[0-9A-F]{6}$/.test(value)) throw new Error(key + " = " + value);
    }
    const resolve = (key: string) => tokens[key] ?? factoryTokens[key] ?? key;
    for (const pair of contract.pairs) {
      if (pair.needs && !tokens[pair.needs]) continue;
      for (const text of [pair.text].flat()) {
        const ink = brightness(resolve(pair.orElse && !tokens[text] ? pair.orElse : text));
        for (const key of pair.over) {
          const background = brightness(resolve(key), pair.whiteVeil);
          const contrast = (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
          if (!(contrast >= pair.min)) throw new Error(JSON.stringify({ colors, text, key, contrast, min: pair.min }));
        }
      }
    }
  }
});
