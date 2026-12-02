import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { ListCard } from "@/shared/ui/app/ListRow";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import type { Column } from "@/shared/ui/DataTable";
import { PhoneText } from "@/shared/ui/format/PhoneText";
import type { WhatsAppNumberResponse } from "../api/types";
import { NumberStatus } from "./components/NumberStatus";
import { NumberUsage } from "./components/NumberUsage";
import { QualityBadge } from "./components/QualityBadge";

/** «Atiende a»: la empresa o toda la organización. */
export const numberCompany = (number: WhatsAppNumberResponse, t: TFunction): string => number.company?.name ?? t("whatsapp:numbers.wholeOrganization");

/// Tablero WA-Admin (base de la 12 + v190): Número, Nombre verificado, Atiende a, Estado, Calidad, Este mes y el ⋮.
export function createNumberColumns(t: TFunction, onInfo: (number: WhatsAppNumberResponse) => void,
  onLowQuality: (number: WhatsAppNumberResponse) => void,
  actions: (number: WhatsAppNumberResponse) => ReactNode): Column<WhatsAppNumberResponse>[] {
  return [
    { id: "number", header: t("whatsapp:numbers.columns.number"), type: "custom", mobile: "primary", className: "w-[16%]",
      cell: (number) => <PhoneText value={number.displayNumber} className="font-medium text-[var(--t1)]" /> },
    { id: "verifiedName", header: t("whatsapp:numbers.columns.verifiedName"), type: "text", value: (number) => number.verifiedName },
    { id: "company", header: t("whatsapp:numbers.columns.company"), type: "text", value: (number) => numberCompany(number, t) },
    { id: "status", header: t("whatsapp:numbers.columns.status"), type: "custom", mobile: "status", className: "w-[20%]",
      cell: (number) => <NumberStatus number={number} onInfo={onInfo} /> },
    { id: "quality", header: t("whatsapp:numbers.columns.quality"), type: "custom", className: "w-[13%]",
      cell: (number) => <QualityBadge number={number} onLowInfo={onLowQuality} /> },
    { id: "month", header: t("whatsapp:numbers.columns.month"), type: "custom", className: "w-[18%]", cell: (number) => <NumberUsage number={number} /> },
    { id: "actions", header: t("whatsapp:numbers.columns.actions"), type: "actions", cell: actions },
  ];
}

/// M-Filas-Base2 (M-WA-Admin v190): una tarjeta con el estado, la calidad, a quién atiende, el nombre verificado y lo de
/// este mes, cada dato con su nombre en el orden del tablero.
export function numberPhoneRow(number: WhatsAppNumberResponse, t: TFunction, onInfo: (number: WhatsAppNumberResponse) => void,
  onLowQuality: (number: WhatsAppNumberResponse) => void, trailing: ReactNode): ReactNode {
  return <ListCard key={number.id} title={<PhoneText value={number.displayNumber} />} fields={[
    { label: t("whatsapp:numbers.columns.status"), value: <NumberStatus number={number} onInfo={onInfo} /> },
    { label: t("whatsapp:numbers.columns.quality"), value: <QualityBadge number={number} onLowInfo={onLowQuality} /> },
    { label: t("whatsapp:numbers.columns.company"), value: numberCompany(number, t) },
    { label: t("whatsapp:numbers.columns.verifiedName"), value: number.verifiedName ?? <EmptyValue /> },
    { label: t("whatsapp:numbers.columns.month"), value: number.status === "Disconnected" ? <EmptyValue /> : <NumberUsage number={number} /> },
  ]} trailing={trailing} />;
}
