import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

export type CatalogTab = "summary" | "fields" | "options" | "recipient" | "usedBy" | "whatsapp";

/** El enlace de antes a «Lo usan», que quedó guardado o compartido. */
const usedByHash = "#lo-usan";

/** Un guardado que no salió: `round` sube con cada uno, y `tab` dice dónde está lo que hay que corregir. */
export interface CatalogRejection {
  readonly round: number;
  readonly tab: CatalogTab | null;
  /** `false` si el error abre su propio diálogo, que se queda con el foco. */
  readonly focus: boolean;
}

/**
 * La pestaña abierta del catálogo, en `?tab=`. Un valor que no existe o que esta persona no puede ver cae en Resumen; sin
 * valor, `preferOptions` abre en Opciones (lo que propone el asistente está ahí). Un guardado rechazado lleva a la pestaña de
 * su error y pone el foco en lo que hay que corregir.
 */
export function useCatalogTabs({ visible, preferOptions, rejection }: {
  visible: readonly CatalogTab[]; preferOptions: boolean; rejection: CatalogRejection;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  // Queda fijo: al guardar o descartar la propuesta, su parámetro se va y la pestaña no tiene que saltar.
  const [startOnOptions, setStartOnOptions] = useState(preferOptions);
  if (preferOptions && !startOnOptions) setStartOnOptions(true);

  const written = new URLSearchParams(location.search).get("tab");
  const wanted = written ?? (location.hash === usedByHash ? "usedBy" : startOnOptions ? "options" : null);
  const tab = visible.find((item) => item === wanted) ?? "summary";

  const open = (next: CatalogTab) => {
    const params = new URLSearchParams(location.search);
    params.set("tab", next);
    void navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { replace: true, state: location.state });
  };

  const panels = useRef<Partial<Record<CatalogTab, HTMLDivElement | null>>>({});
  const handledRound = useRef(rejection.round);
  const pendingFocus = useRef<CatalogTab | null>(null);
  useEffect(() => {
    if (rejection.round !== handledRound.current) {
      handledRound.current = rejection.round;
      const target = rejection.tab && visible.includes(rejection.tab) ? rejection.tab : null;
      pendingFocus.current = rejection.focus ? target : null;
      // El foco espera a que la pestaña se vea: escondida, no lo toma.
      if (target && target !== tab) { open(target); return; }
    }
    if (pendingFocus.current !== tab) return;
    pendingFocus.current = null;
    const panel = panels.current[tab];
    const invalid = panel?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)') ?? panel?.querySelector<HTMLElement>('[role="alert"] button');
    (invalid ?? panel)?.focus();
  });

  return {
    tab,
    open,
    /** El contenedor de cada pestaña, para encontrar en él lo que hay que corregir. */
    panelRef: (key: CatalogTab) => (element: HTMLDivElement | null) => { panels.current[key] = element; },
  };
}
