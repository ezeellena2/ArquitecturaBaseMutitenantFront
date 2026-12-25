import { initials } from "@/shared/lib/initials";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "react-oidc-context";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { invitationAntiforgeryQueryKey, invitationPaths, invitationPreviewQueryKey,
  getInvitationAntiforgery, previewInvitation, acceptInvitation } from "@/shared/api/invitationContract";
import type { AcceptInvitationRequest, AcceptInvitationResponse } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { AuthEyebrow } from "@/layouts/components/AuthEyebrow";
import { AuthLayout } from "@/layouts/AuthLayout";
import { AuthStatus } from "../components/AuthStatus";
import { Avatar } from "@/shared/ui/Avatar";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { FormError } from "@/shared/ui/FormError";
import { CalendarIcon, ClockIcon } from "@/shared/ui/icons";
import { useSignOut } from "@/auth/useSignOut";
import { accountPagePaths } from "@/shared/api/accountContract";
import { homeOf, loginPathOf, parseAccess } from "@/tenancy/access";
import { useFormat } from "@/shared/format/useFormat";
import { phoneDraftFromE164 } from "@/shared/phone/phoneInput";
import { destinationNavigationState } from "../lib/authDestinationForm";



// Tablero Invitacion (v106), «Sin cuenta: cargando»: lo que pasa mientras tanto, en una línea centrada y gris, con 48
// arriba y abajo; en el teléfono, con la letra de 14,5 de M-Invitacion. También al entrar a la organización.
function StatusText({ children }: { children: ReactNode }) {
  return <p role="status" aria-busy="true" className="py-12 text-center text-[0.8125rem] leading-normal text-[var(--t2)] max-md:text-[0.90625rem]">{children}</p>;
}

export function InvitationPage() {
  const location = useLocation();
  return <InvitationFlow key={location.key} />;
}

function InvitationFlow() {
  const { t } = useTranslation("invitations");
  const { t: tErrors } = useTranslation("errors");
  const auth = useAuth();
  const signOut = useSignOut();
  const location = useLocation();
  const navigate = useNavigate();
  const format = useFormat();
  const [token, setToken] = useState<string | null>(null);
  const [loadedLocationKey, setLoadedLocationKey] = useState<string | null>(null);
  const [previewCacheKey, setPreviewCacheKey] = useState(() => crypto.randomUUID());
  const [accepted, setAccepted] = useState<AcceptInvitationResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const entered = useRef(false);

  useEffect(() => {
    const fragment = location.hash.startsWith("#") ? location.hash.slice(1) : "";
    if (fragment) {
      window.history.replaceState(window.history.state, document.title, invitationPaths.page);
      setToken(fragment);
    } else {
      setToken(null);
    }
    setPreviewCacheKey(crypto.randomUUID());
    setLoadedLocationKey(location.key);
  }, [location.hash, location.key]);

  const antiforgery = useQuery({
    queryKey: invitationAntiforgeryQueryKey,
    queryFn: getInvitationAntiforgery,
    staleTime: 5 * 60 * 1000,
    meta: { silent: true },
  });
  const preview = useQuery({
    queryKey: [...invitationPreviewQueryKey, previewCacheKey],
    queryFn: () => previewInvitation(token, antiforgery.data!.requestToken),
    enabled: loadedLocationKey === location.key && typeof antiforgery.data?.requestToken === "string",
    retry: false,
    meta: { silent: true },
  });
  const accept = useIdempotentMutation((request: AcceptInvitationRequest, key) =>
    acceptInvitation(request, key, antiforgery.data!.requestToken), { meta: { handlesError: true } });

  const invitation = preview.data;
  const acceptedView = accepted !== null || invitation?.state === "Accepted";
  const needsPersonalMethod = accepted?.needsPersonalLoginMethod ?? invitation?.needsPersonalLoginMethod ?? false;
  // Sin aviso de respaldo no hay pantalla intermedia: al aceptar se entra directo a la organización.
  const entering = acceptedView && !needsPersonalMethod;
  const organizationId = accepted?.organizationId ?? invitation?.organizationId ?? undefined;
  const organizationName = invitation?.organizationName ?? t("organizationFallback");
  // CC26 (E11): una invitación por teléfono no trae correo; la pantalla nombra el número invitado.
  const invitedPhone = invitation?.email ? null : invitation?.phone ?? null;
  const email = invitation?.email ?? (invitedPhone && !format.isLoading ? format.formatPhone(invitedPhone) : "");
  const phoneDraft = invitedPhone ? phoneDraftFromE164(invitedPhone) : null;
  const inviter = invitation?.inviterName ?? organizationName;
  const inviterRoles = invitation?.inviterRoles ?? [];
  const companies = invitation?.companies ?? [];
  const roles = invitation?.roles ?? [];

  async function acceptInvitationNow() {
    if (!invitation || antiforgery.data?.requestToken === undefined) return;
    setActionError(null);
    try {
      // Sin cuenta, la leyenda «Al aceptar … aceptás los Términos» hace de consentimiento.
      setAccepted(await accept.mutateAsync({ token, acceptedTerms: invitation.state === "NoAccount" }));
    } catch (error) {
      setActionError(apiErrorMessage(error, tErrors));
    }
  }

  async function enterAsBusiness(returnTo: string) {
    setActionError(null);
    try {
      await auth.signinRedirect({
        state: { returnTo },
        extraQueryParams: { access: "business", ...(organizationId ? { tenant: organizationId } : {}) },
      });
    } catch {
      setActionError(tErrors("server"));
    }
  }

  useEffect(() => {
    if (!entering || entered.current) return;
    entered.current = true;
    void enterAsBusiness(homeOf("business"));
  });

  async function signOutAndContinue() {
    setActionError(null);
    const signedOut = await signOut({
      post_logout_redirect_uri: new URL(invitationPaths.page, window.location.origin).toString(),
      extraQueryParams: { preserveInvitation: "true" },
    });
    if (!signedOut) setActionError(tErrors("server"));
  }

  function returnToOwnAccess() {
    navigate(homeOf(parseAccess(auth.user?.profile.access) ?? "consumer"), { replace: true });
  }

  const loading = loadedLocationKey !== location.key || antiforgery.isPending
    || (antiforgery.data !== undefined && preview.isPending);
  const error = antiforgery.error ?? preview.error;
  const retry = () => {
    void antiforgery.refetch();
    if (antiforgery.data) void preview.refetch();
  };
  const noteId = useId();
  const note = "border-t border-[var(--borde)] pt-4 text-sm leading-normal text-[var(--t2)]";
  const summaryClass = "divide-none border-t-0 [&>div]:justify-start [&>div]:py-1 [&_dt]:min-w-23 [&_dd]:text-left";

  return <AuthLayout access="consumer">
    {loading ? <StatusText>{t("loading")}</StatusText>
      : error ? <div className="flex flex-col gap-5">
        <h1 className="text-[1.5rem] leading-[1.2] font-bold tracking-[-0.02em]">{t("pageTitle")}</h1>
        <FormError message={apiErrorMessage(error, tErrors)} />
        <Button type="button" variant="outline" size="lg" onClick={retry}>{t("retry")}</Button>
      </div>
        : invitation ? entering && !actionError ? <StatusText>{t("accepted.entering", { organization: organizationName })}</StatusText>
          : acceptedView ? <AuthStatus icon={Check} tone="ok" largeIcon title={t("accepted.title", { organization: organizationName })}
            detail={<Trans ns="invitations" i18nKey="accepted.email" values={{ email }} components={{ strong: <strong className="font-semibold text-[var(--t1)]" /> }} />}
            actions={needsPersonalMethod ? <>
              <Button type="button" size="lg" onClick={() => void enterAsBusiness(accountPagePaths.account)}>{t("accepted.addNow")}</Button>
              <Button type="button" variant="outline" size="lg" onClick={() => void enterAsBusiness(homeOf("business"))}>{t("accepted.later")}</Button>
            </> : <Button type="button" size="lg" onClick={() => void enterAsBusiness(homeOf("business"))}>{t("accepted.openOrganization")}</Button>}>
            {needsPersonalMethod ? <Banner tone="warning">{t("accepted.personalMethodNotice")}</Banner> : null}
            <FormError message={actionError} />
          </AuthStatus> : invitation.state === "Expired" || invitation.state === "Invalid" || invitation.state === "OrganizationSuspended"
            ? <AuthStatus icon={ClockIcon} tone={invitation.state === "Invalid" ? "neutral" : "warning"}
              title={t(`states.${invitation.state}.title`, { organization: organizationName, inviter })}
              detail={t(`states.${invitation.state}.description`, { organization: organizationName, inviter })}
              actions={<Button asChild variant="outline" size="lg"><Link to="/login">{t("backToSignIn")}</Link></Button>} />
            : <div className="flex flex-col gap-5">
          <div>
            <AuthEyebrow>{t("join.eyebrow")}</AuthEyebrow>
            <h1 className="wrap-anywhere text-[1.5rem] leading-[1.2] font-bold tracking-[-0.02em]">{t("join.title", { organization: organizationName })}</h1>
            <p className="mt-1.5 wrap-anywhere text-sm text-[var(--t2)]"><Trans ns="invitations" i18nKey="join.forEmail" values={{ email }} components={{ strong: <strong className="font-semibold text-[var(--t1)]" /> }} /></p>
          </div>
          <div className="flex items-center gap-3 border-t border-[var(--borde)] pt-4 wrap-anywhere">
            <Avatar size="large" initials={initials(inviter, "O")} />
            <span className="flex min-w-0 flex-col leading-[1.3]">
              <span className="wrap-break-word text-[0.9375rem] font-semibold text-[var(--t1)]">{t("join.invitedBy", { inviter })}</span>
              {inviterRoles.length > 0 ? <span className="text-[0.8125rem] text-[var(--t3)]">{inviterRoles.join(", ")}</span> : null}
            </span>
          </div>
          <DetailGrid layout="summary" className={summaryClass} items={[
            ...(companies.length > 0 ? [{ key: "company", label: t("join.company"), value: companies.join(", "), valueClassName: "font-medium" }] : []),
            ...(roles.length > 0 ? [{ key: "roles", label: t("join.roles"), value: roles.join(", "), valueClassName: "font-medium" }] : []),
          ]} />
          {/* Tablero V5B-B01 (.period): las dos fechas juntas, en un solo bloque con el calendario. */}
          <div className="flex items-start gap-3 rounded-xl bg-[var(--s2)] px-3 py-2">
            <CalendarIcon aria-hidden="true" className="mt-1.5 size-4 shrink-0 text-[var(--marca-tx)]" />
            <DetailGrid layout="summary" className={cn(summaryClass, "min-w-0 flex-1 [&_dt]:min-w-15")} items={[
              ...(invitation.issuedAtUtc ? [{ key: "sent", label: t("join.sent"), value: <DateText value={invitation.issuedAtUtc} kind="dateTime" />, valueClassName: "font-medium" }] : []),
              { key: "expires", label: t("join.expires"), value: <DateText value={invitation.expiresAtUtc} kind="dateTime" />, valueClassName: "font-semibold" },
            ]} />
          </div>
          {invitation.state === "WrongSession" ? <>
            <FormError tone="warning" message={t("wrongSession", { currentEmail: invitation.currentAccountEmail ?? t("accountFallback"), email })} />
            <div className="flex flex-col gap-2.5">
              <Button type="button" size="lg" className="h-auto min-h-11 py-2.5 whitespace-normal wrap-anywhere" onClick={() => void signOutAndContinue()}>{t("join.signOutAndContinue", { email })}</Button>
              {/* Tablero Invitacion (sesión ajena): «Seguir como Lucía», con el nombre de pila de la cuenta abierta. */}
              <Button type="button" size="lg" variant="outline" className="h-auto min-h-11 py-2.5 whitespace-normal wrap-anywhere" onClick={returnToOwnAccess}>{t("join.continueAs", { name: invitation.currentAccountName?.trim().split(/\s+/)[0]
                || (typeof auth.user?.profile.name === "string" ? auth.user.profile.name : invitation.currentAccountEmail ?? t("accountFallback")) })}</Button>
            </div>
          </> : invitedPhone && (invitation.state === "NoAccount" || invitation.state === "SignInRequired") ? <>
            {/* ADR 0047 con CC26: el código por WhatsApp a ese número prueba que es suyo y, al entrar, acepta la invitación.
                Se pide en «Ingresá como empresa», con el número ya cargado. */}
            {invitation.canUsePhoneCode && phoneDraft?.country
              ? <Button type="button" size="lg" onClick={() => {
                setActionError(null);
                void navigate(loginPathOf("business"), { state: destinationNavigationState({ type: "phone", phone: phoneDraft }) });
              }}>{t("join.phoneCode")}</Button>
              : <FormError tone="warning" message={t("join.phoneCodeUnavailable")} />}
          </> : invitation.state === "SignInRequired" ? <>
            <p id={noteId} className={note}>{t("join.signInDescription", { email })}</p>
            <Button aria-describedby={noteId} type="button" size="lg" onClick={() => {
              setActionError(null);
              void navigate(`/login?${new URLSearchParams({ returnUrl: invitationPaths.page })}`);
            }}>{t("join.signIn")}</Button>
          </> : <>
            <p id={noteId} className={note}>{invitation.state === "NoAccount" ? t("join.termsNotice")
              : t("join.joinsProfiles", { organization: organizationName })}</p>
            {/* «Criterio · Botones», Guardando (tablero Invitacion, «Sin cuenta: aceptando»): «Aceptando…» con el aro del botón. */}
            <Button aria-describedby={noteId} type="button" size="lg" pending={accept.isPending} pendingLabel={t("join.accepting")} onClick={() => void acceptInvitationNow()}>
              {t("join.accept")}
            </Button>
          </>}
          <FormError message={actionError} />
        </div> : null}
  </AuthLayout>;
}
