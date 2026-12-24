import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { daysUntil } from "@/shared/time/serverClock";
import { Banner } from "@/shared/ui/Banner";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import type { IntegrationCredentialDetail, IntegrationCredentialRow } from "../api/credentials";
import { credentialRolesText } from "../lib/credentialRoles";
import { integrationStatus, integrationStatusTones } from "../lib/tones";

/** Qué pasa con una credencial vencida, por vencer o dada de baja, y qué hacer. */
export function IntegrationStatusNotice({ credential }: { credential: IntegrationCredentialRow }) {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  const status = integrationStatus(credential);
  if (status === "active" || format.isLoading) return null;
  return <Banner tone={status === "revoked" ? "info" : "warning"}>
    {status === "revoked" ? t("metadata.revokedHelp")
      : status === "expired" ? t("metadata.expiredWithDate", { date: format.formatDate(credential.expiresAtUtc) })
        : t("metadata.expiringWithDate", { ...countOf(format, daysUntil(credential.expiresAtUtc)), date: format.formatDate(credential.expiresAtUtc) })}
  </Banner>;
}

/** Los datos de acceso, iguales en la consulta rápida y en la ficha. La página del listado no trae todos. */
export function IntegrationAccessGrid({ credential, omitRoles }: { credential: IntegrationCredentialRow | IntegrationCredentialDetail; omitRoles?: boolean }) {
  const { t } = useTranslation("integrations");
  const detail = "createdBy" in credential ? credential : undefined;
  return <DetailGrid layout="summary" className="border-t-0" items={[
    ...(omitRoles ? [] : [{ key: "roles", label: t("columns.roles"), value: credentialRolesText(credential.roles, t) }]),
    ...(detail?.description && !omitRoles ? [{ key: "description", label: t("form.description"), value: detail.description }] : []),
    { key: "secret", label: t("columns.secret"), value: `…${credential.last4}` },
    { key: "expires", label: t("columns.expires"), value: <DateText value={credential.status === "revoked" ? null : credential.expiresAtUtc} /> },
    { key: "lastUsed", label: t("columns.lastUsed"), value: credential.lastUsedAtUtc ? <DateText value={credential.lastUsedAtUtc} kind="dateTime" /> : t("neverUsed") },
    ...(detail ? [
      { key: "creator", label: t("metadata.creator"), value: detail.createdBy.name },
      { key: "created", label: t("metadata.created"), value: <DateText value={detail.createdAtUtc} kind="dateTime" /> },
    ] : []),
    ...(detail?.revokedAtUtc ? [{ key: "revoked", label: t("metadata.revoked"), value: <DateText value={detail.revokedAtUtc} kind="dateTime" /> }] : []),
  ]} />;
}

export function IntegrationSummary({ credential }: { credential: IntegrationCredentialRow | IntegrationCredentialDetail }) {
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <p className="font-semibold wrap-anywhere">{credential.name}</p>
      <StatusBadge tones={integrationStatusTones} value={integrationStatus(credential)} />
    </div>
    <IntegrationStatusNotice credential={credential} />
    <IntegrationAccessGrid credential={credential} />
  </>;
}
