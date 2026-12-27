import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { keepToastsAbove } from "@/shared/lib/toastClearance";
import { useAppChrome } from "./app/AppChrome";
import { CloseIcon } from "./icons";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

export interface SidePanelTab {
  readonly value: string;
  readonly label: string;
  readonly content: ReactNode;
}

export interface SidePanelProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** El nombre del panel para el lector («Respuesta VIS-000126»). */
  readonly label: string;
  /** El título de la banda («VIS-000126» y «Versión 4»). */
  readonly title?: ReactNode;
  /** Las acciones de la banda, como íconos con su tooltip, antes de la ✕. */
  readonly headerActions?: ReactNode;
  /** El tooltip de la ✕ («Cerrar (Esc)»); su nombre es siempre «Cerrar». */
  readonly closeTooltip?: string;
  readonly showCloseButton?: boolean;
  /** La línea gris debajo de la banda («La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30»). */
  readonly subheader?: ReactNode;
  /** Las pestañas de lo que se lee («Respuesta» y «Actividad»); sin pestañas, el contenido va en `children`. */
  readonly tabs?: {
    readonly label: string;
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    readonly items: readonly SidePanelTab[];
  };
  /** El pie («2 de 4»). */
  readonly footer?: ReactNode;
  /** A qué devolverle el foco al cerrar, si no es a lo que lo tenía al abrir (la fila que se estaba leyendo). */
  readonly returnFocusTo?: () => HTMLElement | null;
  readonly children?: ReactNode;
}

/**
 * El panel al costado (tablero FRM-Respuesta, .d2): se apoya en el borde derecho, debajo de la barra de arriba, y deja a
 * la vista y en uso lo de la izquierda, así que no es modal: no atrapa el foco ni lleva `aria-modal`. Al abrirse toma el
 * foco (el lector dice su nombre); se cierra con la ✕ o Esc y le devuelve el foco a la fila que se leía o a lo que lo
 * tenía. Arriba, la banda arena con el título y las acciones; debajo, la línea gris, las pestañas y el pie. Solo en la
 * compu: en el teléfono lo que se lee va en su pantalla. Con el Asistente abierto al costado se corre su ancho, que publica
 * el marco (`--ancho-panel-modulo`), y se ven los dos; donde el Asistente va encima, espera su turno para cerrarse con Esc.
 */
export function SidePanel({ open, onClose, label, title, headerActions, closeTooltip, showCloseButton = true, subheader, tabs, footer, returnFocusTo, children }: SidePanelProps) {
  const { t } = useTranslation();
  const { coveredByModulePanel = false } = useAppChrome();
  const panelRef = useRef<HTMLDivElement>(null);
  // La fila que se lee cambia con ↑ ↓ mientras el panel sigue abierto: al cerrar vale la última.
  const resolveReturnFocus = useEffectEvent(() => returnFocusTo?.() ?? null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    return () => {
      // Al cerrarse: si el foco quedó adentro o se perdió, vuelve a la fila que se leía o a lo que lo tenía al abrir.
      const active = document.activeElement;
      if (active !== null && active !== document.body && !panel?.contains(active)) return;
      const target = [resolveReturnFocus(), opener].find((element) => element?.isConnected);
      target?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || coveredByModulePanel) return;
    const close = (event: KeyboardEvent) => {
      // Lo que ya usó el Esc (un menú, un desplegable, un tooltip) lo cierra primero.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open, coveredByModulePanel, onClose]);

  if (!open) return null;

  const closeLabel = t("actions.close");
  const body = "min-h-0 flex-1 overflow-y-auto px-5 pt-3.5 pb-5";

  return (
    // Un `div` y no un `aside`: axe no admite `role="dialog"` en un `aside`.
    <div ref={panelRef} role="dialog" aria-label={label} tabIndex={-1}
      className="fixed top-[var(--alto-barra,3.25rem)] right-[var(--ancho-panel-modulo,0px)] bottom-0 z-30 flex w-140 max-w-full flex-col border-l border-[var(--borde)] bg-[var(--superficie)] text-[0.8125rem] text-[var(--t1)] outline-none">
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--borde-cab)] bg-[var(--cab)] pr-3 pl-5">
        <div className="min-w-0 flex-1 py-2 wrap-break-word">{title}</div>
        {headerActions}
        {showCloseButton ? <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label={closeLabel} onClick={onClose}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] text-[var(--t1)] hover:bg-[var(--s3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]">
                <CloseIcon strokeWidth={2} className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{closeTooltip ?? closeLabel}</TooltipContent>
          </Tooltip>
        </TooltipProvider> : null}
      </header>
      {subheader ? <div className="shrink-0 px-5 pt-3 text-[0.84375rem] leading-[1.4] text-[var(--t2)] wrap-break-word">{subheader}</div> : null}
      {tabs ? (
        <Tabs value={tabs.value} onValueChange={tabs.onValueChange} className="min-h-0 flex-1 gap-0">
          {/* Las pestañas del panel (.o-tabs): más chicas que las de una ficha, con la línea de abajo entre los márgenes. */}
          <TabsList aria-label={tabs.label} className="mx-5 mt-3 h-auto w-auto shrink-0 gap-1 border-b border-[var(--borde)]">
            {tabs.items.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className="-mb-px h-10 px-3.5 text-[0.84375rem] font-semibold">{item.label}</TabsTrigger>
            ))}
          </TabsList>
          {tabs.items.map((item) => <TabsContent key={item.value} value={item.value} className={body}>{item.content}</TabsContent>)}
        </Tabs>
      ) : <div className={body}>{children}</div>}
      {footer != null ? (
        <footer ref={keepToastsAbove} className="shrink-0 border-t border-[var(--borde)] px-5 py-2.5 text-[0.8125rem] text-[var(--t3)] tabular-nums">{footer}</footer>
      ) : null}
    </div>
  );
}
