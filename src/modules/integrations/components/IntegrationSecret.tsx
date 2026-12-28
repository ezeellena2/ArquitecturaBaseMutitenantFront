import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { daysUntil } from "@/shared/time/serverClock";
import { mainSiteUrl } from "@/tenancy/publicSite";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { CopyIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { toastError } from "@/shared/ui/sonner";
import type { IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationProbe } from "./IntegrationProbe";

/** La entrega única, igual en el último paso del alta y en el diálogo. El secreto lo guarda solo quien la muestra. */
export function IntegrationSecret({ credential, rotated = false, copyRef, platform = false }: {
  platform?: boolean;
  credential: IntegrationCredentialCreated;
  rotated?: boolean;
  copyRef: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const format = useFormat();
  const mounted = useMountedRef();
  const [copied, setCopied] = useState<string>();
  const url = mainSiteUrl("/mcp");
  const header = `Authorization: Bearer ${credential.secret}`;
  async function copy(value: string, confirmation: string) {
    const ok = await copyToClipboard(value);
    if (!mounted.current) return;
    if (ok) setCopied(confirmation);
    else toastError(t("common:states.error"));
  }
  return <>
    <Banner tone="warning">{t(rotated ? "secret.rotatedNotice" : "secret.createdNotice")}</Banner>
    <CopyableValue label={t("columns.secret")} value={credential.secret} copyLabel={t("secret.copy")} buttonRef={copyRef}
      onCopy={() => { void copy(credential.secret, t("secret.copied")); }} />
    <CopyableValue label={t("secret.url")} value={url} copyLabel={t("secret.copy")} accessibleLabel={t("secret.copyUrl")}
      help={t("secret.urlHelp")} onCopy={() => { void copy(url, t("secret.urlCopied")); }} />
    <CopyableValue label={t("secret.header")} value={header} copyLabel={t("secret.copy")} accessibleLabel={t("secret.copyHeader")}
      help={t("secret.headerHelp")} onCopy={() => { void copy(header, t("secret.headerCopied")); }} />
    {copied ? <p role="status">{copied}</p> : null}
    {!platform ? <IntegrationProbe secret={credential.secret} /> : null}
    <DetailGrid layout="summary" items={[
      { key: "name", label: t("form.integration"), value: credential.name },
      { key: "expires", label: t("columns.expires"), value: <><DateText value={credential.expiresAtUtc} />{t("secret.inDays", countOf(format, daysUntil(credential.expiresAtUtc)))}</> },
    ]} />
  </>;
}

function CopyableValue({ label, value, copyLabel, accessibleLabel, help, buttonRef, onCopy }: {
  label: string;
  value: string;
  copyLabel: string;
  accessibleLabel?: string;
  help?: string;
  buttonRef?: Ref<HTMLButtonElement>;
  onCopy: () => void;
}) {
  const title: ReactNode = <span className="inline-flex items-center gap-1 font-semibold text-[var(--t2)]">
    {label}{help ? <InfoTip title={label} text={help} /> : null}
  </span>;
  return <div className="space-y-1.5">
    {title}
    <div className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--borde)] bg-[var(--s2)] p-3 md:flex-row md:items-center md:justify-between md:p-2">
      <code className="min-w-0 [overflow-wrap:anywhere]">{value}</code>
      <Button ref={buttonRef} size="sm" variant="outline" type="button" className="shrink-0 max-md:h-11 max-md:w-full"
        aria-label={accessibleLabel} onClick={onCopy}><CopyIcon />{copyLabel}</Button>
    </div>
  </div>;
}
