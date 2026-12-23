import type { TFunction } from "i18next";
import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Avatar } from "@/shared/ui/Avatar";
import type { Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { TextWithEmails } from "@/shared/ui/format/EmailText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { WhatsAppTeamDetailResponse, WhatsAppTeamResponse } from "../api/types";
import type { TeamScope } from "./api/teams";

type OpenTeam = (team: WhatsAppTeamResponse, trigger: HTMLElement) => void;

function teamIdentity(team: WhatsAppTeamResponse, open: OpenTeam) {
  return <CompactIdentity id={team.id} title={team.name} onOpen={(trigger) => open(team, trigger)}
    leading={<Avatar initials="" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Users className="size-4" aria-hidden="true" />} />} />;
}

function notice(team: Pick<WhatsAppTeamResponse, "notifyAfterMinutes">, t: TFunction, short = false) {
  if (team.notifyAfterMinutes == null) return t("whatsapp:teams.notice.off");
  return t(short ? "whatsapp:teams.notice.afterShort" : "whatsapp:teams.notice.after", { minutes: team.notifyAfterMinutes });
}

function inbox(team: WhatsAppTeamResponse | WhatsAppTeamDetailResponse, t: TFunction, short = false) {
  if (!team.inbox) return <EmptyValue />;
  return short ? t(`whatsapp:teams.inboxOption.${team.inbox}`) : t(`whatsapp:teams.inbox.${team.inbox}`);
}

// H10. La bandeja solo corresponde a la organización. El plazo nunca reemplaza a la bandeja.
export function createTeamColumns(t: TFunction, scope: TeamScope, open: OpenTeam): Column<WhatsAppTeamResponse>[] {
  return [
    { id: "name", sortable: true, sortAs: "text", header: t("whatsapp:teams.columns.name"), type: "custom", mobile: "primary", cell: (team) => teamIdentity(team, open) },
    ...(scope === "organization" ? [{
      id: "inbox", sortable: true, header: t("whatsapp:teams.columns.inbox"), type: "custom", cell: (team) => inbox(team, t),
    } satisfies Column<WhatsAppTeamResponse>] : []),
    { id: "notice", sortable: true, sortAs: "number", header: t("whatsapp:teams.columns.notice"), type: "custom", cell: (team) => notice(team, t) },
  ];
}

export function teamPhoneRow(team: WhatsAppTeamResponse, scope: TeamScope, t: TFunction, trailing: ReactNode, open: OpenTeam) {
  return <CompactPhoneRow identity={teamIdentity(team, open)} trailing={trailing} summary={<>
    {scope === "organization" ? <span className="block">{inbox(team, t, true)}</span> : null}
    <span className="sr-only">{t("whatsapp:teams.phone.notice")} </span>{notice(team, t, true)}
  </>} />;
}

export function renderTeamDetail({ team, scope, t }: { team: WhatsAppTeamDetailResponse; scope: TeamScope; t: TFunction }) {
  const business = scope === "organization";
  return <DetailGrid layout="summary" items={[
    { key: "name", label: t("whatsapp:teams.columns.name"), value: team.name },
    ...(business ? [{ key: "inbox", label: t("whatsapp:teams.columns.inbox"), value: inbox(team, t) }] : []),
    { key: "notice", label: t("whatsapp:teams.form.notice"), value: notice(team, t) },
    { key: "count", label: t("whatsapp:teams.columns.count"), value: <NumberText value={team.members.length} kind="integer" /> },
    { key: "members", label: t(business ? "whatsapp:teams.columns.members" : "whatsapp:teams.columns.operators"), value: team.members.length
      ? <ul>{team.members.map((member) => <li key={member.id}><TextWithEmails value={member.name} /></li>)}</ul>
      : t(business ? "whatsapp:teams.form.noMembers" : "whatsapp:teams.form.noOperators") },
  ]} />;
}
