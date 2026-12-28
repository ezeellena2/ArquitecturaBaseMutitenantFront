import { useTranslation } from "react-i18next";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { ErrorPageFrame } from "./ErrorPageFrame";
import { ErrorIcon } from "./icons";

/// La «Pantalla de error» de «Criterio · Avisos» (M-Error-Org, «No se pudo abrir»): cuando no se puede mostrar nada de
/// la pantalla porque no cargó lo que la arma (la ficha, la configuración, /api/me). Al centro, el ícono de alerta en
/// su círculo, «No pudimos abrir esta pantalla» y «Reintentar», que lo vuelve a pedir. Sin el texto del error: lo que
/// pasó se dice en el título.
export function LoadErrorPage({ onRetry, failure, back, screen, standalone }: {
  onRetry: () => void;
  /** La causa de la consulta, para respetar la espera de un 429 al abrir la pantalla. */
  failure?: unknown;
  /** En el teléfono, a dónde vuelve ‹ (una ficha, a su lista). */
  back?: { to: string; label: string };
  /** En el teléfono, el nombre de la pantalla en la barra («Usuario»). */
  screen?: string;
  /** Fuera del marco de la app: toda la pantalla y, en un teléfono, la forma de la app sin barra. */
  standalone?: boolean;
}) {
  const { t } = useTranslation("errors");
  const limit = useRetryAfterOf(failure);
  return <ErrorPageFrame
    icon={<ErrorIcon className="size-5 text-[var(--peligro)]" />}
    title={t("loadFailed")}
    onRetry={onRetry}
    retryIn={limit.label}
    back={back}
    screen={screen}
    standalone={standalone}
  />;
}
