export const defaultBrand = "generico";
export const brands = [defaultBrand, "nexobyte", "tower-travel", "del-sud"] as const;
export type Brand = typeof brands[number];

export function asBrand(value: string | null): Brand | null {
  return brands.find((item) => item === value) ?? null;
}

// Se guarda solo el identificador visual. Dos pestañas pueden comparar marcas con la misma sesión.
const key = "arquitecturabasemt.brand";
export function tabBrand(): Brand | null {
  try { return asBrand(globalThis.sessionStorage.getItem(key)); }
  catch { return null; }
}

export function rememberBrand(brand: Brand) {
  try { globalThis.sessionStorage.setItem(key, brand); }
  catch { /* Con almacenamiento bloqueado la elección sigue en memoria. */ }
}
