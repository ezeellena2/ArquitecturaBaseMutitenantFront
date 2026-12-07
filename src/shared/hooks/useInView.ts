import { useCallback, useEffect, useState } from "react";

/**
 * Si el elemento ya se vio en la pantalla: pasa a `true` la primera vez que entra (o queda a `rootMargin` de entrar, un cuarto de la pantalla) y ya
 * no vuelve, aunque el elemento se vaya. Sirve para no pedir lo que nadie mira, como las tarjetas de una conversación
 * larga. Sin `IntersectionObserver` (un navegador viejo) cuenta como visto.
 */
export function useInView<TElement extends Element>(rootMargin = "25%"): [(element: TElement | null) => void, boolean] {
  const [element, setElement] = useState<TElement | null>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (seen || !element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    }, { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, rootMargin, seen]);

  return [useCallback((next: TElement | null) => setElement(next), []), seen];
}
