/** Las opciones que admite el filtro `ids` de `GET .../items` de una vez (`FormCatalogLimits.MaxItemIds`, E13). */
export const catalogItemIdsBatchSize = 100;

/** Parte una lista de identidades (sin vacíos ni repetidos) en lotes del tamaño que admite el servidor. */
export function chunkIds(ids: Iterable<string>, size = catalogItemIdsBatchSize): string[][] {
  const unique = [...new Set(ids)].filter(Boolean);
  return Array.from({ length: Math.ceil(unique.length / size) }, (_, index) => unique.slice(index * size, (index + 1) * size));
}
