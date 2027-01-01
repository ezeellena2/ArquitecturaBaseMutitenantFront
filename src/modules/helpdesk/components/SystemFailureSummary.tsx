/** V3F-Sistema. Resumen de solo lectura para la organización, sin datos técnicos de Plataforma. */
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { Section } from "@/shared/ui/Section";
import { readAllAccess } from "../access";
import type { HelpdeskRequestStatus } from "../api/types";
import { RequestStatus } from "./RequestLabels";

interface Props {
  view: "own" | "all";
  summary: {
    accountId: string;
    organizationId: string;
    reference: string;
    occurredAtUtc: string;
    status: HelpdeskRequestStatus;
  };
}

export function SystemFailureSummary({ view, summary }: Props) {
  const { t } = useTranslation("helpdeskRequests");
  const { phone } = useAppChrome();
  const { data: me, isSuccess } = useCurrentUser();
  if (!isSuccess || view !== "all" || readAllAccess(me) !== "allowed"
    || me.id !== summary.accountId || me.activeTenantId !== summary.organizationId) return null;
  const organization = me.organizations.find(item => item.id === me.activeTenantId);
  if (!organization) return null;

  return <Section title={t("systemFailure.report", { organization: organization.name })}>
    <DetailGrid flush phone={phone} items={[
      { key: "reference", label: t("systemFailure.reference"), value: summary.reference },
      { key: "date", label: t("date"), value: <DateText kind="dateTime" value={summary.occurredAtUtc} /> },
      { key: "state", label: t("state"), value: <RequestStatus status={summary.status} /> },
      { key: "summary", label: t("systemFailure.summary"), value: t("systemFailure.message") },
    ]} />
  </Section>;
}
