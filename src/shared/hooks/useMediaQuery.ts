import { useEffect, useState } from "react";

/// Suscribe a un media query (sección 7.2: 768px separa escritorio de móvil). El valor inicial sale de la
/// inicialización perezosa de useState; el efecto solo suscribe a cambios posteriores.
///
/// `ignorePrint` (KAN-106): mientras se imprime conserva el valor de la pantalla. Al imprimir, los media queries miden la
/// hoja (A4 o Carta vertical, unos 720 px; apaisada, unos 1000), y el marco cambiaría de rama: vuelve a montar la pantalla
/// y se pierde lo que no se guardó. Lo que sale en papel lo deciden las clases `print:` de cada rama.
export function useMediaQuery(query: string, { ignorePrint = false }: { ignorePrint?: boolean } = {}): boolean {
  const [matches, setMatches] = useState(() => globalThis.matchMedia(query).matches);

  useEffect(() => {
    const mediaQueryList = globalThis.matchMedia(query);
    if (!ignorePrint) {
      const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
      mediaQueryList.addEventListener("change", onChange);
      return () => mediaQueryList.removeEventListener("change", onChange);
    }

    // Se lee el valor de ahora y no el del aviso, y al terminar de imprimir se vuelve a leer: un aviso que llega tarde trae
    // el de la hoja, y uno que no llega (la pantalla quedó igual que la hoja) dejaría el de antes.
    const printing = globalThis.matchMedia("print");
    const sync = () => { if (!printing.matches) setMatches(mediaQueryList.matches); };
    mediaQueryList.addEventListener("change", sync);
    printing.addEventListener("change", sync);
    return () => {
      mediaQueryList.removeEventListener("change", sync);
      printing.removeEventListener("change", sync);
    };
  }, [query, ignorePrint]);

  return matches;
}
