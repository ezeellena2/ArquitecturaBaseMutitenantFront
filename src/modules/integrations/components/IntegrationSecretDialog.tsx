import { useRef, useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { daysUntil } from "@/shared/time/serverClock";
import { mainSiteUrl } from "@/tenancy/publicSite";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateText } from "@/shared/ui/format/DateText";
import { CopyIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { toastError } from "@/shared/ui/sonner";
import type { IntegrationCredentialCreated } from "../api/credentials";

export function IntegrationSecretDialog({ credential, rotated = false, onClose, returnFocusTo }: {
  credential: IntegrationCredentialCreated;
  rotated?: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["integrations", "common"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const mounted = useMountedRef();
  const [copied, setCopied] = useState<string>();
  const copyButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const url = mainSiteUrl("/mcp");
  const header = `Authorization: Bearer ${credential.secret}`;
  const routeTitle = rotated ? "secret.rotatedTitle" : phone ? "secret.createdTitlePhone" : "secret.createdTitle";
  const notice = t(rotated ? "secret.rotatedNotice" : "secret.createdNotice");
  const expires = <><DateText value={credential.expiresAtUtc} />{t("secret.inDays", countOf(format, daysUntil(credential.expiresAtUtc)))}</>;
  async function copy(value: string, confirmation: string) {
    const ok = await copyToClipboard(value);
    if (!mounted.current) return;
    if (ok) setCopied(confirmation);
    else toastError(t("common:states.error"));
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent showCloseButton={false} className="md:max-w-[50rem]" onCloseAutoFocus={restoreFocus}
      onOpenAutoFocus={(event) => { event.preventDefault(); copyButton.current?.focus(); }}>
      <DialogHeader><DialogTitle>{t(routeTitle, { name: credential.name })}</DialogTitle></DialogHeader>
      <DialogBody>
        <DialogDescription className="sr-only">{notice}</DialogDescription>
        <Banner tone="warning">{notice}</Banner>
        <CopyableValue label={t("columns.secret")} value={credential.secret} copyLabel={t("secret.copy")} buttonRef={copyButton}
          onCopy={() => { void copy(credential.secret, t("secret.copied")); }} />
        <CopyableValue label={t("secret.url")} value={url} copyLabel={t("secret.copy")} accessibleLabel={t("secret.copyUrl")}
          help={t("secret.urlHelp")} onCopy={() => { void copy(url, t("secret.urlCopied")); }} />
        <CopyableValue label={t("secret.header")} value={header} copyLabel={t("secret.copy")} accessibleLabel={t("secret.copyHeader")}
          help={t("secret.headerHelp")} onCopy={() => { void copy(header, t("secret.headerCopied")); }} />
        {copied ? <p role="status">{copied}</p> : null}
        <DetailGrid phone={phone} items={[
          ...(!phone ? [{ key: "name", label: t("form.integration"), value: credential.name }] : []),
          { key: "expires", label: t("columns.expires"), value: expires },
        ]} />
      </DialogBody>
      <DialogFooter><Button type="button" onClick={onClose}>{t("common:actions.done")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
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
