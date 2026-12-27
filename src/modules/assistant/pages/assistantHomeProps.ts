import type { ReactNode } from "react";
import type { AssistantMessageContextInput, AssistantRouteKey } from "../api/types";
import type { AssistantScope } from "../api/assistant";

export interface AssistantHomeProps {
  scope: AssistantScope;
  enabled: boolean;
  /** Contexto de pantalla vigente al enviar una pregunta desde el panel contextual; ausente en Inicio. */
  getContext?: () => AssistantMessageContextInput | undefined;
  /** Es el panel al costado de una pantalla, y no la pantalla: al volver a abrirlo sigue donde quedó (`lib/panelMemory.ts`) y,
   *  si se queda sin permiso, se cierra solo él. */
  aside?: boolean;
  /** El núcleo compone bienvenida, indicadores y Para resolver. */
  welcome?: ReactNode;
  /** Avisos del núcleo que siguen visibles con una conversación abierta. */
  banner?: ReactNode;
  children?: ReactNode;
  hasPermission: (permission: string) => boolean;
  canOpenLink?: (routeKey: AssistantRouteKey) => boolean;
  onConfigure?: () => void;
  onUsage?: () => void;
  onPrivacy: () => void;
  onUnavailable?: () => void;
  organizationName?: string;
  organizationIds?: readonly string[];
  organizationNames?: Readonly<Record<string, string>>;
  onOpenOrganization?: (id: string) => void;
}

