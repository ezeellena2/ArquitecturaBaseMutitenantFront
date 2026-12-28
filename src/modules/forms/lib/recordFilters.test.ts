import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { FormRecordColumnResponse } from "../api/types";
import {
  approvalFullHref,
  approvalReturnHref,
  buildFormRecordFilters,
  compareCanonicalDecimals,
  defaultRecordSort,
  filterableQuestionColumns,
  toApiRecordSort,
} from "./recordFilters";

const fieldChoice = "00000000-0000-4000-8000-000000000101";
const fieldMulti = "00000000-0000-4000-8000-000000000102";
const catFieldId = "00000000-0000-4000-8000-000000000201";

const columns: readonly FormRecordColumnResponse[] = [
  { key: `field:${fieldChoice}`, fieldId: fieldChoice, label: "Proveedor", type: "Choice", retired: false, sortable: true, decimals: null, catalogField: null },
  { key: `field:${fieldChoice}:cuit`, fieldId: fieldChoice, label: "Proveedor · CUIT", type: "Choice", retired: true, sortable: true, decimals: null, catalogField: { id: catFieldId, key: "cuit", name: "CUIT" } },
  { key: `field:${fieldMulti}`, fieldId: fieldMulti, label: "Fallas", type: "MultiChoice", retired: false, sortable: false, decimals: null, catalogField: null },
];

describe("recordFilters (E15 · F3)", () => {
  it("incluye los cálculos y las preguntas del bloque, que no se ordenan como columnas propias", () => {
    const amount: FormRecordColumnResponse = {
      key: "field:total", fieldId: "total", label: "Total", type: "Calculation", retired: false, sortable: true,
    };
    const block: FormRecordColumnResponse = {
      key: "field:items", fieldId: "items", label: "Productos", type: "Rows", retired: false, sortable: true,
      questions: columns.slice(0, 2),
    };
    expect(filterableQuestionColumns([block, amount]).map((column) => column.label)).toEqual(["Proveedor", "Total"]);
    expect(toApiRecordSort(block.key, [block, amount])).toEqual({ sort: defaultRecordSort });
    expect(toApiRecordSort(`-${amount.key}`, [block, amount])).toEqual({ sort: "-field", sortFieldId: "total" });
    expect(toApiRecordSort(columns[0]!.key, [block, amount])).toEqual({ sort: defaultRecordSort });
  });

  it("conserva los operadores de presencia sin valores y descarta comparaciones incompletas", () => {
    const filters = buildFormRecordFilters({
      debouncedSearch: "", companies: [], respondents: [], versions: [], received: null,
      conditions: [
        { fieldId: "a", operator: "answered" },
        { fieldId: "b", operator: "unanswered", values: [] },
        { fieldId: "c", operator: "notAsked", values: null },
        { fieldId: "d", operator: "notShown", values: [] },
        { fieldId: "e", operator: "gte", values: [] },
      ],
    });
    expect(filters?.conditions).toEqual([
      { fieldId: "a", operator: "answered", values: [] },
      { fieldId: "b", operator: "unanswered", values: [] },
      { fieldId: "c", operator: "notAsked", values: [] },
      { fieldId: "d", operator: "notShown", values: [] },
    ]);
  });

  it("traduce el orden de la UI al contrato del back y vuelve a -submittedAtUtc si la columna no existe o no ordena", () => {
    expect(defaultRecordSort).toBe("-submittedAtUtc");
    expect(toApiRecordSort(undefined, columns)).toEqual({ sort: "-submittedAtUtc" });
    expect(toApiRecordSort("-number", columns)).toEqual({ sort: "-number" });
    expect(toApiRecordSort("-respondentKind", columns)).toEqual({ sort: "-respondentKind" });
    expect(toApiRecordSort("channel", columns)).toEqual({ sort: "channel" });
    expect(toApiRecordSort(`field:${fieldChoice}`, columns)).toEqual({
      sort: "field",
      sortFieldId: fieldChoice,
    });
    expect(toApiRecordSort(`-field:${fieldChoice}:cuit`, columns)).toEqual({
      sort: "-catalogField",
      sortFieldId: fieldChoice,
      sortCatalogFieldId: catFieldId,
    });
    // «Fallas» es MultiChoice (sortable: false): pedirlo por URL cae al defecto sin mandar un 400 al servidor.
    expect(toApiRecordSort(`field:${fieldMulti}`, columns)).toEqual({ sort: "-submittedAtUtc" });
    expect(toApiRecordSort("campoInventado", columns)).toEqual({ sort: "-submittedAtUtc" });
  });

  it("compara decimales de hasta 18 dígitos sin pérdida de precisión y excluye subcolumnas selladas de los filtros", () => {
    expect(compareCanonicalDecimals("900000", "100000")).toBe(1);
    expect(compareCanonicalDecimals("-12.5", "-3.25")).toBe(-1);
    expect(compareCanonicalDecimals("1234567890123456.78", "1234567890123456.79")).toBe(-1);
    expect(compareCanonicalDecimals("42.50", "42.5")).toBe(0);

    const filterable = filterableQuestionColumns(columns);
    expect(filterable.map((col) => col.label)).toEqual(["Proveedor", "Fallas"]);
  });

  // estructura-y-features: `lib/` es lógica pura. El estado en memoria y el hook de la planilla van en `hooks/`, y las
  // opciones de una faceta del servidor, en `api/`.
  it("es lógica pura: sin hooks, sin estado del módulo y sin pedidos", () => {
    for (const file of ["recordFilters.ts", "recordFilterChips.ts"]) {
      const source = readFileSync(path.join(import.meta.dirname, file), "utf8");
      const valueImports = [...source.matchAll(/^import (?!type )[^;]*? from "([^"]+)";/gms)].map((match) => match[1]);
      expect(valueImports.filter((from) => /^(react|react-router|@tanstack\/|@\/shared\/hooks\/|\.\.\/api\/(?!types$))/.test(from ?? "")))
        .toEqual([]);
      expect(source).not.toMatch(/^export function use[A-Z]/m);
      expect(source).not.toMatch(/^(let |const \w+ = new Map\b)/m);
    }
  });
});

it("lleva el canal App al filtro de las respuestas como web", () => {
  expect(buildFormRecordFilters({
    debouncedSearch: "", companies: [], respondents: [], channels: ["web"], versions: [], received: null, conditions: [],
  })).toEqual({ channel: ["web"] });
});

it("solo conserva la página y el tamaño de Por aprobar al abrir, avanzar y volver", () => {
  const paging = "&aprobaciones-page=3&aprobaciones-pageSize=20";
  const first = approvalFullHref("f", "r", "t", "?privado=x&abrir=primera" + paging);
  const second = approvalFullHref("f", "s", "u", new URL(first, "https://example.test").search);
  expect(second).toBe("/org/formularios/f/respuestas/s/completa?vista=por-aprobar&respuesta=u" + paging);
  expect(approvalReturnHref("f", new URL(second, "https://example.test").search))
    .toBe("/org/formularios/f/respuestas?vista=por-aprobar" + paging);
});
