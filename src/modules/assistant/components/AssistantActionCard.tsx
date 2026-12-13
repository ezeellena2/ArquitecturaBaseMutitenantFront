import { useEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { AssistantMessageResponse } from "@/modules/assistant/api/types";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import {
  AssistantProposalReviewMark, assistantActionKey, assistantActions, assistantProposalQueryKey, useAssistantActionAdapter, useAssistantProposalDoubtReasons,
  useAssistantProposalQuery, withAssistantProposal, type AssistantActionAdapter, type AssistantActionContract,
} from "@/shared/assistant-actions";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { TextWithEmails } from "@/shared/ui/format/EmailText";
import { Spinner } from "@/shared/ui/Spinner";

type MessageProposal = NonNullable<AssistantMessageResponse["proposal"]>;

interface CardItem {
  readonly text: string;
  readonly doubt?: string;
}

interface CardRow {
  readonly key: string;
  readonly label: string;
  readonly items: readonly CardItem[];
}

const isOperation = (value: unknown, op: "add" | "remove") => typeof value === "object" && value !== null && (value as { op?: unknown }).op === op;

/**
 * Cada dato propuesto con su nombre leído del servidor, en el orden de los campos de la acción; nunca un id. El destino va
 * primero y, si la acción tiene el texto para nombrarlo (`targetDetail`, el correo de quien se quita), con el dato que lo
 * distingue de otro con el mismo nombre.
 */
function cardRows(contract: AssistantActionContract, proposal: AssistantProposalResponse, t: TFunction<"assistant">, hasText: (key: string) => boolean): CardRow[] {
  const texts = `actionCard.actions.${contract.id}`;
  const rows: CardRow[] = proposal.target ? [{ key: "target", label: t(`${texts}.target`), items: [{ text: proposal.target.label }] }] : [];
  if (proposal.target?.detail && hasText(`${texts}.targetDetail`))
    rows.push({ key: "targetDetail", label: t(`${texts}.targetDetail`), items: [{ text: proposal.target.detail }] });
  for (const field of contract.fields) {
    const entries = proposal.values.filter((entry) => entry.field === field.name);
    const item = (entry: (typeof entries)[number]): CardItem[] => {
      const text = entry.label ?? (typeof entry.value === "string" ? entry.value : "");
      return text.trim() === "" ? [] : [{ text, doubt: entry.doubt ?? undefined }];
    };
    if (field.type !== "choices") {
      const items = entries.flatMap(item);
      if (items.length) rows.push({ key: field.name, label: t(`${texts}.fields.${field.name}`), items });
      continue;
    }
    // Editar suma y quita sobre lo de ahora, así que cada lista va en dos renglones: lo que se suma y lo que se quita.
    for (const op of contract.kind === "edit" ? (["add", "remove"] as const) : (["add"] as const)) {
      const items = entries.filter((entry) => isOperation(entry.value, op)).flatMap(item);
      const label = contract.kind === "edit" ? `${field.name}${op === "add" ? "Added" : "Removed"}` : field.name;
      if (items.length) rows.push({ key: `${field.name}:${op}`, label: t(`${texts}.fields.${label}`), items });
    }
  }
  return rows;
}

/**
 * Lo que nombra la tarjeta en la banda (`.tc-b`, decisión 291): el destino o el primer texto propuesto (el correo de la
 * invitación, el nombre del rol). Devuelve también la clave del renglón que pasa a la banda para no repetirlo en `DetailGrid`,
 * salvo que ese campo traiga una duda (`Revisá`).
 */
function cardHeader(contract: AssistantActionContract, proposal: AssistantProposalResponse): { subject?: string; omitKey?: string } {
  if (proposal.target) return { subject: proposal.target.label, omitKey: "target" };
  for (const field of contract.fields) {
    if (field.type !== "text" && field.type !== "email") continue;
    const entries = proposal.values.filter((entry) => entry.field === field.name);
    const value = entries[0]?.value;
    if (typeof value === "string" && value.trim() !== "") {
      return { subject: value, omitKey: entries.some((entry) => entry.doubt) ? undefined : field.name };
    }
  }
  return {};
}

function unavailableText(contract: AssistantActionContract, reason: AssistantProposalResponse["unavailableReason"], t: TFunction<"assistant">) {
  const texts = `actionCard.actions.${contract.id}`;
  switch (reason) {
    case "permission": return t(`${texts}.noPermission`);
    case "target": return t(`${texts}.noTarget`);
    case "module":
    case "version":
    case "subject": return t(`actionCard.reasons.${reason}`);
    default: return undefined;
  }
}

const compactButtonClass = "h-6 px-2.5 text-[0.8125rem]";

export function ActionCardFrame({ name, subject, phone, action, body, footer }: {
  name: string;
  subject?: string;
  phone: boolean;
  action?: ReactNode;
  body?: ReactNode;
  footer?: ReactNode;
}) {
  return <div
    role="group"
    aria-label={subject ? `${name}: ${subject}` : name}
    className="mt-1.5 overflow-hidden rounded-[0.25rem] border border-[var(--borde2)] bg-[var(--superficie)] text-[0.8125rem] leading-[1.4] text-[var(--t1)] max-md:text-[0.875rem]"
  >
    <div className={cn(
      "flex border-b border-[var(--borde)] bg-[var(--s2)]",
      phone
        ? "flex-col items-start gap-2 px-3 py-2.5"
        : "min-h-7.5 items-center gap-x-2.5 gap-y-1.5 py-0.75 pr-0.75 pl-2.5 max-md:flex-col max-md:items-start max-md:gap-2 max-md:px-3 max-md:py-2.5",
    )}>
      <span className={cn("flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5", !phone && "py-1 pr-1.75 max-md:p-0")}>
        <strong className="font-semibold text-[var(--t1)]">{name}</strong>
        {subject ? <span className="min-w-0 [overflow-wrap:anywhere] text-[var(--t1)]"><TextWithEmails value={subject} /></span> : null}
      </span>
      {action ? <span className="flex shrink-0 items-center gap-1.5">{action}</span> : null}
    </div>
    {body}
    <div
      data-slot="action-card-footer"
      className={cn(
        "bg-[var(--s2)] text-[var(--t2)]",
        body ? "border-t border-[var(--borde)]" : "border-t-0",
        footer
          ? (phone ? "px-3 py-2 text-[0.8125rem]" : "px-2.5 py-1.75 max-md:px-3 max-md:py-2")
          : (phone ? "min-h-2.5 px-3" : "min-h-2 px-2.5 max-md:min-h-2.5 max-md:px-3"),
      )}
    >
      {footer}
    </div>
  </div>;
}

export function CardStatus({ tone, label, detail }: { tone: "neutral" | "ok" | "warning"; label: string; detail?: string }) {
  const dot = tone === "ok" ? "bg-[var(--aviso-ok)]" : tone === "warning" ? "bg-[var(--punto-alerta)]" : "bg-[var(--t3)]";
  return <>
    <span className="inline-flex items-center gap-1.5 text-[var(--t1)]">
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dot)} />
      {label}
    </span>
    {detail ? <><span aria-hidden="true" className="mx-1.5 text-[var(--t3)]">{"·"}</span><span>{detail}</span></> : null}
  </>;
}

/** No se pudo leer la propuesta: lo dice en el lugar de la tarjeta, con «Reintentar» (que espera la cuenta de un 429). */
function CardFailure({ name, phone, error, retrying, onRetry }: { name: string; phone: boolean; error: unknown; retrying: boolean; onRetry: () => void }) {
  const { t } = useTranslation("assistant");
  const limit = useRetryAfterOf(error);
  return <ActionCardFrame
    name={name}
    phone={phone}
    action={<Button type="button" variant="outline" size={phone ? "lg" : "sm"} className={phone ? undefined : compactButtonClass} pending={retrying} disabled={limit.isRunning} onClick={onRetry}>{limit.label ?? t("retry")}</Button>}
    body={<div className="px-3 py-2"><span role="alert" className="min-w-0 text-[var(--peligro-tx)]">{apiErrorMessage(error, t)}</span></div>}
  />;
}

function OpenButton({ adapter, contract, proposal, label, phone }: { adapter: AssistantActionAdapter; contract: AssistantActionContract; proposal: AssistantProposalResponse; label: string; phone: boolean }) {
  const location = useLocation();
  // El diálogo abre donde está la tarjeta, sobre el Inicio; una página, en su lugar (ADR 0068 §9).
  const to = withAssistantProposal(adapter.Dialog ? `${location.pathname}${location.search}` : adapter.href(proposal), proposal.id);
  return <Button asChild variant={contract.confirmation === "removeConfirmation" ? "danger" : "default"} size={phone ? "lg" : "sm"} className={phone ? undefined : compactButtonClass}>
    <Link to={to}>{label}</Link>
  </Button>;
}

function LinkButton({ to, label, phone }: { to: string; label: string; phone: boolean }) {
  return <Button asChild variant="outline" size={phone ? "lg" : "sm"} className={phone ? undefined : compactButtonClass}>
    <Link to={to}>{label}</Link>
  </Button>;
}

/**
 * La tarjeta de una propuesta del asistente en el hilo, después del texto de la IA (Asistente-Org-Acciones y M-Asistente-Org-Acciones,
 * decisión 291). Lee la propuesta del servidor (el estado y los nombres de ahora), muestra el sujeto y el botón en la banda,
 * los demás datos en `DetailGrid` borde a borde y el cierre o estado en el pie `.tc-pie`.
 */
export function AssistantActionCard({ proposal: summary }: { proposal: MessageProposal }) {
  const { t, i18n } = useTranslation("assistant");
  const phone = useMediaQuery("(max-width: 767px)", { ignorePrint: true });
  const client = useQueryClient();
  const query = useAssistantProposalQuery(summary.id);
  const { action, version } = summary;
  const adapter = useAssistantActionAdapter(action, version);
  const contract = action == null || version == null ? undefined
    : assistantActions.find((candidate) => assistantActionKey(candidate.id, candidate.version) === assistantActionKey(action, version));

  // El mensaje trae el estado nuevo (otra propuesta la reemplazó, otra pestaña la guardó): se vuelve a leer la propuesta.
  const seenState = useRef(summary.state);
  useEffect(() => {
    if (seenState.current === summary.state) return;
    seenState.current = summary.state;
    void client.invalidateQueries({ queryKey: assistantProposalQueryKey(summary.id) });
  }, [client, summary.id, summary.state]);

  const reasonsOf = useAssistantProposalDoubtReasons();
  const proposal = query.data;
  // Una acción que este front no conoce (otra versión del contrato) no tiene con qué nombrarse.
  if (!contract) return null;
  const texts = `actionCard.actions.${contract.id}`;
  const versionName = `${texts}.v${contract.version}Name`;
  const name = t(i18n.exists(versionName, { ns: "assistant" }) ? versionName : `${texts}.name`);
  // Mientras se lee la propuesta, la tarjeta ocupa su lugar con el aro; si la lectura falla, lo dice ahí mismo.
  if (!proposal) {
    return query.isError
      ? <CardFailure name={name} phone={phone} error={query.error} retrying={query.isFetching} onRetry={() => void query.refetch()} />
      : <ActionCardFrame name={name} phone={phone} action={<Spinner className="inline-flex [&>span]:size-3.5" />} />;
  }
  if (proposal.kind !== "action") return null;

  const unreadableVersion = proposal.state === "unavailable" && proposal.unavailableReason === "version";
  const { subject, omitKey } = unreadableVersion ? {} : cardHeader(contract, proposal);
  const rows = unreadableVersion
    ? []
    : cardRows(contract, proposal, t, (key) => i18n.exists(key, { ns: "assistant" })).filter((row) => row.key !== omitKey);
  const detailItems: DetailGridItem[] = rows.flatMap((row) => {
    const reasons = reasonsOf(row.items.map((item) => item.doubt));
    return [
      {
        key: row.key,
        label: row.label,
        valueClassName: "flex flex-wrap items-center gap-x-2 gap-y-1",
        value: row.items.map((item, index) => <span key={index} className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <span><TextWithEmails value={item.text} />{index < row.items.length - 1 ? "," : null}</span>
          {item.doubt ? <AssistantProposalReviewMark /> : null}
        </span>),
      },
      ...reasons.map((reason) => ({ key: `${row.key}:reason:${reason}`, label: t("actionCard.reason"), value: reason })),
    ];
  });
  const body = detailItems.length > 0 ? <DetailGrid flush phone={phone} items={detailItems} /> : undefined;

  switch (proposal.state) {
    case "replaced":
      return <ActionCardFrame name={name} subject={subject} phone={phone} body={body} footer={<CardStatus tone="neutral" label={t("actionCard.replaced")} />} />;
    case "unavailable":
      return <ActionCardFrame name={name} subject={subject} phone={phone} body={body}
        footer={<CardStatus tone="neutral" label={t("actionCard.unavailable")} detail={unavailableText(contract, proposal.unavailableReason, t)} />} />;
    case "applied": {
      const to = adapter?.appliedHref?.(proposal);
      return <ActionCardFrame name={name} subject={subject} phone={phone} body={body}
        action={to ? <LinkButton to={to} label={t(`${texts}.appliedLink`)} phone={phone} /> : undefined}
        footer={<CardStatus tone="ok" label={t(`${texts}.applied`)} />} />;
    }
    case "unconfirmed":
      return <ActionCardFrame name={name} subject={subject} phone={phone} body={body}
        action={adapter?.reviewHref ? <LinkButton to={adapter.reviewHref} label={t(`${texts}.reviewLink`)} phone={phone} /> : undefined}
        footer={<CardStatus tone="warning" label={t("actionCard.unconfirmed")} />} />;
    case "new":
      return <ActionCardFrame name={name} subject={subject} phone={phone} body={body}
        action={adapter ? <OpenButton adapter={adapter} contract={contract} proposal={proposal} label={t(`${texts}.open`)} phone={phone} /> : undefined} />;
    default:
      return null;
  }
}
