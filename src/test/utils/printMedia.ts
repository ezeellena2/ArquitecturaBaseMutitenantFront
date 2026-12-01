import { act } from "@testing-library/react";
import { vi } from "vitest";

type Listener = (event: MediaQueryListEvent) => void;

/// El navegador de la prueba: una pantalla de un ancho que puede pasar a imprimir. Al imprimir, el ancho de los media
/// queries es el de la hoja (A4 o Carta vertical: unos 720 px; apaisada: unos 1000), y cada lista avisa si cambió.
export function emulatedScreen(width: number) {
  const media = { width, print: false };
  const lists = new Map<string, { last: boolean; listeners: Set<Listener> }>();
  const evaluate = (query: string) => {
    if (query === "print") return media.print;
    const maxWidth = /^\(max-width: (\d+)px\)$/.exec(query);
    if (maxWidth) return media.width <= Number(maxWidth[1]);
    const minWidth = /^\(min-width: (\d+)px\)$/.exec(query);
    if (minWidth) return media.width >= Number(minWidth[1]);
    // Lo demás (movimiento reducido, puntero, esquema de color) no depende del ancho ni de la hoja.
    return false;
  };
  const entry = (query: string) => {
    const found = lists.get(query) ?? { last: evaluate(query), listeners: new Set<Listener>() };
    lists.set(query, found);
    return found;
  };
  vi.stubGlobal("matchMedia", (query: string) => {
    entry(query);
    return {
      get matches() { return evaluate(query); }, media: query, onchange: null,
      addEventListener: (_type: string, listener: Listener) => entry(query).listeners.add(listener),
      removeEventListener: (_type: string, listener: Listener) => entry(query).listeners.delete(listener),
      addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    };
  });
  const update = (next: Partial<typeof media>) => act(() => {
    Object.assign(media, next);
    for (const [query, list] of lists) {
      const matches = evaluate(query);
      if (matches === list.last) continue;
      list.last = matches;
      for (const listener of list.listeners) listener({ matches, media: query } as MediaQueryListEvent);
    }
  });
  return {
    print: (pageWidth: number) => update({ print: true, width: pageWidth }),
    endPrint: () => update({ print: false, width }),
    resize: (next: number) => { width = next; return update({ width: next }); },
  };
}
