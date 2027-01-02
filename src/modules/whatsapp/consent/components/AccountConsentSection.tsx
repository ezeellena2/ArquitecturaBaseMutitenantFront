/** «Tu Asistente por WhatsApp» en Mi cuenta, desde Empresa (IA-CtxCuenta): un renglón por teléfono, para permitirlo o cortarlo. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { accountMethodsQueryKey } from "@/shared/account/api/loginMethods";
import { useHasLoginChannel } from "@/shared/account/useLoginChannels";
import { apiErrorMessage, isNotFoundError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import type { ModuleContentProps } from "@/shared/modules/types";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { Section } from "@/shared/ui/Section";
import { activeOrganization } from "@/tenancy/access";
import { requestProfileSwitch } from "@/tenancy/profileSwitchGuard";
import { useSwitchAccess } from "@/tenancy/useSwitchAccess";
import { ownConsentQuery, updateOwnConsent, type OwnConsentPhone } from "../api";
import { consentErrorMessage } from "../errors";
import { outcomeMessage, takeConsentOutcome } from "../outcome";
import { organizationConsentPath, personalConsentPath } from "../paths";
import { useConsentUpdate } from "../useConsentUpdate";
import { useDecisionFocus } from "../useDecisionFocus";
import { AllowedPhoneRow } from "./AllowedPhoneRow";
import { ConsentLoadError } from "./ConsentLoadError";
import { ConsentRow } from "./ConsentRow";

export function AccountConsentSection({ me }: ModuleContentProps) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const canAddWhatsApp = useHasLoginChannel("whatsapp");
  const query = ownConsentQuery(me.activeTenantId ?? "");
  const consent = useQuery({ ...query, meta: { silent: true } });
  const cut = useConsentUpdate(query.queryKey, (phone: OwnConsentPhone) => updateOwnConsent({ phoneId: phone.id, allowed: false }));
  const [outcome, setOutcome] = useState(() => takeConsentOutcome(location.state).outcome);
  const [adding, setAdding] = useState(false);
  const [cutPhone, setCutPhone] = useState<string>();
  const [retried, setRetried] = useState(false);
  const { switchAccess, isSwitching, hasError: switchFailed } = useSwitchAccess();
  const { box, nextRef, moveFocus } = useDecisionFocus();
  // Se dice una vez: al recargar o volver atrás ya no es «recién».
  const forgetOutcome = useEffectEvent(() => {
    const taken = takeConsentOutcome(location.state);
    if (taken.outcome) void navigate(location, { replace: true, state: taken.rest });
  });
  useEffect(() => { forgetOutcome(); }, []);
  const { data } = consent;
  const offered = data?.enabled === true;
  // Apagado, quedan solo los ya permitidos, para cortarlos; lo recién cortado, o que no se pudo cortar, se dice igual.
  const phones = data?.phones.filter((phone) => offered || phone.allowedAtUtc) ?? [];
  const unread = !data && (consent.isError ? apiErrorMessage(consent.error, t) !== "" : retried);
  const visible = !isNotFoundError(consent.error) && (offered || phones.length > 0 || unread || outcome?.kind === "cut" || cut.error !== null);
  const arrived = useRef(outcome !== null);
  // Viene de permitirlo: en el teléfono la caja queda más abajo que la pantalla.
  useEffect(() => {
    if (!visible || !arrived.current) return;
    arrived.current = false;
    box.current?.scrollIntoView?.({ block: "center" });
  }, [visible, box]);
  if (!visible) return null;

  const organization = activeOrganization(me)?.name ?? "";
  const only = phones.length === 1;
  function openPersonal() {
    requestProfileSwitch(client, { key: "personal", proceed: () => { void switchAccess({ access: "consumer", returnTo: personalConsentPath }); } });
  }
  function row(phone: OwnConsentPhone) {
    const { id, ending, allowedAtUtc } = phone;
    if (allowedAtUtc) return <AllowedPhoneRow key={id} ending={ending} allowedAtUtc={allowedAtUtc} offered={offered} pending={cut.pending?.id === id} disabled={cut.pending !== undefined}
      onCut={() => { setOutcome(null); setCutPhone(id); cut.submit(phone, () => setOutcome({ kind: "cut" }), moveFocus); }} />;
    const replacement = id === cutPhone ? nextRef : undefined;
    if (phone.requiresPersonal) return <ConsentRow key={id} title={only ? t("consent.phone.off") : t("consent.phone.offOther", { ending })} detail={t("consent.phone.personalDetail")}>
      <Button ref={replacement} type="button" variant="outline" size="sm" pending={isSwitching} pendingLabel={t("consent.phone.openingPersonal")} onClick={openPersonal}>{t("consent.phone.openPersonal")}</Button>
    </ConsentRow>;
    const former = only ? data?.formerPhoneEnding : null;
    const [title, detail] = former ? [t("consent.phone.changed"), t("consent.phone.changedDetail", { former, ending })]
      : only ? [t("consent.phone.off"), t("consent.phone.offDetail", { organization })]
      : [t("consent.phone.offOther", { ending }), t("consent.phone.offOtherDetail")];
    return <ConsentRow key={id} title={title} detail={detail}>
      <Button asChild variant="outline" size="sm"><Link ref={replacement} to={organizationConsentPath(id)} aria-label={t("consent.allowEnding", { ending })}>{t("consent.allow")}</Link></Button>
    </ConsentRow>;
  }
  const failure = consentErrorMessage(cut.error, t) || (switchFailed ? t("consent.phone.openPersonalFailed") : "");
  const done = failure ? "" : outcomeMessage(outcome, organization, t, format);
  return <div ref={box} tabIndex={-1} role="group" aria-label={t("consent.title")} className="rounded-2xl">
    <Section title={t("consent.title")} headingIcon={<Sparkles className="size-4" />} meta={organization}>
      {unread ? <div className="p-4">{consent.isError
        ? <ConsentLoadError error={consent.error} onRetry={() => { setRetried(true); void consent.refetch(); moveFocus(); }} />
        : <p role="status">{t("common:states.loading")}</p>}</div> : null}
      {phones.map(row)}
      {offered && !phones.length ? <ConsentRow long title={t("consent.phone.missing")} detail={t("consent.phone.missingDetail")}>
        {canAddWhatsApp ? <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>{t("consent.phone.add")}</Button> : null}
      </ConsentRow> : null}
      {failure || done ? <div className={cn("p-3", phones.length > 0 && "border-t border-[var(--borde)]")}><Banner tone={failure ? "danger" : "success"}>{failure || done}</Banner></div> : null}
    </Section>
    {/* Los teléfonos de esta caja cuelgan de la misma clave que «Cómo entrás»: al agregar uno se releen los dos. */}
    {adding ? <AddLoginMethodDialog open onOpenChange={setAdding} onComplete={() => { void client.invalidateQueries({ queryKey: accountMethodsQueryKey }); }} /> : null}
  </div>;
}
