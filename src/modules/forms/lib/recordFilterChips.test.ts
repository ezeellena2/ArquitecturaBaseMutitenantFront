import type { TFunction } from "i18next";
import { describe, expect, it, vi } from "vitest";
import { buildRecordCompanyFilter } from "./recordFilterChips";
import { knownCompanyKey } from "./recordFilters";

const t = ((key: string) => key) as unknown as TFunction;
const delta = { value: "c-delta", label: "Delta S.A.", count: 18, retired: false };
const deleted = { value: "c-borrada", label: "", count: 2, retired: false };
const none = { value: "none", label: "", count: 6, retired: false };

function viewWith(companies: readonly string[], knownItems: Readonly<Record<string, string>> = {}) {
  return { companies, knownItems, setCompanies: vi.fn() };
}

describe("buildRecordCompanyFilter (E15)", () => {
  it("empieza sin restricciones y nombra a la empresa que llega sin nombre", () => {
    const filter = buildRecordCompanyFilter({ options: [delta, deleted, none], knownOptions: [], remote: undefined, view: viewWith([]), t });
    expect(filter.options).toEqual([
      { value: "c-delta", label: "Delta S.A." },
      { value: "c-borrada", label: "forms:records.filters.unavailableCompany" },
      { value: "none", label: "forms:records.filters.noCompany" },
    ]);
    expect(filter.active).toBe(false);
  });

  it("nombra lo elegido de otra página con lo recordado o con lo que trajo una búsqueda, y lo recuerda al elegirlo", () => {
    const remembered = buildRecordCompanyFilter({
      options: [],
      knownOptions: [],
      remote: undefined,
      view: viewWith(["c-lejana"], { [knownCompanyKey("c-lejana")]: "Lejana S.R.L." }),
      t,
    });
    expect(remembered.selectedOptions).toEqual([{ value: "c-lejana", label: "Lejana S.R.L." }]);

    const view = viewWith(["c-borrada"]);
    const found = buildRecordCompanyFilter({ options: [delta], knownOptions: [deleted], remote: undefined, view, t });
    expect(found.active).toBe(true);
    expect(found.selectedOptions).toEqual([{ value: deleted.value, label: "forms:records.filters.unavailableCompany" }]);

    found.onChange([deleted.value, delta.value]);
    expect(view.setCompanies).toHaveBeenLastCalledWith([deleted.value, delta.value], {
      [knownCompanyKey(delta.value)]: delta.label, [knownCompanyKey(deleted.value)]: "forms:records.filters.unavailableCompany",
    });
    found.onChange([]);
    expect(view.setCompanies).toHaveBeenLastCalledWith([], {});
  });
});
