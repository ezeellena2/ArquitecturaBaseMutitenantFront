import { CompactIdentity } from "@/shared/ui/app/ListRow";
import { useTranslation } from "react-i18next";
import { StatusDot } from "@/shared/ui/StatusDot";
import { DomainText, EmailText } from "@/shared/ui/format/EmailText";
import type { OpenPending, PendingRow } from "./pendingItems";

export function PendingTitle({ row }: { row: PendingRow }) {
  return row.area === "settings" ? <DomainText value={row.title} /> : <EmailText value={row.title} />;
}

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
