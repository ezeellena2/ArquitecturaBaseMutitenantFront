import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { KeyRound } from "lucide-react";
import type { PlatformRecoveryResponse } from "@/shared/api/types";
import { recoveryStatusTones } from "@/shared/format/statusTones";
export { recoveryStatusTones } from "@/shared/format/statusTones";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import type { Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";

type Recovery = PlatformRecoveryResponse;
type OpenDetail = (row: Recovery, trigger: HTMLButtonElement) => void;

// LC2 · El pedido se identifica por cuenta, fecha y estado. Los métodos quedan en la consulta.
function identity(row: Recovery, t: TFunction, open: OpenDetail, phone = false) {
  return <CompactIdentity id={row.id}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><KeyRound className="size-4" /></span>}
    title={row.accountId ? row.accountName || <EmptyValue /> : t("platformRecoveries:noAccount")}
    status={phone ? <StatusBadge tones={recoveryStatusTones} value={row.status} /> : undefined}
    onOpen={(trigger) => open(row, trigger)} />;
}

export function recoveryPhoneRow(row: Recovery, t: TFunction, open: OpenDetail, trailing: ReactNode) {
  // Con las cifras del mismo ancho, a 320 bajan todas las fechas; si no, una con varios unos quedaba al lado del nombre.
  return <CompactPhoneRow identity={identity(row, t, open, true)} summary={<DateText value={row.createdAtUtc} kind="dateTime" className="max-[22.5rem]:tabular-nums" />} trailing={trailing} />;
}

export function createRecoveryColumns(t: TFunction, open: OpenDetail, actions: (row: Recovery) => ReactNode): Column<Recovery>[] {
  return [
    { id: "accountName", sortable: true, header: t("platformRecoveries:columns.account"), type: "custom", mobile: "primary", className: "py-0", cell: (row) => identity(row, t, open) },
    { id: "createdAtUtc", sortable: true, header: t("platformRecoveries:columns.createdAt"), type: "dateTime", className: "w-44", value: (row) => row.createdAtUtc },
    { id: "status", sortable: true, header: t("platformRecoveries:columns.status"), type: "status", tones: recoveryStatusTones, value: (row) => row.status, mobile: "status" },
    { id: "actions", header: t("platformRecoveries:columns.actions"), type: "actions", cell: actions },
  ];
}
