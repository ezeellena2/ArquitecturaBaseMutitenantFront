/** «Tu Asistente por WhatsApp» en Mi cuenta, desde Empresa (IA-CtxCuenta): un renglón por teléfono, para permitirlo o cortarlo. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
import { AddLoginMethodDialog } from "@/shared/account/AddLoginMethodDialog";
import { accountMethodsQueryKey } from "@/shared/account/api/loginMethods";
import { useHasLoginChannel } from "@/shared/account/useLoginChannels";
import { useFormat } from "@/shared/format/useFormat";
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
import { AllowedPhoneRow } from "./AllowedPhoneRow";
import { ConsentRow } from "./ConsentRow";

export function AccountConsentSection({ me }: ModuleContentProps) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const canAddWhatsApp = useHasLoginChannel("whatsapp");
  const query = ownConsentQuery(me.activeTenantId ?? "");
  const { data } = useQuery({ ...query, meta: { silent: true } });
  const cut = useConsentUpdate(query.queryKey, (phone: OwnConsentPhone) => updateOwnConsent({ phoneId: phone.id, allowed: false }));
  const [outcome, setOutcome] = useState(() => takeConsentOutcome(location.state).outcome);
  const [adding, setAdding] = useState(false);
  const { switchAccess, isSwitching, hasError: switchFailed } = useSwitchAccess();
  const box = useRef<HTMLDivElement>(null);
  // Se dice una vez: al recargar o volver atrás ya no es «recién».
  const forgetOutcome = useEffectEvent(() => {
    const taken = takeConsentOutcome(location.state);
    if (taken.outcome) void navigate(location, { replace: true, state: taken.rest });
  });
  useEffect(() => { forgetOutcome(); }, []);
  const visible = data?.enabled === true;
  const arrived = useRef(outcome !== null);
  // Viene de permitirlo: en el teléfono la caja queda más abajo que la pantalla.
  useEffect(() => {
    if (!visible || !arrived.current) return;
    arrived.current = false;
    box.current?.scrollIntoView?.({ block: "center" });
  }, [visible]);
  if (!visible) return null;

  const organization = activeOrganization(me)?.name ?? "";
  const { phones } = data;
  const only = phones.length === 1;
  function openPersonal() {
    requestProfileSwitch(client, { key: "personal", proceed: () => { void switchAccess({ access: "consumer", returnTo: personalConsentPath }); } });
  }
  function row(phone: OwnConsentPhone) {
    const { id, ending, allowedAtUtc } = phone;
    if (allowedAtUtc) return <AllowedPhoneRow key={id} ending={ending} allowedAtUtc={allowedAtUtc} pending={cut.pending?.id === id} disabled={cut.pending !== undefined}
      onCut={() => { setOutcome(null); cut.submit(phone, () => setOutcome({ kind: "cut" })); }} />;
    if (phone.requiresPersonal) return <ConsentRow key={id} title={only ? t("consent.phone.off") : t("consent.phone.offOther", { ending })} detail={t("consent.phone.personalDetail")}>
      <Button type="button" variant="outline" size="sm" pending={isSwitching} pendingLabel={t("consent.phone.openingPersonal")} onClick={openPersonal}>{t("consent.phone.openPersonal")}</Button>
    </ConsentRow>;
    const former = only ? data?.formerPhoneEnding : null;
    const [title, detail] = former ? [t("consent.phone.changed"), t("consent.phone.changedDetail", { former, ending })]
      : only ? [t("consent.phone.off"), t("consent.phone.offDetail", { organization })]
      : [t("consent.phone.offOther", { ending }), t("consent.phone.offOtherDetail")];
    return <ConsentRow key={id} title={title} detail={detail}>
      <Button asChild variant="outline" size="sm"><Link to={organizationConsentPath(id)} aria-label={t("consent.allowEnding", { ending })}>{t("consent.allow")}</Link></Button>
    </ConsentRow>;
  }
  const failure = consentErrorMessage(cut.error, t) || (switchFailed ? t("consent.phone.openPersonalFailed") : "");
  const done = failure ? "" : outcomeMessage(outcome, organization, t, format);
  return <div ref={box}>
    <Section title={t("consent.title")} headingIcon={<Sparkles className="size-4" />} meta={organization}>
      {phones.length ? phones.map(row) : <ConsentRow long title={t("consent.phone.missing")} detail={t("consent.phone.missingDetail")}>
        {canAddWhatsApp ? <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>{t("consent.phone.add")}</Button> : null}
      </ConsentRow>}
      {failure || done ? <div className="border-t border-[var(--borde)] p-3"><Banner tone={failure ? "danger" : "success"}>{failure || done}</Banner></div> : null}
    </Section>
    {/* Los teléfonos de esta caja cuelgan de la misma clave que «Cómo entrás»: al agregar uno se releen los dos. */}
    {adding ? <AddLoginMethodDialog open onOpenChange={setAdding} onComplete={() => { void client.invalidateQueries({ queryKey: accountMethodsQueryKey }); }} /> : null}
  </div>;
}
