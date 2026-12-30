import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.resolve(import.meta.dirname, "../..");

// formatos.md (174): el texto largo se ve entero y baja de renglón, sin «…». Cortan solo los archivos de las excepciones de
// formatos.md, cada una con el tablero que corta: la vista previa de la lista de chats (188), el título de la barra de arriba
// del teléfono (`.ap-bar h1`) y el valor elegido de un campo cerrado de un renglón (`button.in2 .val`).
const cutsText = new Set([
  "modules/whatsapp/chats/components/ConversationItem.tsx",
  "shared/ui/app/AppBar.tsx",
  // La pieza para elegir (262): el campo nunca crece, y lo elegido se corta con «y N más».
  "shared/ui/Picker.tsx",
  "shared/ui/fields/MonthField.tsx",
]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return directory === srcRoot && entry.name === "test" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function violations(relative: string, source: string): string[] {
  const normalized = relative.replaceAll("\\", "/");
  const inFormat = normalized.startsWith("shared/format/");
  const inLib = normalized.startsWith("shared/lib/");
  const inTime = normalized.startsWith("shared/time/");
  const inPhone = normalized.startsWith("shared/phone/");
  const found: string[] = [];

  if (!inFormat && !inTime && /\b(?:toLocaleString|toLocaleDateString|toFixed)\s*\(|\bIntl\.|\bnew\s+Date\s*\(/.test(source)) {
    found.push("formato manual fuera de shared/format y shared/time");
  }
  if (!inTime && /\bDate\s*\.\s*(?:now|parse)\s*\(/.test(source)) {
    found.push("reloj o parsing de fecha fuera de shared/time");
  }
  // Las fracciones son opcionales en la API. Como texto, 12:00:00.1Z queda antes de 12:00:00Z.
  if (/\b\w+Utc\s*(?:[<>]=?|\??\.\s*localeCompare\s*\()\s*(?:\w+\s*\??\.\s*)*\w+Utc\b/.test(source)) {
    found.push("orden textual de instantes UTC");
  }
  if (!inFormat && !inPhone && /(?:from\s*["']libphonenumber-js|import\s*\(["']libphonenumber-js)/.test(source)) {
    found.push("libphonenumber-js fuera de shared/format y shared/phone");
  }
  if (/\b(?:const|let|var)\s+\w*(?:currenc|countries|cultures|timeZones|taxIdTypes|monedas|paises|zonas)\w*\s*=\s*\[[\s\S]*?["'][A-Z]{2,3}(?:-[A-Z]{2,4})?["']/.test(source)
    || /\[\s*["'][A-Z]{2,3}["']\s*,\s*["'][A-Z]{2,3}["']/.test(source)) {
    found.push("lista de referencia fija");
  }
  if (/\bcase\s+["'](?:[A-Z]{2,3}|[a-z]{2}-[A-Z]{2}|[A-Za-z]+\/[A-Za-z_/]+)["']\s*:/.test(source)) {
    found.push("switch de códigos de referencia");
  }
  // formatos.md (base de la 12): una fecha va completa y un momento con su hora; nunca la fecha corta, «hace 2 horas»,
  // «hoy» ni «ayer».
  if (/\bformat(?:Relative|Calendar|ShortDate|ShortDateTime)\b|kind=\{?["'](?:relative|shortDate|shortDateTime)["']|type:\s*["']relative["']/.test(source)) {
    found.push("fecha relativa, corta o de calendario");
  }
  if (!cutsText.has(normalized) && /\b(?:truncate|text-ellipsis|line-clamp(?:-\w+)?)\b/.test(source)) {
    found.push("texto cortado con «…»");
  }
  if (!inLib && /\.normalize\s*\(\s*["'`]NFK?D["'`]\s*\)/.test(source)) {
    found.push('plegado Unicode NFD fuera de shared/lib/: usar stripDiacritics o foldText de shared/lib/text');
  }
  return found;
}

describe("uso exclusivo de formatos y catálogos", () => {
  it("rechaza ordenar instantes UTC como texto sin prohibir fechas civiles ni comparaciones numéricas", () => {
    const file = "areas/business/events.ts";
    for (const source of [
      "a.createdAtUtc < b.createdAtUtc",
      "a.startsAtUtc >= b.endsAtUtc",
      "a.atUtc.localeCompare(b.atUtc)",
      "previousUtc <= row.message.createdAtUtc",
      "a.createdAtUtc?.localeCompare(b?.createdAtUtc)",
    ]) expect(violations(file, source)).toContain("orden textual de instantes UTC");
    for (const source of [
      "a.date < b.date",
      "a.date.localeCompare(b.date)",
      "a.name.localeCompare(b.name)",
      "a.createdAtUtc === b.createdAtUtc",
      "parseUtcInstant(a.atUtc).getTime() < parseUtcInstant(b.atUtc).getTime()",
    ]) expect(violations(file, source)).toEqual([]);
  });

  it("detecta formatos, importaciones telefónicas y listas fijas de prueba", () => {
    expect(violations("areas/business/companies/columns.tsx", "Date.now(); Date.parse(value)")).not.toEqual([]);
    expect(violations("shared/format/formatters.ts", "Date.now()")).not.toEqual([]);
    expect(violations("shared/time/serverClock.ts", "Date.now(); Date.parse(value)")).toEqual([]);
    expect(violations("shared/ui/DateText.tsx", "new Date(value).toLocaleDateString() ")).not.toEqual([]);
    expect(violations("shared/ui/PhoneText.tsx", 'import { parsePhoneNumber } from "libphonenumber-js"')).not.toEqual([]);
    expect(violations("shared/ui/fields/CurrencySelect.tsx", 'const currencies = ["ARS", "USD"]')).not.toEqual([]);
    expect(violations("shared/format/formatters.ts", 'const options = ["ARS", "USD"]')).not.toEqual([]);
    expect(violations("shared/ui/fields/CountrySelect.tsx", 'switch (code) { case "AR": return "Argentina"; }')).not.toEqual([]);
    expect(violations("shared/format/formatters.ts", "new Date(value); Intl.DateTimeFormat(culture)")).toEqual([]);
    expect(violations("areas/business/home/components/HomeCards.tsx", "format.formatCalendar(last)")).not.toEqual([]);
    expect(violations("areas/platform/accounts/columns.tsx", '<DateText value={value} kind="relative" />')).not.toEqual([]);
    expect(violations("modules/whatsapp/contacts/columns.tsx", '{ id: "last", type: "relative", value }')).not.toEqual([]);
    expect(violations("shared/ui/format/DateText.tsx", '<DateText value={value} kind="shortDate" />')).not.toEqual([]);
    expect(violations("shared/format/formatters.ts", "function formatShortDateTime(value)")).not.toEqual([]);
    expect(violations("areas/business/audit/pages/AuditPage.tsx", '<button className="block w-full truncate text-left">')).not.toEqual([]);
    expect(violations("shared/ui/Page.tsx", '<p className="line-clamp-2">')).not.toEqual([]);
    expect(violations("shared/ui/DataTable.tsx", '"*:data-[slot=cell]:line-clamp-1"')).not.toEqual([]);
    expect(violations("shared/ui/Picker.tsx", '<span className="truncate">{shown.names}</span>')).toEqual([]);
    expect(violations("layouts/MorePage.tsx", '<span className="overflow-hidden text-ellipsis">')).not.toEqual([]);
    expect(violations("modules/whatsapp/chats/components/ConversationItem.tsx", '<span data-slot="chat-preview" className="truncate">')).toEqual([]);
    expect(violations("shared/phone/countries.ts", 'value.normalize("NFD").replace(/\\p{M}/gu, "")')).not.toEqual([]);
    expect(violations("shared/lib/text.ts", 'value.normalize("NFD").replace(/\\p{M}/gu, "")')).toEqual([]);
    for (const file of ["modules/forms/lib/catalogFields.ts", "modules/forms/lib/catalogImport.ts", "modules/forms/lib/catalogValues.ts"])
      expect(violations(file, 'text.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")')).not.toEqual([]);
    expect(violations("modules/forms/lib/catalogFields.ts", "name.normalize(`NFKD`)")).not.toEqual([]);
  });

  it("mantiene las reglas en el código de producción", () => {
    const problems = sourceFiles(srcRoot).flatMap((file) => {
      const relative = path.relative(srcRoot, file);
      return violations(relative, readFileSync(file, "utf8")).map((error) => `${relative}: ${error}`);
    });
    expect(problems).toEqual([]);
  });
});
