/** Permitir o cortar el Asistente por WhatsApp en un chat de «Mensajes» (IA-CtxCanal, «Permitir en la app»), desde Personal. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useSearchParams } from "react-router";
import { accountPagePaths } from "@/shared/api/accountContract";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { WhatsAppIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { Section } from "@/shared/ui/Section";
import { homeOf } from "@/tenancy/access";
import { LinkChatDialog } from "../../personal/components/LinkChatDialog";
import { personalConsentQuery, personalConsentRoot, updatePersonalConsent } from "../api";
import { AllowedPhoneRow } from "../components/AllowedPhoneRow";
import { ConsentRequest } from "../components/ConsentRequest";
import { ConsentRow } from "../components/ConsentRow";
import { consentErrorMessage } from "../errors";
import { noticeVersion } from "../notice";
import { outcomeMessage, type ConsentOutcome } from "../outcome";
import { chatParam } from "../paths";
import { useConsentUpdate } from "../useConsentUpdate";
import { useDecisionFocus } from "../useDecisionFocus";

const messages = "/mensajes";

export function PersonalConsentPage() {
  const [params] = useSearchParams();
  const linkId = params.get(chatParam);
  // Sin un chat se llega desde Empresa, a vincularlo: eso se hace en «Chat de WhatsApp» de Mi cuenta.
  return linkId ? <PersonalConsent key={linkId} linkId={linkId} /> : <Navigate to={accountPagePaths.account} replace />;
}

function PersonalConsent({ linkId }: { linkId: string }) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const query = personalConsentQuery(linkId);
  const consent = useQuery({ ...query, meta: { silent: true, blocksView: true } });
  const update = useConsentUpdate(query.queryKey, (request: { allowed: boolean; noticeVersion?: string | null }) => updatePersonalConsent(linkId, request));
  const [outcome, setOutcome] = useState<ConsentOutcome | null>(null);
  const [linking, setLinking] = useState<{ trigger: HTMLElement } | null>(null);
  const { box, nextRef, moveFocus } = useDecisionFocus();
  const title = t("consent.title");
  const back = { to: messages, label: t("personal.back") };
  const { data } = consent;
  useBreadcrumbLeaf(data?.organizationName);
  // El chat es de otra cuenta, de clientes o ya no existe: la misma respuesta para los tres.
  if (isNotFoundError(consent.error)) return <NotFoundPage homePath={homeOf("consumer")} back={back} />;
  if (!data) return consent.isError ? <LoadErrorPage back={back} screen={title} onRetry={() => { void consent.refetch(); }} />
    : <Page title={title} backTo={back}><p role="status">{t("common:states.loading")}</p></Page>;
  const { organizationName: organization, ending, allowedAtUtc } = data;
  // Apagado no se ofrece; lo que ya estaba permitido se sigue pudiendo cortar, y lo recién cortado se dice.
  if (!data.enabled && !allowedAtUtc && !outcome) return <NotFoundPage homePath={homeOf("consumer")} back={back} />;

  const frame = { title, backTo: back, phoneBody: "gray" as const, cover: { leading: <WhatsAppIcon className="size-5" /> },
    summary: ending ? t("consent.summary", { organization, ending }) : organization };
  function decide(request: { allowed: boolean; noticeVersion?: string | null }, decided: ConsentOutcome) {
    update.submit(request, () => {
      setOutcome(decided);
      // El permiso es del teléfono: vale para sus otros chats con la misma organización.
      void client.invalidateQueries({ queryKey: personalConsentRoot, predicate: ({ queryKey }) => queryKey.at(-1) !== linkId });
    }, moveFocus);
  }
  const failure = consentErrorMessage(update.error, t);
  const done = failure ? "" : outcomeMessage(outcome, organization, t, format);
  return <Page {...frame}>
    <div ref={box} tabIndex={-1} role="group" aria-label={title} className="rounded-2xl">
      {data.enabled && data.linked && !allowedAtUtc && !outcome ? <ConsentRequest organization={organization} cutIn="here" notNow={messages} error={update.error} pending={update.pending !== undefined}
        currentNotice={data.noticeVersion}
        onAllow={() => decide({ allowed: true, noticeVersion }, { kind: "allowed", pendingAtUtc: data.pendingQuestionAtUtc ?? null })} />
      : <div className="max-md:m-3">
        <Section title={title} headingIcon={<Sparkles className="size-4" />} meta={organization}>
          {allowedAtUtc ? <AllowedPhoneRow ending={ending ?? ""} allowedAtUtc={allowedAtUtc} offered={data.enabled} pending={update.pending !== undefined} disabled={false}
            onCut={() => decide({ allowed: false }, { kind: "cut" })} />
            : data.linked ? <ConsentRow title={t("consent.phone.off")} detail={t("consent.phone.offDetail", { organization })}>
              {data.enabled ? <Button ref={nextRef} type="button" variant="outline" size="sm" onClick={() => { setOutcome(null); moveFocus(); }}>{t("consent.allow")}</Button> : null}
            </ConsentRow>
            : <ConsentRow title={t("consent.unlinked")} detail={t("consent.unlinkedDetail", { organization })}>
              <Button type="button" variant="outline" size="sm" onClick={(event) => setLinking({ trigger: event.currentTarget })}>{t("consent.link")}</Button>
            </ConsentRow>}
          {failure || done ? <div className="border-t border-[var(--borde)] p-3"><Banner tone={failure ? "danger" : "success"}>{failure || done}</Banner></div> : null}
        </Section>
      </div>}
    </div>
    {linking ? <LinkChatDialog linkId={linkId} organization={organization} returnFocusTo={linking.trigger} onClose={() => setLinking(null)} /> : null}
  </Page>;
}
