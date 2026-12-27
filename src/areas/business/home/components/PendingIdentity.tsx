import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { DateText } from "@/shared/ui/format/DateText";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { StatusDot } from "@/shared/ui/StatusDot";
import { DomainText, EmailText } from "@/shared/ui/format/EmailText";
import type { OpenPending, PendingRow } from "./pendingItems";

export function PendingTitle({ row }: { row: PendingRow }) {
  return row.area === "settings" ? <DomainText value={row.title} /> : <EmailText value={row.title} />;
}

/** Identidad y estado de un pendiente del inicio de la organización, en compu y en celular. */
export function PendingIdentity({ row, onOpen, phone }: { row: PendingRow; onOpen: OpenPending; phone?: boolean }) {
  const { t } = useTranslation("home");
  const urgency = row.tone === "danger" ? <strong className="text-xs text-[var(--peligro)]">{t("urgent")}</strong> : null;
  return <CompactIdentity id={row.key}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]">
      <row.icon className="size-4" />
    </span>}
    title={<span className="leading-[normal]"><span><PendingTitle row={row} /></span></span>}
    status={phone ? <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      <StatusDot tone={row.tone} label={row.phoneState} />{urgency}
    </span> : urgency}
    onOpen={(trigger) => onOpen(row, trigger)} />;
}

/** La fila compacta de un pendiente: en el teléfono y, por debajo de 1280, en la compu. */
export function PendingCompactRow({ row, onOpen }: { row: PendingRow; onOpen: OpenPending }) {
  return <CompactPhoneRow identity={<PendingIdentity row={row} onOpen={onOpen} phone />}
    summary={row.since ? <DateText value={row.since} /> : null}
    trailing={<Link to={row.to} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]">{row.action}</Link>} />;
}
