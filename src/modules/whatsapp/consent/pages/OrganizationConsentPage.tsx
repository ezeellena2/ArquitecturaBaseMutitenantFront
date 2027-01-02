/** Permitir el Asistente por WhatsApp desde Empresa (IA-CtxCuenta, «Permitirlo»): desde el enlace o desde Mi cuenta. */
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { accountPagePaths } from "@/shared/api/accountContract";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useBreadcrumbLeaf, useBreadcrumbTrail } from "@/shared/hooks/useBreadcrumbLeaf";
import type { ModuleContentProps } from "@/shared/modules/types";
import { WhatsAppIcon } from "@/shared/ui/icons";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { activeOrganization, homeOf } from "@/tenancy/access";
import { ownConsentQuery, updateOwnConsent, type OwnConsent, type OwnConsentPhone } from "../api";
import { choosePhone, isOpen } from "../choosePhone";
import { ConsentRequest } from "../components/ConsentRequest";
import { noticeVersion } from "../notice";
import { withConsentOutcome } from "../outcome";
import { phoneParam } from "../paths";
import { useConsentUpdate } from "../useConsentUpdate";

const account = accountPagePaths.account;

export function OrganizationConsentPage({ me }: ModuleContentProps) {
  const { t } = useTranslation(["whatsapp", "account", "common"]);
  const [params] = useSearchParams();
  const consent = useQuery({ ...ownConsentQuery(me.activeTenantId ?? ""), meta: { silent: true, blocksView: true } });
  const title = t("consent.title");
  const back = { to: account, label: t("consent.backToAccount") };
  useBreadcrumbTrail([{ label: t("account:title"), to: account }]);
  useBreadcrumbLeaf(title);
  const { data } = consent;
  // Un módulo que se apagó con la sesión abierta responde 404, como si la pantalla no existiera.
  if (isNotFoundError(consent.error)) return <NotFoundPage homePath={homeOf("business")} />;
  if (!data) return consent.isError ? <LoadErrorPage back={back} screen={title} onRetry={() => { void consent.refetch(); }} />
    : <Page title={title} backTo={back}><p role="status">{t("common:states.loading")}</p></Page>;
  if (!data.enabled) return <NotFoundPage homePath={homeOf("business")} />;
  const requested = params.get(phoneParam);
  return <PhoneConsent key={requested} me={me} data={data} requested={requested} title={title} back={back} />;
}

function PhoneConsent({ me, data, requested, title, back }: {
  me: ModuleContentProps["me"]; data: OwnConsent; requested: string | null; title: string; back: { to: string; label: string };
}) {
  const { t } = useTranslation("whatsapp");
  const navigate = useNavigate();
  const allow = useConsentUpdate(ownConsentQuery(me.activeTenantId ?? "").queryKey, (phone: OwnConsentPhone) =>
    updateOwnConsent({ phoneId: phone.id, allowed: true, noticeVersion }));
  // Se elige una vez: una lectura nueva no puede cambiar de teléfono mientras se lee el aviso.
  const [chosenId] = useState(() => choosePhone(data.phones, requested)?.id);
  // Mientras responde, el teléfono que se mandó: el guardado ya lo trae permitido antes de salir de la pantalla.
  const phone = allow.pending ?? data.phones.find((candidate) => candidate.id === chosenId && isOpen(candidate));
  // Ya permitido, sin teléfono o para permitir desde Personal: lo dice la caja de Mi cuenta.
  if (!phone) return allow.isDone ? null : <Navigate to={account} replace />;
  const organization = activeOrganization(me)?.name ?? "";
  return <Page title={title} backTo={back} phoneBody="gray" cover={{ leading: <WhatsAppIcon className="size-5" /> }}
    summary={t("consent.summary", { organization, ending: phone.ending })}>
    <ConsentRequest organization={organization} cutIn="account" notNow={account} error={allow.error} pending={allow.pending !== undefined}
      currentNotice={data.noticeVersion}
      onAllow={() => allow.submit(phone, () => {
        void navigate(account, { replace: true, state: withConsentOutcome({ kind: "allowed", pendingAtUtc: phone.pendingQuestionAtUtc ?? null }) });
      })} />
  </Page>;
}
