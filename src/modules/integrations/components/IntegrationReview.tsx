import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { utcAfterDays } from "@/shared/time/serverClock";
import { Banner } from "@/shared/ui/Banner";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { Section } from "@/shared/ui/Section";
import type { CredentialFormValues } from "../lib/credentialForm";
import { credentialRolesByScope } from "../lib/credentialRoles";

export function IntegrationReview({ values }: { values: CredentialFormValues }) {
  const { t } = useTranslation("integrations");
  const format = useFormat();
  return <Section title={t("review.title")} headingIcon={<ShieldCheck className="size-4" />}>
    <div className="flex flex-col gap-3 px-4 pt-1 pb-4 md:px-5">
      <DetailGrid layout="summary" className="border-t-0" items={[
        { key: "name", label: t("review.system"), value: values.name },
        { key: "purpose", label: t("review.purpose"), value: values.description || <EmptyValue /> },
        ...credentialRolesByScope(values.roles).map(({ companyId, company, names }) => ({
          key: companyId ?? "organization", label: company ? t("review.companyRoles", { company }) : t("form.organizationRoles"), value: names.join(", "),
        })),
        { key: "expires", label: t("form.expiration"), value: <>{t("form.days", { days: format.formatInteger(values.expiresInDays) })}{" · "}<DateText value={utcAfterDays(values.expiresInDays)} /></> },
      ]} />
      <Banner>{t("review.notice")}</Banner>
    </div>
  </Section>;
}
