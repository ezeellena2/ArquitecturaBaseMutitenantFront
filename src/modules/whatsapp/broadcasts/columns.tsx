import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { defineStatusTones } from "@/shared/format/statusTones";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { NumberText } from "@/shared/ui/format/NumberText";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import type { WhatsAppBroadcastResponse, WhatsAppRecipientResponse } from "../api/types";
import { BroadcastStatusBadge } from "./components/BroadcastStatusBadge";
import { audienceLabel, broadcastDate, broadcastResults } from "./lib/broadcastText";

/// Tableros WA-Difusiones-Base2 y su M-* (.w-est): enviada en verde, programada y enviando en celeste, pausada en ámbar
/// y cancelada en gris.
export const broadcastStatusTones = defineStatusTones("WhatsAppBroadcastStatus", {
  Scheduled: "pending",
  Sending: "pending",
  Paused: "warning",
  Sent: "success",
  Cancelled: "neutral",
});

/// Tablero WA-Difusion-Resultados: leído y respondió en verde, entregado en gris, se dio de baja en ámbar y no llegó en rojo.
export const recipientStatusTones = defineStatusTones("WhatsAppRecipientStatus", {
  Pending: "neutral", Queued: "pending", Sent: "neutral", Uncertain: "warning", Delivered: "neutral", Read: "success", Replied: "success", Unsubscribed: "warning", Failed: "danger",
});

export const broadcastsPath = "/org/whatsapp/difusiones";
export const newBroadcastPath = `${broadcastsPath}/nueva`;
export const broadcastPath = (id: string) => `${broadcastsPath}/${encodeURIComponent(id)}`;
/** Duplicar (CC17): Nueva difusión con los datos de la original, que se lee por su id. */
export const duplicateSource = "desde";
export const duplicatePath = (id: string) => `${newBroadcastPath}?${duplicateSource}=${encodeURIComponent(id)}`;
export const contactPath = (id: string) => `/org/whatsapp/contactos/${encodeURIComponent(id)}`;

export function broadcastDateCell(broadcast: WhatsAppBroadcastResponse): ReactNode {
  return <DateText value={broadcastDate(broadcast)} kind="dateTime" />;
}

export function createBroadcastColumns(t: TFunction, identity: (broadcast: WhatsAppBroadcastResponse) => ReactNode,
  onPauseInfo: (broadcast: WhatsAppBroadcastResponse) => void): Column<WhatsAppBroadcastResponse>[] {
  return [
    { id: "name", sortable: true, header: t("whatsapp:broadcasts.columns.broadcast"), type: "custom", mobile: "primary", cell: identity },
    { id: "status", sortable: true, sortAs: "status", header: t("whatsapp:broadcasts.columns.status"), type: "custom", mobile: "status", className: "w-[28%]",
      cell: (broadcast) => <BroadcastStatusBadge broadcast={broadcast} tones={broadcastStatusTones} t={t} onPauseInfo={onPauseInfo} /> },
    { id: "date", sortable: true, sortAs: "date", header: t("whatsapp:broadcasts.columns.date"), type: "custom", className: "w-48", cell: broadcastDateCell },
  ];
}

/** H09 conserva los órdenes de la tabla anterior en el selector. */
export function broadcastSortColumns(columns: Column<WhatsAppBroadcastResponse>[], t: TFunction) {
  return [...columns,
    { id: "template", sortable: true, header: t("whatsapp:broadcasts.columns.template"), type: "text" as const },
    { id: "recipients", sortable: true, header: t("whatsapp:broadcasts.columns.contacts"), type: "integer" as const },
    { id: "delivered", sortable: true, header: t("whatsapp:broadcasts.columns.delivered"), type: "integer" as const },
    { id: "read", sortable: true, header: t("whatsapp:broadcasts.columns.read"), type: "integer" as const },
  ];
}

export function broadcastDetail(broadcast: WhatsAppBroadcastResponse, t: TFunction) {
  const results = broadcastResults(broadcast);
  return <DetailGrid layout="summary" items={[
    { key: "name", label: t("whatsapp:broadcasts.columns.broadcast"), value: broadcast.name },
    { key: "status", label: t("whatsapp:broadcasts.columns.status"), value: <BroadcastStatusBadge broadcast={broadcast} tones={broadcastStatusTones} t={t} /> },
    { key: "date", label: t("whatsapp:broadcasts.columns.date"), value: broadcastDateCell(broadcast) },
    { key: "template", label: t("whatsapp:broadcasts.columns.template"), value: broadcast.template.name },
    { key: "audience", label: t("whatsapp:broadcasts.columns.recipients"), value: audienceLabel(broadcast.audience, t) },
    { key: "recipients", label: t("whatsapp:broadcasts.columns.contacts"), value: <NumberText value={broadcast.recipients} /> },
    { key: "delivered", label: t("whatsapp:broadcasts.columns.delivered"), value: <NumberText value={results?.delivered} /> },
    { key: "read", label: t("whatsapp:broadcasts.columns.read"), value: <NumberText value={results?.read} /> },
    ...(broadcast.uncertain > 0 ? [{ key: "uncertain", label: t("whatsapp:broadcasts.counters.uncertain"), value: <NumberText value={broadcast.uncertain} /> }] : []),
  ]} />;
}

/** Tablero WA-Difusion-Resultados (base de la 12): el contacto y su número, cada uno en su columna. */
export function createRecipientColumns(t: TFunction, status: (recipient: WhatsAppRecipientResponse) => ReactNode): Column<WhatsAppRecipientResponse>[] {
  return [
    {
      id: "contact", sortable: true, header: t("whatsapp:broadcasts.recipients.columns.contact"), type: "custom", mobile: "primary", className: "w-[30%]",
      cell: (recipient) => <span className="font-medium text-[var(--t1)]">{recipient.contactName ?? <PhoneText value={recipient.displayNumber} />}</span>,
    },
    { id: "number", sortable: true, sortAs: "code", header: t("whatsapp:broadcasts.recipients.columns.number"), type: "custom", className: "w-[22%]", cell: (recipient) => <PhoneText value={recipient.displayNumber} /> },
    { id: "status", sortable: true, sortAs: "status", header: t("whatsapp:broadcasts.recipients.columns.status"), type: "custom", mobile: "status", cell: status },
    { id: "changedAtUtc", sortable: true, sortAs: "date", header: t("whatsapp:broadcasts.recipients.columns.changed"), type: "custom", className: "w-40", cell: (recipient) => <DateText value={recipient.changedAtUtc} kind="dateTime" /> },
  ];
}
