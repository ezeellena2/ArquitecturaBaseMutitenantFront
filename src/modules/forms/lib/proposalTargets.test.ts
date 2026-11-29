import { describe, expect, it, vi } from "vitest";
import type { CatalogItemsQuery } from "../api/catalogs";
import type { FormCatalogItemRow } from "../api/types";
import { catalogItemIdsBatchSize, chunkIds } from "./catalogItemBatches";
import { findProposalTargets } from "./proposalTargets";

const row = (n: number): FormCatalogItemRow =>
  ({ id: `i-${n}`, position: n, text: `Opción ${n}`, code: `O${n}`, detail: null, value: null, isActive: true, textRepeated: false, fields: {} });
const catalog = (total: number) => Array.from({ length: total }, (_, index) => row(index + 1));

/** El servidor de mentira: filtra por `ids` (hasta 100 por pedido), como `GET .../items?ids=…&status=All`. */
function server(rows: FormCatalogItemRow[]) {
  const byId = new Map(rows.map((item) => [item.id, item]));
  return vi.fn(async ({ page = 1, pageSize = 10, ids }: CatalogItemsQuery) => {
    const items = ids ? ids.flatMap((id) => { const found = byId.get(id); return found ? [found] : []; }) : rows.slice((page - 1) * pageSize, page * pageSize);
    return { items, page, pageSize, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false };
  });
}

describe("las opciones que toca una propuesta (KAN-149)", () => {
  it("sin opciones guardadas que cambiar o quitar no hace ningún pedido", async () => {
    const fetchPage = server(catalog(10));
    expect(await findProposalTargets([], fetchPage)).toEqual([]);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("con 150 opciones de un catálogo de 10.000, hace dos pedidos por ids sin buscar por texto", async () => {
    const rows = catalog(10_000);
    const fetchPage = server(rows);
    // Incluye ids repetidos y textos repetidos: se deduplican y se piden por id.
    const picked = Array.from({ length: 150 }, (_, index) => rows[(index + 1) * 60]);
    const targets = [...picked, picked[0], picked[1]].map((item) => ({ itemId: item.id, label: "Tornillo" }));
    const found = await findProposalTargets(targets, fetchPage);
    expect(found).toHaveLength(150);
    expect(new Set(found.map((item) => item.id))).toEqual(new Set(picked.map((item) => item.id)));
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage.mock.calls.every(([query]) =>
      query.page === 1 && query.pageSize === catalogItemIdsBatchSize && query.status === "All" && query.search === undefined && (query.ids?.length ?? 0) <= catalogItemIdsBatchSize)).toBe(true);
    expect(fetchPage.mock.calls.map(([query]) => query.ids?.length)).toEqual([100, 50]);
  });

  it("con 500 opciones, pide en 5 lotes y nunca más de cuatro a la vez", async () => {
    const rows = catalog(1000);
    let open = 0, most = 0;
    const fetchPage = vi.fn(async (query: CatalogItemsQuery) => {
      open += 1; most = Math.max(most, open);
      // Sin tiempo real (tests): una vuelta de promesas deja que los demás pedidos arranquen antes de que este termine.
      await Promise.resolve();
      open -= 1;
      return server(rows)(query);
    });
    const targets = rows.slice(0, 500).map((item) => ({ itemId: item.id }));
    const found = await findProposalTargets(targets, fetchPage);
    expect(found).toHaveLength(500);
    expect(fetchPage).toHaveBeenCalledTimes(5);
    expect(most).toBeLessThanOrEqual(4);
  });

  it("chunkIds deduplica, ignora vacíos y respeta el tamaño de lote", () => {
    expect(chunkIds(["a", "", "b", "a", "c"], 2)).toEqual([["a", "b"], ["c"]]);
  });
});
