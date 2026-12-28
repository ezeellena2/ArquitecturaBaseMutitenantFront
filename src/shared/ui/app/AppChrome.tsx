import { createContext, useContext, type ReactNode } from "react";

/// Lo que el marco le cuenta a la pantalla en el teléfono: si es un teléfono, a dónde vuelve ‹ cuando la pantalla
/// no es una ficha (Usuarios vuelve a «Más») y qué dice debajo del título («Administración», «Grupo Delta»). La
/// pantalla con una acción fija abajo esconde la barra de abajo (tablero «Criterio · Marco»).
export interface AppChrome {
  phone: boolean;
  /** D41 reutiliza Más en el teléfono y Administración en la compu, si el menú tiene destinos habilitados. */
  homeMenu?: { to: string } | { open: (trigger: HTMLButtonElement) => void };
  parent: { to: string; label: string } | null;
  subtitle: string | null;
  /** El nombre de la pantalla de la ruta actual («Auditoría», «Roles y permisos», «Inicio»): lo usa el aviso sin permiso (Error-Org y M-Error-Org). */
  title?: string | null;
  /** Si la ruta es hija de una opción del menú (`/org/roles/nuevo` de «Roles y permisos»), adónde vuelve «‹». */
  childBack?: { to: string; label: string } | null;
  /** En el teléfono, la cabecera de billetera del Inicio de la organización (M-Error-Org, «Sin permiso en Inicio»). */
  phoneHomeSheet?: (content: ReactNode, fallbackOrganizationName?: string) => ReactNode;
  hideBottomNav: (hidden: boolean) => void;
  /** Una pantalla que no es de ninguna sección (el 403 o el 404, M-Error-Org) apaga la marca de la barra de abajo. */
  hideActiveSection?: (hidden: boolean) => void;
  /** El Inicio del acceso: una pantalla cuyo ‹ vuelve a él es del Inicio. */
  homePath?: string | null;
  /** Una pantalla del Inicio (la ficha de la empresa de quien la administra sola, M-Empresa) marca Inicio en la barra de
   *  abajo, aunque no sea el Inicio mismo. */
  markHome?: (marked: boolean) => void;
  /** El panel de un módulo (el Asistente) está encima de la pantalla, no al lado: lo que ella abre al costado queda atrás y le
   *  deja el Esc. */
  coveredByModulePanel?: boolean;
  /** Abre el panel del módulo sin alternarlo, solo cuando su ruta y el acceso actual lo admiten. */
  openModuleSidePanel?: () => void;
}

const AppChromeContext = createContext<AppChrome>({ phone: false, parent: null, subtitle: null, hideBottomNav: () => {} });

export const AppChromeProvider = AppChromeContext.Provider;

export function useAppChrome(): AppChrome {
  return useContext(AppChromeContext);
}
