import type { CatalogItemsQuery } from "../api/catalogs";
import type { FormCatalogItemRow, PagedResultOfFormCatalogItemRow } from "../api/types";
import { catalogItemIdsBatchSize, chunkIds } from "./catalogItemBatches";

/** A lo sumo tantos pedidos a la vez: la cuota de la persona (120 por minuto) se comparte con el resto de la pantalla. */
const parallel = 4;

/**
 * Las opciones guardadas que toca una propuesta, pedidas por su id (`GET .../items?ids=…&status=All`) en lotes de a 100
 * (`catalogItemIdsBatchSize`): entre uno y cinco pedidos para el tope de 500 de una propuesta, sin buscar por texto ni recorrer
 * el catálogo entero (KAN-149).
 */
export async function findProposalTargets(targets: readonly { readonly itemId: string }[],
  fetchPage: (query: CatalogItemsQuery) => Promise<PagedResultOfFormCatalogItemRow>): Promise<FormCatalogItemRow[]> {
  const batches = chunkIds(targets.map((target) => target.itemId));
  if (batches.length === 0) return [];
  const wanted = new Set(batches.flat());
  const found = new Map<string, FormCatalogItemRow>();
  for (let start = 0; start < batches.length; start += parallel) {
    const results = await Promise.all(batches.slice(start, start + parallel).map((ids) =>
      fetchPage({ page: 1, pageSize: catalogItemIdsBatchSize, status: "All", ids })));
    for (const row of results.flatMap((result) => result.items)) if (wanted.has(row.id)) found.set(row.id, row);
  }
  return [...found.values()];
}
