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

// LC2 · El pedido se identifica por cuenta, fecha y estado. Los métodos quedan en la consulta.
export function recoveryList(t: TFunction, open: (row: Recovery, trigger: HTMLButtonElement) => void, actions: (row: Recovery) => ReactNode) {
  const identity = (row: Recovery, phone = false) => <CompactIdentity id={row.id}
    leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--marca-t)] text-[var(--marca-tx)]"><KeyRound className="size-4" /></span>}
    title={row.accountId ? row.accountName || <EmptyValue /> : t("platformRecoveries:noAccount")}
    status={phone ? <StatusBadge tones={recoveryStatusTones} value={row.status} /> : undefined}
    onOpen={(trigger) => open(row, trigger)} />;
  const columns: Column<Recovery>[] = [
    { id: "accountName", sortable: true, header: t("platformRecoveries:columns.account"), type: "custom", mobile: "primary", className: "py-0", cell: (row) => identity(row) },
    { id: "createdAtUtc", sortable: true, header: t("platformRecoveries:columns.createdAt"), type: "dateTime", className: "w-44", value: (row) => row.createdAtUtc },
    { id: "status", sortable: true, header: t("platformRecoveries:columns.status"), type: "status", tones: recoveryStatusTones, value: (row) => row.status, mobile: "status" },
    { id: "actions", header: t("platformRecoveries:columns.actions"), type: "actions", cell: actions },
  ];
  const mobileRow = (row: Recovery) => <CompactPhoneRow identity={identity(row, true)} summary={<DateText value={row.createdAtUtc} kind="dateTime" />} trailing={actions(row)} />;
  return { columns, mobileRow };
}
