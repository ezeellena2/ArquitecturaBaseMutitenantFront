import { useEffect, useRef, useState } from "react";
import { useAuth } from "react-oidc-context";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "react-router";
import { carriedLoginEmail, carryLoginEmail, emailFromNavigation, forgetLoginEmail } from "../lib/loginEmail";
import { useBrand } from "@/layouts/brandContext";
import { AccessTabs } from "../components/AccessTabs";
import { AuthLayout } from "@/layouts/AuthLayout";
import { rememberResumeOtherTab } from "@/auth/resumeOtherTab";
import { carriedExpiredSessionNotice, forgetExpiredSessionNotice, rememberExpiredSessionNotice } from "@/auth/sessionExpiredNotice";
import { openerPath } from "@/auth/sessionHold";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useCountdown } from "@/shared/hooks/useCountdown";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { ClockIcon } from "@/shared/ui/icons";
import { requestLoginCode, verifyLoginCode } from "../api/loginCode";
import { BusinessAccessResult } from "../components/BusinessAccessResult";
import { PlatformAccessResult } from "../components/PlatformAccessResult";
import { AuthCodeStep } from "../components/AuthCodeStep";
import { AuthLink, AuthLinkRow } from "../components/AuthLink";
import { EmailCodeForm } from "../components/EmailCodeForm";
import { GoogleButton, GoogleSignupLink } from "../components/GoogleButton";
import { loginCodeMessage } from "../errors";
import { carriedLoginRedirectError, carryLoginRedirectError, forgetLoginRedirectError } from "../lib/loginRedirectError";
import { phoneFromNavigation } from "../lib/authDestinationForm";
import { sameLoginDestination, toLoginDestinationRequest } from "../lib/loginDestination";
import type { CodeStep } from "../lib/loginCodeState";
import { loginReturnUrl, safeReturnUrl } from "../lib/returnUrl";
import type { LoginDestination, PendingDeletionState } from "@/shared/api/types";
import { accountErrorCodes, pendingDeletionFromProblem } from "@/shared/api/accountContract";
import { getPendingDeletion, cancelAccountDeletion } from "../api/deletion";
import { PendingDeletionPanel } from "../components/PendingDeletionPanel";
import { PlatformFactorStep } from "../components/PlatformFactorStep";
import { rememberArrivalNotice } from "@/auth/arrivalNotice";
import { toastError } from "@/shared/ui/sonner";
import { accessOfPath, homeOf, isUnavailableCode, loginPathOf, type UnavailableCode } from "@/tenancy/access";

export interface LoginPageProps {
  access: "consumer" | "business";
  completeLogin?: (returnUrl: string) => void;
}

const followAuthorize = (url: string) => globalThis.location.assign(url);

export function LoginPage({ access, completeLogin = followAuthorize }: LoginPageProps) {
  const { t } = useTranslation(["auth", "errors"]);
  const brand = useBrand();
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [initialPhone] = useState(() => phoneFromNavigation(location.state));
  const originalReturn = loginReturnUrl(searchParams.get("returnUrl"));
  // El número conservado por un registro ocupado no cruza OIDC en URL ni storage. Primero probamos posesión.
  const returnUrl = originalReturn ?? (initialPhone ? homeOf(access) : undefined);
  const signupHref = access === "consumer" && returnUrl ? `/registro?${new URLSearchParams({ returnUrl })}` : undefined;
  const [initialEmail] = useState(() => emailFromNavigation(location.state) || (returnUrl ? carriedLoginEmail() : ""));
  const redirectError = searchParams.get("error");
  const [googleError, setGoogleError] = useState<string | null>(() => redirectError ?? carriedLoginRedirectError() ?? null);
  const [sessionExpired] = useState(() => returnUrl !== undefined && (searchParams.get("session") === "expired" || carriedExpiredSessionNotice()));
  const startedOidc = useRef(false);
  // E9: el operador probó el primer factor (código o Google) y falta el segundo. `factor=pending` solo dice que hay que
  // consultar el desafío: lo agrega la pantalla después del código, para que recargar lo vuelva a consultar, y el retorno de
  // Google. Nada del desafío va en la URL ni en el storage.
  const factorPending = searchParams.get("factor") === "pending";
  const [step, setStep] = useState<CodeStep | null>(null);
  const [lastDestination, setLastDestination] = useState<LoginDestination | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<"noBusiness" | "inactive" | "platformOnly" | UnavailableCode | null>(null);
  const resend = useIdempotentMutation((input: { destination: LoginDestination; journey: number }, key) => requestLoginCode(toLoginDestinationRequest(input.destination), key), { meta: { handlesError: true },
    sameOperation: (previous, next) => sameLoginDestination(previous.destination, next.destination) && previous.journey === next.journey });
  const verify = useIdempotentMutation((input: { destination: LoginDestination; code: string; returnUrl: string; access?: LoginPageProps["access"]; journey: number }, key) => verifyLoginCode({ ...toLoginDestinationRequest(input.destination), code: input.code, returnUrl: input.returnUrl, ...(input.access ? { access: input.access } : {}) }, key), { meta: { handlesError: true },
    sameOperation: (previous, next) => sameLoginDestination(previous.destination, next.destination) && previous.code === next.code && previous.returnUrl === next.returnUrl && previous.access === next.access && previous.journey === next.journey });
  const resendTimer = useCountdown(0);
  const verifyRetry = useRetryAfterCountdown();
  const resendRetry = useRetryAfterCountdown();
  const [pending, setPending] = useState<PendingDeletionState | null>(null);
  const [cancelFailure, setCancelFailure] = useState<string | null>(null);
  const [googleProofExpired, setGoogleProofExpired] = useState(false);
  const googleProofRequested = useRef(false);
  const googleNotice = googleError === accountErrorCodes.googleAccountNotFound
    ? { text: t("login.googleMissing"), details: [
      ...(access === "business" ? [t("login.googleMissingBusiness")] : []),
      <GoogleSignupLink key="signup" access={access} returnUrl={originalReturn} />,
    ] }
    : googleError ? { text: t("login.googleError"), details: [t("login.googleErrorHelp")] } : undefined;
  const googlePending = googleError === accountErrorCodes.pendingDeletion && !googleProofExpired;
  const cancel = useIdempotentMutation((ticket: string, key) => cancelAccountDeletion(ticket, key), { meta: { handlesError: true } });

  useEffect(() => {
    if (!googlePending || googleProofRequested.current) return;
    googleProofRequested.current = true;
    void getPendingDeletion().then(setPending).catch(() => { setGoogleProofExpired(true); setGoogleError(null); forgetLoginRedirectError(); });
  }, [googlePending]);

  useEffect(() => {
    if (returnUrl || pending || googlePending || factorPending || startedOidc.current) return;
    startedOidc.current = true;
    if (initialEmail) carryLoginEmail(initialEmail);
    if (redirectError && !googleProofExpired) carryLoginRedirectError(redirectError);
    const destination = homeOf(access);
    const returnTo = safeReturnUrl(searchParams.get("returnUrl"), destination);
    const returnAccess = accessOfPath(returnTo.split(/[?#]/u)[0] ?? returnTo);
    // La abrió otra pestaña que espera con algo sin guardar (sessionHold): el aviso va en esta, y al ingresar se vuelve a aquella.
    if (searchParams.get("resume") === "1" && openerPath() !== null) { rememberExpiredSessionNotice(); rememberResumeOtherTab(); }
    void auth.signinRedirect({
      state: { returnTo },
      extraQueryParams: {
        access: returnAccess === "platform" || searchParams.get("access") === "platform" ? "platform" : access,
        ...(searchParams.get("session") === "expired" || searchParams.get("prompt") === "login" ? { prompt: "login" } : {}),
      },
    });
  }, [access, auth, redirectError, returnUrl, searchParams, pending, googlePending, factorPending, googleProofExpired, initialEmail]);

  useEffect(() => {
    if (returnUrl) { forgetLoginRedirectError(); forgetLoginEmail(); forgetExpiredSessionNotice(); }
  }, [returnUrl]);

  if (!returnUrl && !pending && !factorPending) return null;

  function setFactor(next: boolean) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (next) params.set("factor", "pending"); else params.delete("factor");
      return params;
    }, { replace: true });
  }

  // Sin desafío (venció, se anuló o lo completó otra pestaña) se vuelve al primer paso del ingreso.
  function restartAfterFactor() {
    setFactor(false);
    backToEmail();
  }

  async function finishLogin(url: string) {
    if (!originalReturn && initialPhone) await auth.signinRedirect({ extraQueryParams: { access }, state: { returnTo: homeOf(access) } });
    else completeLogin(url);
  }

  async function cancelDeletion() {
    if (!pending) return;
    setCancelFailure(null);
    try {
      const response = await cancel.mutateAsync(pending.cancelTicket);
      // El ingreso sigue con una carga de página entera, que se llevaría un aviso dado acá: se muestra al llegar.
      rememberArrivalNotice("auth:deletion.cancelled");
      await finishLogin(response.returnUrl);
    } catch (caught) {
      const message = apiErrorMessage(caught, t);
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        setPending(null); setGoogleProofExpired(true); setGoogleError(null); forgetLoginRedirectError(); backToEmail(); toastError(message);
      } else setCancelFailure(message);
    }
  }

  function startCode(next: CodeStep) {
    setStep(next);
    setLastDestination(next.loginDestination ?? { type: "email", email: next.destination });
    setCode("");
    setError(null);
    resendTimer.restart(next.resendAfterSeconds ?? 60);
  }

  function dismissGoogleError() { setGoogleError(null); forgetLoginRedirectError(); }

  function backToEmail() {
    setStep(null);
    setCode("");
    setError(null);
    setResult(null);
    resendTimer.restart(0);
  }

  async function submitCode() {
    if (!step || !returnUrl) return;
    setError(null);
    try {
      const response = await verify.mutateAsync({ destination: step.loginDestination ?? { type: "email", email: step.destination }, code, returnUrl, access: !originalReturn && initialPhone ? access : undefined, journey: step.sentAtMs });
      if (response.next === "platformFactor") { setFactor(true); return; }
      await finishLogin(response.returnUrl);
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      const deletion = pendingDeletionFromProblem(caught.problem);
      if (deletion) { setPending(deletion); return; }
      verifyRetry.startFromError(caught);
      if (caught.code === "Auth.LoginCode.Expired" || caught.code === "Auth.LoginCode.TooManyAttempts" || caught.code === "Identity.Account.LockedOut") {
        resendTimer.restart(0);
      }
      if (caught.code === "Identity.Account.LockedOut") setCode("");
      if (caught.code === "Tenancy.Access.PlatformOnly") setResult("platformOnly");
      else if (caught.code === "Tenancy.Access.NotMember") setResult("noBusiness");
      else if (caught.code === "Tenancy.Member.Inactive") { setError(caught); setResult("inactive"); }
      else if (isUnavailableCode(caught.code)) { setError(caught); setResult(caught.code); }
      else setError(caught);
    }
  }

  async function resendCode() {
    if (!step) return;
    setError(null);
    try {
      const response = await resend.mutateAsync({ destination: step.loginDestination ?? { type: "email", email: step.destination }, journey: step.sentAtMs });
      setCode("");
      resendTimer.restart(response.resendAfterSeconds);
    } catch (caught) {
      if (!(caught instanceof ApiError)) throw caught;
      setError(caught);
      resendRetry.startFromError(caught);
    }
  }

  const wrongCode = error?.code === "Auth.LoginCode.Invalid" || error?.code === "Auth.LoginCode.TooManyAttempts"
    || error?.code === "Validation.Failed" && Boolean(error.errors?.code?.length);
  const codeSpent = error?.code === "Auth.LoginCode.TooManyAttempts" || error?.code === "Identity.Account.LockedOut";
  const accountClosed = error?.code === "Identity.Account.Suspended";
  const organizationName = typeof error?.problem.organizationName === "string" ? error.problem.organizationName : "";

  return <AuthLayout access={access}>
    {factorPending ? <PlatformFactorStep onCompleted={completeLogin} onRestart={restartAfterFactor} />
      : pending ? <PendingDeletionPanel pending={pending} onCancel={() => { void cancelDeletion(); }} busy={cancel.isPending} failure={cancelFailure} />
      : result === "platformOnly" ? <PlatformAccessResult access={access} onSignedOut={() => { backToEmail(); setLastDestination({ type: "email", email: "" }); dismissGoogleError(); setPending(null); setCancelFailure(null); }} />
      : result === "noBusiness" ? <BusinessAccessResult status="noBusiness" />
        : result === "inactive" ? <BusinessAccessResult status="inactive" organizationName={organizationName} />
          : isUnavailableCode(result) ? <BusinessAccessResult status={result} organizationName={organizationName} />
            : step === null ? <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-[1.5rem] leading-[1.2] font-bold tracking-[-0.02em]">{access === "business" ? t("login.businessTitle") : t("login.personalTitle")}</h1>
      <AccessTabs access={access} />
      {/* Tableros Ingreso y M-Ingreso («Tu sesión venció», .msj.info): la franja de los mensajes, en verde y con el reloj. */}
      {sessionExpired ? <FormError tone="info" icon={ClockIcon} message={t("login.sessionExpired")} /> : null}
      <GoogleButton mode="login" access={access} returnUrl={originalReturn ?? loginPathOf(access)} />
      <EmailCodeForm access={access} initialEmail={lastDestination?.type === "email" ? lastDestination.email : initialEmail} initialPhone={lastDestination?.type === "phone" ? lastDestination.phone : lastDestination ? null : initialPhone} signupHref={signupHref} onCodeRequested={startCode} onSubmitStart={dismissGoogleError} notice={googleNotice} />
      <div className="flex flex-col gap-2">
        {access === "consumer" ? <>
          <AuthLinkRow>{t("login.noAccount")}<AuthLink to={signupHref ?? "/registro"}>{t("login.createOne")}</AuthLink></AuthLinkRow>
          {!brand && <AuthLinkRow>{t("login.haveBusiness")}<AuthLink to={loginPathOf("business")}>{t("login.enterAsBusiness")}</AuthLink></AuthLinkRow>}
        </> : <>
          <AuthLinkRow>{t("login.businessNotRegistered")}<AuthLink to="/registro/empresa">{t("login.registerIt")}</AuthLink></AuthLinkRow>
          {!brand && <AuthLinkRow>{t("login.enterAsPersonQuestion")}<AuthLink to="/login">{t("login.enterHere")}</AuthLink></AuthLinkRow>}
        </>}
      </div>
      <div className="-mt-2 border-t border-[var(--borde)] pt-1.5">
        <AuthLinkRow>{t("recovery.cannotSignIn")}<AuthLink to="/recuperar">{t("recovery.link")}</AuthLink></AuthLinkRow>
      </div>
    </div> : <AuthCodeStep eyebrow={t(access === "business" ? "login.businessAccess" : "login.personalAccess")} destination={step.destination} phone={step.loginDestination?.type === "phone" ? step.loginDestination.phone : undefined} code={code} onBack={backToEmail}
      onCodeChange={(next) => { setCode(next); if (wrongCode) setError(null); }}
      onVerify={() => void submitCode()} onResend={() => void resendCode()}
      invalid={wrongCode} locked={verify.isPending || codeSpent || accountClosed}
      message={error ? loginCodeMessage(error, t) : null}
      verifyLabel={verifyRetry.label ?? undefined} verifyDisabled={verifyRetry.isRunning || codeSpent || accountClosed} verifyPending={verify.isPending}
      resendSeconds={accountClosed ? 0 : resendTimer.seconds} resendRetryLabel={accountClosed ? null : resendRetry.label}
      resendDisabled={accountClosed} resendPending={resend.isPending}
      footer={<>
        {step.loginDestination?.type === "phone" ? <p className="text-[0.75rem] leading-normal text-[var(--t3)]">{t("common:code.whatsappNotice")}</p> : null}
        {accountClosed ? <div className="flex justify-center"><Button type="button" variant="link" className="text-[0.8125rem] leading-[normal]" onClick={backToEmail}>{t("login.backToLogin")}</Button></div> : null}
      </>} />}
  </AuthLayout>;
}
