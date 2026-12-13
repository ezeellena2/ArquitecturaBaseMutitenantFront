import { describe, expect, it } from "vitest";
import { catalogImportAt, catalogImportLocation, withoutCatalogImportReference } from "./catalogImportLocation";

const catalogId = "00000000-0000-4000-8000-000000000041";
const turnId = "00000000-0000-4000-8000-000000000042";
const proposalId = "00000000-0000-4000-8000-000000000043";
const reference = { turnId, proposalId };
const search = `?tenant=${catalogId}&importTurn=${turnId}&importProposal=${proposalId}`;

describe("reviewed catalog import links", () => {
  it("opens the same review flow with the sealed source in a shared URL", () => {
    expect(catalogImportAt(null, catalogId, search)).toEqual(reference);
    expect(catalogImportAt(catalogImportLocation(catalogId, reference), catalogId)).toEqual(reference);
  });

  it("requires exactly one valid identifier of each kind", () => {
    expect(catalogImportAt(null, catalogId, `?importTurn=${turnId}`)).toBeUndefined();
    expect(catalogImportAt(null, catalogId, `${search}&importTurn=${turnId}`)).toBeUndefined();
    expect(catalogImportAt(null, catalogId, `?importTurn=x&importProposal=${proposalId}`)).toBeUndefined();
  });

  it("preserves the organization when the review dialog closes", () => {
    expect(withoutCatalogImportReference(`${search}&tab=options`)).toBe(`?tenant=${catalogId}&tab=options`);
    expect(withoutCatalogImportReference(`?importTurn=${turnId}&importProposal=${proposalId}`)).toBe("");
  });
});
