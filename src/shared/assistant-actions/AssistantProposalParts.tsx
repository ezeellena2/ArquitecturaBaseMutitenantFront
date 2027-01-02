import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { SparkleIcon } from "@/shared/ui/icons";
import { Section } from "@/shared/ui/Section";
import { accessOfPath, homeOf } from "@/tenancy/access";
import { withAssistantConversation } from "./conversationReturn";
import { assistantProposalParam } from "./registry";
import { useAssistantProposalQuery } from "./useAssistantProposal";
import { useDropAssistantProposal } from "./useAssistantProposalLifecycle";

// Las piezas que comparten las pantallas que abren una propuesta del asistente (ADR 0068 §9; tableros *-Propuesta):
// «Propuesta del asistente» junto al título, «Revisá» con su motivo en lo dudoso y «Lo que cambia».

/** «Propuesta del asistente», junto al título de la pantalla, del diálogo o de la confirmación (.acc-prop). Sobre la portada verde va en blanco. */
export function AssistantProposalMark() {
  const { t } = useTranslation();
  return <span className="inline-flex items-center gap-1.25 whitespace-nowrap text-[0.8125rem] font-medium text-[var(--marca-tx)] [[data-slot=page-cover]_&]:text-[var(--superficie)]">
    <SparkleIcon className="size-3.5 shrink-0" />{t("assistantProposal.mark")}
  </span>;
}

/**
 * «Volver al Asistente», la salida secundaria de una pantalla abierta desde una propuesta. Vive en el Inicio de la
 * organización o de Plataforma o, en el teléfono, en su pantalla, y se abre en la conversación de la propuesta. Es un enlace común: si hay
 * cambios, «¿Salir sin guardar?» lo frena como a cualquier otro. Sobre el Asistente mismo (los diálogos) saca la propuesta y la conversación sigue abierta debajo. La
 * pantalla lo muestra solo con una propuesta válida; `disabled`, mientras espera la respuesta de guardar.
 */
export function AssistantProposalReturn({ disabled = false }: { readonly disabled?: boolean }) {
  const { t } = useTranslation();
  const { phone } = useAppChrome();
  const [params] = useSearchParams();
  // La pantalla ya leyó la propuesta: de esa lectura sale su conversación, sin pedirla otra vez.
  const { data: proposal } = useAssistantProposalQuery(params.get(assistantProposalParam), { readOnMount: false });
  const { pathname } = useLocation();
  const drop = useDropAssistantProposal();
  const home = homeOf(accessOfPath(pathname) === "platform" ? "platform" : "business");
  const phoneAssistant = `${home}/asistente`;
  const className = "self-center max-md:min-h-11 md:self-start";
  if (disabled || pathname === home || pathname === phoneAssistant) {
    return <Button type="button" variant="link" className={className} disabled={disabled} onClick={drop}>{t("assistantProposal.back")}</Button>;
  }
  return <Button asChild variant="link" className={className}><Link to={phone ? phoneAssistant : home} state={withAssistantConversation(proposal?.conversationId)}>
    {t("assistantProposal.back")}
  </Link></Button>;
}

/** «Revisá» (.acc-rev): la marca de lo dudoso, en un campo o junto a un nombre. */
export function AssistantProposalReviewMark() {
  const { t } = useTranslation();
  return <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-[0.1875rem] bg-[var(--alerta-t)] px-1.5 text-[0.71875rem] font-semibold text-[var(--alerta-tx)]">
    <CircleAlert className="size-3" aria-hidden="true" />{t("assistantProposal.review")}
  </span>;
}

export interface AssistantProposalChangeItem {
  readonly key: string;
  readonly label: string;
  /** Con duda: lleva «Revisá». */
  readonly review?: boolean;
}

export interface AssistantProposalChangeRow {
  readonly key: string;
  /** «Dónde», en la tabla de la compu («Organización», «Delta S.A.»); sin él, la tabla va sin esa columna (Rol-Propuesta). */
  readonly where?: string;
  /** «Dónde» con duda (la empresa propuesta): lleva «Revisá». */
  readonly whereReview?: boolean;
  /** Lo mismo dentro de la frase del teléfono: «Se suma en la organización». */
  readonly whereIn?: string;
  readonly added: readonly AssistantProposalChangeItem[];
  /** Lo que cambia sin sumarse ni quitarse («Detalle de Venta nueva»); con él, la tabla suma «Cambia» (FRM-Catalogo-Opciones-Propuesta). */
  readonly changed?: readonly AssistantProposalChangeItem[];
  readonly removed: readonly AssistantProposalChangeItem[];
}

function Names({ items }: { items: readonly AssistantProposalChangeItem[] }) {
  if (items.length === 0) return <EmptyValue />;
  return <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
    {items.map((item, index) => <span key={item.key} className="inline-flex items-center gap-2">
      <span>{item.label}{index < items.length - 1 ? "," : null}</span>
      {item.review ? <AssistantProposalReviewMark /> : null}
    </span>)}
  </span>;
}

/**
 * «Lo que cambia» (Usuario-Propuesta y Rol-Propuesta, .acc-cambia): lo que se suma y lo que se quita sobre lo guardado y,
 * si la pantalla lo da, lo que cambia («Cambia», FRM-Catalogo-Opciones-Propuesta). En la compu, una tabla en su caja; en el
 * teléfono (M-*-Propuesta), un renglón por cada uno que tiene algo. Sin cambios no se muestra.
 */
export function AssistantProposalChangesSection({ rows }: { rows: readonly AssistantProposalChangeRow[] }) {
  const { t } = useTranslation();
  const { phone } = useAppChrome();
  const shown = rows.filter((row) => row.added.length > 0 || (row.changed?.length ?? 0) > 0 || row.removed.length > 0);
  if (shown.length === 0) return null;
  const title = t("assistantProposal.changes.title");
  if (phone) {
    const items = shown.flatMap((row): DetailGridItem[] => [
      ...(row.added.length ? [{ key: `${row.key}:added`, label: row.whereIn ? t("assistantProposal.changes.addedIn", { where: row.whereIn }) : t("assistantProposal.changes.added"), value: <Names items={row.added} /> }] : []),
      ...(row.changed?.length ? [{ key: `${row.key}:changed`, label: t("assistantProposal.changes.changed"), value: <Names items={row.changed} /> }] : []),
      ...(row.removed.length ? [{ key: `${row.key}:removed`, label: row.whereIn ? t("assistantProposal.changes.removedIn", { where: row.whereIn }) : t("assistantProposal.changes.removed"), value: <Names items={row.removed} /> }] : []),
    ]);
    return <Section title={title} phone="inset"><DetailGrid flush phone items={items} /></Section>;
  }
  const where = shown.some((row) => row.where !== undefined);
  const changed = shown.some((row) => row.changed !== undefined);
  // .acc-tabla: 220 para «Dónde» y el resto en partes iguales, o todas iguales si la página es angosta; la cabecera arena, con las líneas de las tablas.
  const columns = where
    ? changed ? "grid-cols-4 xl:grid-cols-[13.75rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-3 xl:grid-cols-[13.75rem_minmax(0,1fr)_minmax(0,1fr)]"
    : changed ? "grid-cols-3" : "grid-cols-2";
  const cell = "min-w-0 px-2 py-2.25 xl:px-3.5 [overflow-wrap:anywhere] [&+&]:shadow-[inset_1px_0_0_var(--borde)]";
  return <Section title={title}>
    <div role="table" aria-label={title} className="text-[0.875rem]">
      <div role="row" className={`grid ${columns} bg-[var(--cab)] font-semibold text-[var(--t2)]`}>
        {where ? <span role="columnheader" className={cell}>{t("assistantProposal.changes.where")}</span> : null}
        <span role="columnheader" className={cell}>{t("assistantProposal.changes.added")}</span>
        {changed ? <span role="columnheader" className={cell}>{t("assistantProposal.changes.changed")}</span> : null}
        <span role="columnheader" className={cell}>{t("assistantProposal.changes.removed")}</span>
      </div>
      {shown.map((row) => <div key={row.key} role="row" className={`grid ${columns} border-t border-[var(--borde)]`}>
        {where ? <span role="cell" className={cell}>
          {row.whereReview ? <span className="inline-flex flex-wrap items-center gap-2">{row.where}<AssistantProposalReviewMark /></span> : row.where}
        </span> : null}
        <span role="cell" className={cell}><Names items={row.added} /></span>
        {changed ? <span role="cell" className={cell}><Names items={row.changed ?? []} /></span> : null}
        <span role="cell" className={cell}><Names items={row.removed} /></span>
      </div>)}
    </div>
  </Section>;
}
