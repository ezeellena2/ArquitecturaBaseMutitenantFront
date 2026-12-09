import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ListCard } from "@/shared/ui/app/ListRow";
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
    { id: "status", type: "status", header: t("columns.status"), value: (row) => row.status, tones: integrationStatusTones },
    { id: "expiresAtUtc", type: "date", header: t("columns.expires"), value: expiration },
    { id: "lastUsedAtUtc", type: "custom", header: t("columns.lastUsed"), cell: lastUse },
  ];
  if (actions) columns.push({ id: "actions", type: "actions", header: t("columns.actions"), cell: actions });
  return <DataTable columns={columns} rows={rows} rowKey={(row) => row.id}
    isLoading={loading} error={error} failure={failure} onRetry={onRetry} emptyTitle={t("empty")}
    mobileRow={(row) => <ListCard title={row.name} to={open?.(row)} trailing={actions?.(row)} fields={[
      { label: t("columns.status"), value: <StatusBadge tones={integrationStatusTones} value={row.status} /> },
      { label: t("columns.expires"), value: <DateText value={expiration(row)} /> },
      { label: t("columns.secret"), value: masked(row) },
      { label: t("columns.roles"), value: rolesText(row) },
      { label: t("columns.lastUsed"), value: lastUse(row) },
    ]} />} />;
}
