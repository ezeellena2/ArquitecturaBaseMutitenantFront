import { moduleComposition } from "@/app/moduleComposition";
import { placeholders } from "../../scripts/reglas/criterios.mjs";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const resources = import.meta.glob<Record<string, unknown>>("./*/*.json", { eager: true, import: "default" });
// Los de los módulos se cargan al pedirlos (KAN-91): el test los pide todos antes de comparar.
for (const module of moduleComposition) for (const [language, namespaces] of Object.entries(module.resources ?? {})) {
  for (const [namespace, load] of Object.entries(namespaces)) {
    const file = './' + language + '/' + namespace + '.json';
    resources[file] = { ...resources[file], ...await load() };
  }
}
const cultureSource = path.resolve(import.meta.dirname,
  "../../../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.Infrastructure/Persistence/Seed/ReferenceData/cultures.json");
const hasCultureSource = existsSync(cultureSource);

if (!hasCultureSource && !process.env.CI) {
  throw new Error("El repo hermano ArquitecturaBaseMutitenant es obligatorio para comprobar culturas habilitadas.");
}
if (!hasCultureSource) {
  console.warn("Se omite la paridad cruzada de culturas en CI: falta el repo hermano ArquitecturaBaseMutitenant.");
}

function languages(): string[] {
  return [...new Set(Object.keys(resources).map((path) => path.split("/")[1]))].sort();
}

function namespaces(language: string): string[] {
  return Object.keys(resources)
    .filter((path) => path.startsWith(`./${language}/`))
    .map((path) => path.slice(`./${language}/`.length).replace(/\.json$/, ""))
    .sort();
}

function flatten(value: unknown, prefix = ""): Map<string, string> {
  if (typeof value === "string") return new Map([[prefix, value]]);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`La traducción ${prefix} debe ser texto`);
  }
  return new Map(
    Object.entries(value).flatMap(([key, child]) => [
      ...flatten(child, prefix === "" ? key : `${prefix}.${key}`),
    ]),
  );
}


describe("paridad de traducciones", () => {
  it.skipIf(!hasCultureSource)("incluye textos para cada idioma habilitado por Cultures", () => {
    const source = JSON.parse(readFileSync(cultureSource, "utf8")) as {
      Cultures: Array<{ Code: string; LanguageCode: string; IsEnabled: boolean }>;
    };
    const required = [...new Set(source.Cultures.filter((row) => row.IsEnabled).map((row) => row.LanguageCode))].sort();
    expect(required.length).toBeGreaterThan(0);
    expect(languages()).toEqual(expect.arrayContaining(required));
    for (const language of required) {
      expect(namespaces(language), language).toEqual(expect.arrayContaining(["common", "errors", "enums"]));
    }
  });

  it("incluye common, errors y enums para cada idioma disponible", () => {
    expect(languages().length).toBeGreaterThan(0);
    for (const language of languages()) {
      expect(namespaces(language)).toEqual(expect.arrayContaining(["common", "errors", "enums"]));
    }
  });

  it("mantiene los mismos namespaces, claves y placeholders", () => {
    const [reference, ...others] = languages();
    const referenceNamespaces = namespaces(reference);

    for (const language of others) {
      expect(namespaces(language), language).toEqual(referenceNamespaces);
      for (const namespace of referenceNamespaces) {
        const source = flatten(resources[`./${reference}/${namespace}.json`]);
        const target = flatten(resources[`./${language}/${namespace}.json`]);
        expect([...target.keys()].sort(), `${language}/${namespace}`).toEqual([...source.keys()].sort());
        for (const [key, text] of source) {
          expect(placeholders(target.get(key) ?? ""), `${language}/${namespace}:${key}`).toEqual(placeholders(text));
        }
      }
    }
  });
});

// El reporte «organizations» nombra el estado y el origen igual en la tarjeta, en la pantalla de Organizaciones y en lo que exporta el back.
const reportTexts = (language: string) => path.resolve(import.meta.dirname, "../../../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.Application/Resources",
  language === "es" ? "Reports.resx" : `Reports.${language}.resx`);
describe("el reporte de organizaciones", () => {
  it.each(languages())("usa los mismos nombres que la pantalla y el back (%s)", (language) => {
    type Labels = Record<string, string>;
    const card = (resources[`./${language}/assistant.json`] as { reportCard: { values: { organizations: { status: Labels; source: Labels } } } }).reportCard.values.organizations;
    const { statuses, sources } = (resources[`./${language}/platformTenants.json`] as { filters: { statuses: Labels; sources: Labels } }).filters;
    expect({ all: statuses.all, ...card.status }).toEqual(statuses);
    expect({ all: sources.all, ...card.source }).toEqual(sources);
    if (!hasCultureSource) return;
    const xml = readFileSync(reportTexts(language), "utf8");
    for (const [column, labels] of Object.entries(card)) for (const [value, label] of Object.entries(labels)) {
      expect(new RegExp(`name="Report\\.organizations@1\\.Value\\.${column}\\.${value}"[^>]*>\\s*<value>([^<]*)`).exec(xml)?.[1]).toBe(label);
    }
  });
});
