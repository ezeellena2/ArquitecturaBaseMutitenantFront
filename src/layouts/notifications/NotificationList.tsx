import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { cn } from "@/shared/lib/utils";
import { useModulePageActions } from "@/shared/modules/useModules";
import { Button } from "@/shared/ui/button";
import { DateText } from "@/shared/ui/format/DateText";
import { ChevronRightIcon, ClockIcon, ErrorIcon } from "@/shared/ui/icons";
import { Spinner } from "@/shared/ui/Spinner";
import { NewVersionIcon } from "./icons";
import type { NotificationRow, Notifications } from "./useNotifications";

type Variant = "menu" | "page";

// `.cmp-ic`: lo que espera a alguien, en ámbar con el reloj; lo que falló, en rojo con el «!»; la versión nueva, en la marca.
const toneIcons = { waiting: ClockIcon, failed: ErrorIcon, version: NewVersionIcon } as const;
const toneColors = {
  waiting: "bg-[var(--alerta-t)] text-[var(--alerta-tx)]",
  failed: "bg-[var(--peligro-t)] text-[var(--peligro)]",
  version: "bg-[var(--marca-t)] text-[var(--marca-tx)]",
} as const;

/**
 * Un aviso. En la compu (tableros Campana y Campana-Plat, `.cmp-it`): el ícono de 32 con su tono, el texto entero y,
 * debajo, la fecha y la hora; sin leer, en 600 y con el punto de la marca a la derecha. En el teléfono (M-Campana*,
 * `.cp-fila`): más grande, con la línea de abajo y, ya leído, la flecha.
 */
function NotificationEntry({ row, variant, onOpen }: { row: NotificationRow; variant: Variant; onOpen?: () => void }) {
  const { t } = useTranslation("notifications");
  const page = variant === "page";
  const Icon = toneIcons[row.tone];
  const open = () => {
    row.open();
    onOpen?.();
  };
  const className = cn("flex min-h-14 w-full items-center gap-2.5 text-left text-[var(--t1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]",
    page ? "border-b border-[var(--borde)] px-3 py-2.5" : "px-4 py-2.5 hover:bg-[var(--s2)]");
  const body = <>
    <span aria-hidden="true" className={cn("inline-flex size-8 shrink-0 items-center justify-center", "rounded-xl", toneColors[row.tone])}>
      <Icon className="size-4.5" />
    </span>
    <span className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-x-2 leading-[1.35] wrap-anywhere", page ? "gap-y-0.5 text-[0.9375rem]" : "gap-y-0.5 text-[0.875rem]", row.unread ? "font-semibold" : null)}>
      {/* Sin leer no es solo el punto: el lector lo dice después del texto. */}
      <span className="min-w-0 flex-[1_1_11rem]">{row.text}{row.unread ? <span className="sr-only">{t("unreadMark")}</span> : null}</span>
      <DateText value={row.occurredAtUtc} kind="dateTime" className={cn("ml-auto font-normal text-[var(--t3)]", page ? "text-[0.8125rem]" : "text-[0.78125rem]")} />
    </span>
    {row.unread ? <span aria-hidden="true" className={cn("shrink-0 self-center rounded-full bg-[var(--marca)]", page ? "size-2.25" : "size-2")} />
      : page ? <ChevronRightIcon strokeWidth={2} className="size-4.5 shrink-0 self-center text-[var(--t3)]" /> : null}
  </>;

  return row.to
    ? <Link to={row.to} onClick={open} className={className}>{body}</Link>
    : <button type="button" onClick={open} className={className}>{body}</button>;
}

/**
 * Los avisos de la campana, del más nuevo al más viejo y con la versión nueva primera: en la compu, dentro de su lista
 * (`menu`); en el teléfono, la pantalla «Avisos» (`page`). Sin avisos, «No hay avisos.» (`.cmp-vacia` y `.ap-vacio`).
 */
export function NotificationList({ notifications, variant, onOpen }: {
  notifications: Notifications;
  variant: Variant;
  /** Después de tocar un aviso: la lista de la compu se cierra. */
  onOpen?: () => void;
}) {
  const actions = useModulePageActions("notifications");
  const { t } = useTranslation("notifications");
  const { pathname, state } = useLocation();
  const from = variant === "page" && typeof state?.from === "string" ? state.from : pathname;
  return <>
    <Entries notifications={notifications} variant={variant} onOpen={onOpen} />
    {actions.map(action => <Button key={action.to} asChild variant="link" className="min-h-11 w-full shrink-0 border-t border-[var(--borde)]">
      <Link to={action.to} state={{ from }} onClick={onOpen}>{t(action.labelKey)}</Link>
    </Button>)}
  </>;
}

function Entries({ notifications, variant, onOpen }: { notifications: Notifications; variant: Variant; onOpen?: () => void }) {
  const { t } = useTranslation(["notifications", "common"]);
  const page = variant === "page";
  const { rows, status } = notifications;
  // «Criterio · Botones» (F1): «Reintentar» trabaja en su lugar, con su aro y su gerundio, mientras vuelve a leer (una lista
  // que nunca cargó vuelve a «cargando»), y si vuelve a fallar la lista lo dice. Cuenta las veces que se tocó desde que no
  // carga; cuando carga, vuelve a cero.
  const [retries, setRetries] = useState(0);
  if (status === "ready" && retries !== 0) setRetries(0);
  const retrying = retries > 0 && status === "loading";
  const failedAgain = retrying ? retries > 1 : retries > 0;

  const entries = rows.length > 0 && <ul className={page ? undefined : "min-h-0 overflow-y-auto"}>
    {rows.map((row) => <li key={row.key} className={page ? undefined : "border-t border-[var(--borde)] first:border-t-0"}>
      <NotificationEntry row={row} variant={variant} onOpen={onOpen} />
    </li>)}
  </ul>;

  if (status === "ready" && entries) return entries;
  const state = page ? "px-6 py-12 text-[1rem] font-semibold text-[var(--t1)]" : "px-4 py-7 text-[0.875rem] text-[var(--t2)]";
  if (status === "loading" && !retrying) return entries || <div className={cn("flex justify-center", state)}><Spinner /></div>;
  if (status === "error" || retrying) return <>{entries}<div className={cn("flex flex-col items-center gap-3 text-center", state)}>
    <p aria-live="polite">{t(failedAgain ? "loadErrorAgain" : "loadError")}</p>
    <Button type="button" variant="outline" size="sm" pending={retrying} pendingLabel={t("retrying")}
      onClick={() => { setRetries((count) => count + 1); notifications.refresh(); }} className={page ? "h-11 px-5 text-[0.9375rem]" : undefined}>
      {t("common:actions.retry")}
    </Button>
  </div></>;
  return <p className={cn("text-center", state)}>{t("empty")}</p>;
}
