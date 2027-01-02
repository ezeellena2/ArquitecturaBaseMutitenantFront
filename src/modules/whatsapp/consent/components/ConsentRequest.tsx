/** Lo que se lee antes de permitirlo (IA-CtxCanal, «Permitir en la app»): qué habilita, el riesgo, el aviso de IA y los dos botones. */
import { Check, Sparkles } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Section } from "@/shared/ui/Section";
import { Surface } from "@/shared/ui/Surface";
import { consentErrorMessage, isNoticeChanged } from "../errors";
import { noticeVersion } from "../notice";

export function ConsentRequest({ organization, cutIn, pending, currentNotice, error, onAllow, notNow }: {
  organization: string;
  /** Dónde se corta después: en Mi cuenta, desde Empresa, o en esta misma pantalla, desde Personal. */
  cutIn: "account" | "here";
  pending: boolean;
  /** La versión del aviso que pide el servidor: si no es la de este texto, no se puede aceptar sin recargar. */
  currentNotice: string | null | undefined;
  error: unknown;
  onAllow: () => void;
  notNow: string;
}) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const noticeId = useId();
  const outdated = currentNotice !== noticeVersion || isNoticeChanged(error);
  const abilities = [
    ["ask", t("consent.abilities.ask"), t("consent.abilities.askDetail", { organization })],
    ["changes", t("consent.abilities.changes"), t("consent.abilities.changesDetail")],
    ["cut", t("consent.abilities.cut"), t(cutIn === "account" ? "consent.abilities.cutInAccount" : "consent.abilities.cutHere")],
  ] as const;
  return <div className="flex flex-col gap-3.5 max-md:m-3">
    <Section title={t("consent.abilities.title")} headingIcon={<Sparkles className="size-4" />}>
      <ul>
        {abilities.map(([key, title, detail]) => <li key={key} className="flex items-start gap-3 border-b border-[var(--borde)] px-4 py-3 last:border-b-0 md:px-5">
          <Check aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-[var(--marca-tx)]" />
          <div className="min-w-0 wrap-anywhere">
            <p className="text-[0.875rem] font-semibold text-[var(--t1)]">{title}</p>
            <p className="text-[0.8125rem] text-[var(--t2)]">{detail}</p>
          </div>
        </li>)}
      </ul>
    </Section>
    <Surface className="flex flex-col gap-3.5 rounded-2xl p-4 md:px-5">
      <p id={noticeId} className="text-[0.875rem] text-[var(--t1)]">
        {t("consent.notice")}{" "}
        <Link to="/privacidad" target="_blank" rel="noopener" className="font-semibold text-[var(--marca-tx)] hover:underline">{t("consent.privacy")}</Link>
        <span className="mt-1.5 block text-[0.8125rem] text-[var(--t2)]">{t("consent.noticeScope")}</span>
      </p>
      <div className="flex flex-wrap gap-2.5 max-md:[&>*]:h-11">
        <Button type="button" aria-describedby={noticeId} pending={pending} pendingLabel={t("consent.allowing")} disabled={outdated} onClick={onAllow}>{t("consent.allow")}</Button>
        <Button asChild variant="outline"><Link to={notNow}>{t("consent.notNow")}</Link></Button>
      </div>
      {outdated ? <Banner tone="warning" action={<Button type="button" variant="link" onClick={() => window.location.reload()}>{t("errors:reload")}</Button>}>{t("consent.noticeChanged")}</Banner>
        : <Banner tone="danger">{consentErrorMessage(error, t)}</Banner>}
    </Surface>
  </div>;
}
