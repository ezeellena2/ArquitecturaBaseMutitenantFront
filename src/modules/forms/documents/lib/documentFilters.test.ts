import { describe, expect, it } from "vitest";
import { documentSearch } from "./documentFilters";

describe("Filtros privados de documentos", () => {
  it("combina varias dimensiones, conserva los tipos de remitente y envía solo form durante la convivencia", () => {
    const form = "00000000-0000-4000-8000-000000000031";
    const id = "00000000-0000-4000-8000-000000000032";
    const filters = documentSearch({
      form,
      states: ["Unclassified", "Proposed"],
      companies: ["none", id],
      senders: [{ kind: "Member", id, label: "Ana" }, { kind: "Contact", id, label: "Bea" }],
      received: "Today",
    }, "  viático ");
    expect(filters).toEqual({
      form, states: ["Proposed", "Unclassified"], companies: [id, "none"],
      senders: [{ kind: "Contact", id }, { kind: "Member", id }],
      received: { preset: "Today" }, search: "viático",
    });
    expect(filters).not.toHaveProperty("forms");
    expect(documentSearch({ states: [], companies: [], senders: [] }, "")).toEqual({});
  });
});
