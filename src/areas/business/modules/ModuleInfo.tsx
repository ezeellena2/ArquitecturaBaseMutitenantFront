// Estado y detalle de un módulo. El servidor decide las vías, las fechas y las acciones disponibles.
import { CalendarDays, CircleAlert, FileText, Gift, Info, Power, Send, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OrganizationModuleResponse } from "@/shared/api/types";
import { defineStatusTones } from "@/shared/format/statusTones";
import { useFormat } from "@/shared/format/useFormat";
import { useModuleRegistry } from "@/shared/modules/useModules";
import { CompactIdentity } from "@/shared/ui/app/ListRow";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { StatusBadge, StatusMark } from "@/shared/ui/format/StatusBadge";
import { GridIcon, type IconComponent } from "@/shared/ui/icons";
import { StatusDot } from "@/shared/ui/StatusDot";

type Module = OrganizationModuleResponse;
const tones = defineStatusTones("OrganizationModuleState", {
  On: "success", Off: "neutral", Requested: "pending", Rejected: "warning",
});

export function ModuleIcon({ id, large }: { id: string; large?: boolean }) {
  const Icon = useModuleRegistry().find((entry) => entry.id === id)?.catalogIcon ?? GridIcon;
  return <span aria-hidden="true" className={large
    ? "grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"
    : "grid size-8 shrink-0 place-items-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"}>
    <Icon className={large ? "size-5" : "size-4.5"} />
  </span>;
}

function State({ row, compact }: { row: Module; compact?: boolean }) {
  const { t } = useTranslation("modules");
  if (row.state !== "On") return <StatusBadge tones={tones} value={row.state} />;
  return <>
    {!row.available ? <StatusDot tone="warning" label={t("unavailable")} />
      : <StatusBadge tones={tones} value={row.state} className={compact ? "sr-only" : undefined} />}
    {row.request?.state === "Pending" ? <StatusBadge tones={tones} value="Requested" /> : null}
  </>;
}

export function ModuleIdentity({ row, open }: { row: Module; open: (trigger: HTMLButtonElement) => void }) {
  const { t } = useTranslation("modules");
  return <CompactIdentity id={row.key} leading={<ModuleIcon id={row.key} />} title={row.name}
    label={t("open", { name: row.name })} onOpen={open}
    mark={row.state === "On" && row.available ? <StatusMark tones={tones} value={row.state} /> : null}
    status={<State row={row} compact />} />;
}

export function ModuleSummary({ row, manage }: { row: Module; manage: boolean }) {
  const { t } = useTranslation("modules");
  const format = useFormat();
  if (row.state === "On") return row.endsOn ? t("untilDate", { date: format.formatDate(row.endsOn) }) : t("noEnd");
  if (row.state === "Requested" && row.request) return t("since", { date: format.formatDate(row.request.requestedAtUtc) });
  if (row.state === "Rejected" && row.request?.decidedAtUtc) return t("onDate", { date: format.formatDate(row.request.decidedAtUtc) });
  if (row.endedOn) return t(row.endedBy === "Platform" ? "turnedOff" : "ended", { date: format.formatDate(row.endedOn) });
  if (!manage && row.offered) return t("owner");
  return row.can.includes("request") ? t("permitted") : null;
}

const label = (Icon: IconComponent, text: string) =>
  <span className="inline-flex items-center gap-2"><Icon className="size-4 shrink-0" />{text}</span>;
const sourceIcons = { Platform: ShieldCheck, Courtesy: Gift, Request: Send };

export function ModuleDetail({ row, manage }: { row: Module; manage: boolean }) {
  const { t } = useTranslation("modules");
  const format = useFormat();
  const { request, sources, endsOn, endedOn } = row;
  const on = row.state === "On";
  const pending = request?.state === "Pending";
  const canRequest = manage && row.can.includes("request");
  const items: DetailGridItem[] = [];
  if (on) items.push({ key: "until", label: label(CalendarDays, t("until")), value: endsOn ? format.formatDate(endsOn) : t("noEnd") });
  if (endedOn && row.endedBy) items.push({ key: "end", label: label(CalendarDays, format.formatEnum("ModuleEndReason", row.endedBy)), value: format.formatDate(endedOn) });
  for (const { source, endsOn: until } of sources) {
    const name = format.formatEnum("ModuleSource", source);
    items.push({ key: source, label: label(sourceIcons[source], sources.length === 1 ? t(on ? "via" : "priorVia") : name),
      value: sources.length === 1 ? name : until ? t("untilDate", { date: format.formatDate(until) }) : t("noEnd") });
  }
  if (request) {
    items.push({ key: "request", label: label(Send, t("lastRequest")), value: format.formatEnum("ModuleRequestState", request.state) },
      { key: "sent", label: label(CalendarDays, t("request.sent")), value: format.formatDate(request.requestedAtUtc) });
    if (request.decidedAtUtc) items.push({ key: "decided", label: label(CalendarDays, t(request.state === "Canceled" ? "request.canceled" : "reply")), value: format.formatDate(request.decidedAtUtc) });
    if (request.publicReason) items.push({ key: "reason", label: label(FileText, t("request.reason")), value: request.publicReason });
  } else if (!on && !endedOn && canRequest) {
    items.push({ key: "how", label: label(Send, t("how")), value: t("review") });
  }
  items.push({ key: "purpose", label: label(Info, t("purpose")), value: row.description });
  if (!on || endsOn) items.push({ key: "off", label: label(Power, t(on ? "whenEnded" : "whenOff")), value: row.whenOff });

  const notices: string[] = [];
  if (on && !row.available) notices.push(t("outage"));
  if (on && sources.length > 1) notices.push(t("multiple"));
  if (pending) {
    if (!row.offered) notices.push(t(manage && row.can.includes("cancelRequest") ? "request.closed" : "withdrawn"));
    if (on && endsOn) notices.push(t("continuing", { date: format.formatDate(endsOn) }));
    else if (row.offered) notices.push(t("reviewing"));
  } else if (on) {
    if (request?.state === "Approved") notices.push(t("request.permissions", { module: row.name }));
    if (endsOn && canRequest) notices.push(t("request.continueHint"));
    else if (endsOn && !row.offered) notices.push(t("request.cannotContinue"));
  } else if (canRequest) notices.push(t(row.state === "Rejected" ? "requestAgain" : "noCharge"));
  if (!manage && row.offered && (!on || endsOn)) notices.push(t("reader"));
  const AlertIcon = pending && !row.offered ? CircleAlert : Info;

  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2.5">
      <ModuleIcon id={row.key} large />
      <strong className="min-w-0 flex-auto font-semibold wrap-anywhere">{row.name}</strong>
      <State row={row} />
    </div>
    <DetailGrid layout="summary" items={items} />
    {notices.length ? <div className="flex gap-2 rounded-xl bg-[var(--marca-t)] p-3 text-sm text-[var(--t1)]">
      <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1.5 wrap-anywhere">{notices.map((notice) => <p key={notice}>{notice}</p>)}</div>
    </div> : null}
  </div>;
}
