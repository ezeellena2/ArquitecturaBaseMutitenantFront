import { MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import type { WhatsAppNumberResponse } from "../api/types";
import { NumberStatus } from "./components/NumberStatus";
import { NumberUsage } from "./components/NumberUsage";
import { QualityBadge } from "./components/QualityBadge";
import { numberStatusTones } from "./status";

export const numberCompany = (number: WhatsAppNumberResponse, t: TFunction): string => number.company?.name ?? t("whatsapp:numbers.wholeOrganization");

type NumberCell = (number: WhatsAppNumberResponse) => ReactNode;

export function createNumberColumns(t: TFunction, identity: NumberCell, status: NumberCell, actions: NumberCell): Column<WhatsAppNumberResponse>[] {
  return [
    { id: "number", header: t("whatsapp:numbers.columns.number"), type: "custom", mobile: "primary", cell: identity },
    { id: "status", header: t("whatsapp:numbers.columns.status"), type: "custom", mobile: "status", className: "w-56 text-right", cell: status },
    { id: "actions", header: t("whatsapp:numbers.columns.actions"), type: "actions", cell: actions },
  ];
}

/** H13. La terminación y el destino abren una consulta. Las acciones quedan fuera del botón. */
export function numberRows(t: TFunction, label: (number: WhatsAppNumberResponse) => string,
  open: (number: WhatsAppNumberResponse, trigger: HTMLElement | null) => void,
  onInfo: (number: WhatsAppNumberResponse) => void, actions: (number: WhatsAppNumberResponse) => ReactNode) {
  const identity = (number: WhatsAppNumberResponse) => <CompactIdentity id={number.id}
    leading={<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--s2)] text-[var(--marca-tx)]">
      <MessageCircle aria-hidden="true" className="size-4" /></span>}
    title={label(number)} onOpen={(trigger) => open(number, trigger)} />;
  const status = (number: WhatsAppNumberResponse) => <NumberStatus number={number} onInfo={onInfo} />;
  const columns = createNumberColumns(t, identity, status, actions);
  const mobileRow = (number: WhatsAppNumberResponse) =>
    <CompactPhoneRow key={number.id} identity={identity(number)} summary={status(number)} trailing={actions(number)} />;
  return { columns, mobileRow };
}

export function numberDetail(t: TFunction, number: WhatsAppNumberResponse, onLowQuality: (number: WhatsAppNumberResponse) => void) {
  return <DetailGrid layout="summary" items={[
    { key: "number", label: t("whatsapp:numbers.columns.number"), value: <PhoneText value={number.displayNumber} /> },
    { key: "status", label: t("whatsapp:numbers.columns.status"), value: <StatusBadge tones={numberStatusTones} value={number.status} /> },
    { key: "company", label: t("whatsapp:numbers.columns.company"), value: numberCompany(number, t) },
    { key: "name", label: t("whatsapp:numbers.columns.verifiedName"), value: number.verifiedName ?? <EmptyValue /> },
    { key: "quality", label: t("whatsapp:numbers.columns.quality"), value: <QualityBadge number={number} onLowInfo={onLowQuality} /> },
    { key: "usage", label: t("whatsapp:numbers.columns.month"), value: <NumberUsage number={number} /> },
  ]} />;
}
