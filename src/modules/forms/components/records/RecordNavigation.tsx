/** Los enlaces con ícono y el paso a la anterior o la siguiente que comparten las respuestas y los documentos de Formularios. */
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { PanelNavButtons } from "@/shared/ui/PanelNavButtons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foco)]";

/**
 * Una acción que lleva a otro lado como ícono, con su nombre en el tooltip (tablero FRM-Respuesta, .d2-h .ib). `state` va
 * en la navegación y no en la dirección (la pantalla completa sabe así que viene de la planilla).
 */
export function RecordIconLink({ to, label, icon: Icon, state }: {
  readonly to: string;
  readonly label: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly state?: unknown;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link to={to} state={state} aria-label={label}
          className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-[0.4375rem] text-[var(--t1)] hover:bg-[var(--s3)]", focusRing)}>
          <Icon className="size-4" />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** ↑ y ↓ de una respuesta o de un documento (tableros FRM-Respuesta y FRM-Respuesta-Completa, .nv), con sus propios textos. */
export function RecordNavButtons({ previousId, nextId, onSelect, keyboardHint = false, touch = false, subject = "record" }: {
  readonly previousId: string | null;
  readonly nextId: string | null;
  readonly onSelect: (recordId: string) => void;
  readonly keyboardHint?: boolean;
  readonly touch?: boolean;
  readonly subject?: "record" | "document";
}) {
  const { t } = useTranslation("forms");
  const text = subject === "document" ? "documents" : "recordDetail";
  return <PanelNavButtons touch={touch}
    previous={{ label: t(`forms:${text}.previous`), tooltip: t(`forms:${text}.${keyboardHint ? "previousTooltip" : "previous"}`),
      onSelect: previousId ? () => onSelect(previousId) : null }}
    next={{ label: t(`forms:${text}.next`), tooltip: t(`forms:${text}.${keyboardHint ? "nextTooltip" : "next"}`),
      onSelect: nextId ? () => onSelect(nextId) : null }} />;
}

/**
 * Lo que dice si no se pudo ubicar la respuesta en la lista: un aviso chico con «Reintentar» (que espera la cuenta de un
 * 429), como el de las columnas de un catálogo. La respuesta leída sigue a la vista. En el panel va debajo de la banda, en su
 * renglón; en la pantalla completa, junto a ↑ ↓, por eso es un `span`.
 */
export function RecordNavError({ error, onRetry }: { readonly error: unknown; readonly onRetry: () => void }) {
  const { t } = useTranslation(["forms", "common"]);
  const limit = useRetryAfterOf(error);
  return (
    <span role="alert" className="flex min-w-0 flex-wrap items-center gap-x-2 text-[0.8125rem] text-[var(--peligro)]">
      {t("forms:recordDetail.navigationError")}
      <Button type="button" size="sm" variant="link" disabled={limit.isRunning} onClick={onRetry}>{limit.label ?? t("common:actions.retry")}</Button>
    </span>
  );
}
