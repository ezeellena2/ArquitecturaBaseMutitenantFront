import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { daysUntil } from "@/shared/time/serverClock";
import { InfoTip } from "@/shared/ui/InfoTip";
import { IntegrationStackedRow } from "./IntegrationStackedRow";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import type { IntegrationCredentialRow } from "../api/credentials";

import { integrationStatusTones } from "../lib/tones";

export function IntegrationList({ rows, actions, open, loading, error, failure, onRetry }: {
  rows: readonly IntegrationCredentialRow[];
  actions?: (row: IntegrationCredentialRow) => ReactNode;
  open?: (row: IntegrationCredentialRow) => string;
  loading?: boolean;
  error?: string;
  failure?: unknown;
  onRetry?: () => void;
}) {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  function status(row: IntegrationCredentialRow) {
    const days = daysUntil(row.expiresAtUtc);
    const help = row.status === "expired" ? t("metadata.expiredWithDate", { date: format.formatDateTime(row.expiresAtUtc) })
      : row.status === "revoked" ? t("metadata.revokedHelp")
      : days <= 7 ? t("metadata.expiringWithDate", { ...countOf(format, days), date: format.formatDate(row.expiresAtUtc) }) : undefined;
    return <span className="inline-flex items-center gap-1">
      <StatusBadge tones={integrationStatusTones} value={row.status} />
      {help ? <InfoTip standalone title={t("columns.status")} text={help} className="z-10" /> : null}
    </span>;
  }
  const rolesText = (row: IntegrationCredentialRow) => row.roles.map(({ roleName, companyName }) => companyName
    ? t("roleInCompany", { role: roleName, company: companyName }) : roleName).join(", ") || t("form.noRoles");
  const masked = (row: IntegrationCredentialRow) => `…${row.last4}`;
  const expiration = (row: IntegrationCredentialRow) => row.status === "revoked" ? null : row.expiresAtUtc;
  const lastUse = (row: IntegrationCredentialRow) => row.lastUsedAtUtc ? <DateText value={row.lastUsedAtUtc} kind="dateTime" /> : t("neverUsed");
  const columns: Column<IntegrationCredentialRow>[] = [
    { id: "name", type: "custom", mobile: "primary", header: t("columns.name"), cell: (row) => open
      ? <Link className="font-semibold hover:underline" to={open(row)}>{row.name}</Link> : row.name },
    { id: "roles", type: "text", header: t("columns.roles"), value: rolesText },
    { id: "last4", type: "text", header: t("columns.secret"), value: masked },
    { id: "status", type: "custom", header: t("columns.status"), cell: status },
    { id: "expiresAtUtc", type: "date", header: t("columns.expires"), value: expiration },
    { id: "lastUsedAtUtc", type: "custom", header: t("columns.lastUsed"), cell: lastUse },
  ];
  if (actions) columns.push({ id: "actions", type: "actions", header: t("columns.actions"), cell: actions });
  return <DataTable columns={columns} rows={rows} rowKey={(row) => row.id}
    isLoading={loading} error={error} failure={failure} onRetry={onRetry} emptyTitle={t("empty")}
    mobileRow={(row) => <IntegrationStackedRow title={row.name} to={open?.(row)} actions={actions?.(row)} fields={[
      { label: t("columns.status"), value: status(row) },
      { label: t("columns.expires"), value: <DateText value={expiration(row)} />, compact: true },
      { label: t("columns.secret"), value: masked(row), compact: true },
      { label: t("columns.roles"), value: rolesText(row) },
      { label: t("columns.lastUsed"), value: lastUse(row) },
    ]} />} />;
}
