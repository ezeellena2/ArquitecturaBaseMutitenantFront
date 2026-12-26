/**
 * Las piezas que comparten los diálogos de carpetas (encabezado, avisos, buscador y casillas), para que todos se vean y respondan igual.
 */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import {
  AssistantProposalMark, AssistantProposalReviewMark, useAssistantProposalDoubtReasons, type AssistantProposalOption,
} from "@/shared/assistant-actions";
import { cn } from "@/shared/lib/utils";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Checkbox } from "@/shared/ui/checkbox";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Emoji } from "@/shared/ui/Emoji";
import { FormError } from "@/shared/ui/FormError";
import { SearchIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import type { FolderReload } from "./useFolderReload";

/** El título de un diálogo de carpetas; abierto desde una propuesta, con «Propuesta del asistente» al lado (ADR 0068 §9). */
export function FolderDialogHeader({ title, proposed = false }: { readonly title: string; readonly proposed?: boolean }) {
  const heading = <DialogTitle className="wrap-anywhere">{title}</DialogTitle>;
  return (
    <DialogHeader>
      {proposed ? (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {heading}
          <AssistantProposalMark />
        </div>
      ) : heading}
    </DialogHeader>
  );
}

/**
 * Lo que se edita cambió, con «Volver a leer» en la misma franja (CM2, CM4), o ya no existe. Con la organización en mantenimiento, que lo
 * dice la app entera, la franja sigue como estaba: sin su texto se iría también el botón.
 */
export function FolderReloadNotice({ reload, changed }: { readonly reload: FolderReload; readonly changed: string }) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  if (reload.gone) return <FormError message={t("forms:folders.notFound")} />;
  if (!reload.changed) return null;
  return (
    <Banner
      tone="warning"
      role="alert"
      action={(
        <Button type="button" variant="outline" size="sm" className="max-md:h-11" disabled={reload.wait.isRunning}
          pending={reload.pending} pendingLabel={t("common:states.loading")} onClick={() => void reload.start()}>
          {reload.wait.label ?? t("forms:folders.dialogs.conflictReload")}
        </Button>
      )}
    >
      {(reload.error && apiErrorMessage(reload.error, t)) || changed}
    </Banner>
  );
}

/** Lo que no se pudo leer, con el motivo y «Reintentar», que espera la cuenta de un límite de uso. Sin otro texto, como una tabla. */
export function FolderReadFailure({ error, onRetry }: { readonly error: unknown; readonly onRetry: () => void }) {
  const { t } = useTranslation(["common", "errors"]);
  const wait = useRetryAfterOf(error);
  return (
    <div className="flex flex-col items-start gap-3">
      <FormError className="w-full" message={apiErrorMessage(error, t) || t("common:states.error")} />
      <Button type="button" variant="outline" className="max-md:h-11" disabled={wait.isRunning} onClick={onRetry}>
        {wait.label ?? t("common:actions.retry")}
      </Button>
    </div>
  );
}

export function FolderSearch({ label, value, onChange }: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-[var(--t3)]" />
      <Input type="search" value={value} aria-label={label} placeholder={label} className="pl-9 max-md:pl-10"
        onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** La lista de casillas de «Carpetas de…» y «Formularios de…», como la dibujan CM2 y CM3. */
export function FolderCheckList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <ul aria-label={label} className="max-h-72 divide-y divide-[var(--borde)] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--borde)]">
      {children}
    </ul>
  );
}

export function FolderCheckRow({ label, icon, aside, checked, disabled, onToggle }: {
  readonly label: string;
  readonly icon?: string;
  readonly aside?: ReactNode;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <li>
      <label className={cn("flex min-h-11 items-center gap-3 px-3 py-2 text-sm",
        disabled ? "cursor-not-allowed text-[var(--t2)]" : "cursor-pointer text-[var(--t1)] hover:bg-[var(--s2)]")}>
        <Checkbox checked={checked} disabled={disabled} onCheckedChange={onToggle} />
        {icon ? <Emoji emoji={icon} className="size-4.5 shrink-0" /> : null}
        <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
        {/* El espacio lo separa del nombre también para el lector de pantalla. */}
        {aside ? <>{" "}{aside}</> : null}
      </label>
    </li>
  );
}

/** Lo que el Asistente propone sumar y quitar (ADR 0068 §9), ya marcado y sin guardar. */
export interface AssignmentProposal {
  readonly added: readonly AssistantProposalOption[];
  readonly removed: readonly AssistantProposalOption[];
  readonly doubtOf: (id: string) => string | undefined;
  /** Cambió desde que se preparó la propuesta. */
  readonly changedSince: boolean;
  readonly onSaved: (version: number) => void;
}

/** Un nombre propuesto con «Revisá» si la IA dudó entre varios parecidos. */
export function ProposedName({ name, doubt }: { readonly name: string; readonly doubt?: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      {name}
      {doubt ? <AssistantProposalReviewMark /> : null}
    </span>
  );
}

/** El motivo de cada «Revisá» de un diálogo, una sola vez. */
export function ProposalReasons({ doubts }: { readonly doubts: readonly (string | undefined)[] }) {
  const reasons = useAssistantProposalDoubtReasons()(doubts);
  return reasons.length > 0 ? <p className="text-[0.78125rem] text-[var(--alerta-tx)]">{reasons.join(" ")}</p> : null;
}

/** «Lo que cambia» de una propuesta que suma y quita: siempre lo que se va a guardar, también si la persona lo cambió. */
export function ProposedChanges({ added, removed, doubtOf }: {
  readonly added: readonly AssistantProposalOption[];
  readonly removed: readonly AssistantProposalOption[];
  readonly doubtOf: (id: string) => string | undefined;
}) {
  const { t } = useTranslation("common");
  const names = (options: readonly AssistantProposalOption[]) => (
    <ul className="flex flex-col gap-1">
      {options.map((option) => <li key={option.id}><ProposedName name={option.label} doubt={doubtOf(option.id)} /></li>)}
    </ul>
  );
  const items: DetailGridItem[] = [
    ...(added.length > 0 ? [{ key: "added", label: t("assistantProposal.changes.added"), value: names(added) }] : []),
    ...(removed.length > 0 ? [{ key: "removed", label: t("assistantProposal.changes.removed"), value: names(removed) }] : []),
  ];
  return (
    <>
      <DetailGrid aria-label={t("assistantProposal.changes.title")} items={items} />
      <ProposalReasons doubts={[...added, ...removed].map((option) => doubtOf(option.id))} />
    </>
  );
}
