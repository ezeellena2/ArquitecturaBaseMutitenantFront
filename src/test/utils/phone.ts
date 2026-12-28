import { vi } from "vitest";

/// Simula una ventana de ese ancho: coincide con toda media query `(max-width: Npx)` con `N` igual o mayor. Devuelve cómo deshacerlo.
export function atWidth(width: number): () => void {
  vi.stubGlobal("matchMedia", (query: string) => {
    const max = /^\(max-width:\s*(\d+)px\)$/.exec(query.trim());
    return {
      matches: max !== null && Number(max[1]) >= width, media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    };
  });
  return () => vi.unstubAllGlobals();
}

/// Simula un teléfono (390 px).
export const asPhone = (): (() => void) => atWidth(390);

/// Los datos de una tarjeta o ficha (`DetailGrid`, 263 y 291): cada nombre con su valor, en el orden en que se ven.
export function cardData(card: HTMLElement): [string, string][] {
  const terms = [...card.querySelectorAll("dl > dt")];
  if (terms.length > 0) {
    const values = [...card.querySelectorAll("dl > dd")];
    return terms.map((term, index) => [term.textContent ?? "", values[index]?.textContent ?? ""]);
  }
  return [...card.querySelectorAll("dl > div")].map((item) => [item.querySelector("dt")?.textContent ?? "", item.querySelector("dd")?.textContent ?? ""]);
}
