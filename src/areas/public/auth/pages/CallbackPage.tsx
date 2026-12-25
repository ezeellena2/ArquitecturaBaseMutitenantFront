import { useContext, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "react-oidc-context";
import { useNavigate } from "react-router";
import { carriedResumeOtherTab, forgetResumeOtherTab } from "@/auth/resumeOtherTab";
import { openerPath } from "@/auth/sessionHold";
import { announceSignIn } from "@/auth/signInChannel";
import { SessionStatusPage } from "@/auth/SessionStatusPage";
import { AuthLayout } from "@/layouts/AuthLayout";
import { Button } from "@/shared/ui/button";
import { AuthStatus } from "../components/AuthStatus";
import { BusinessAccessResult } from "../components/BusinessAccessResult";
import { PlatformAccessResult } from "../components/PlatformAccessResult";
import { accessOfPath, homeOf, isUnavailableCode, loginPathOf } from "@/tenancy/access";
import { safeReturnUrl } from "../lib/returnUrl";
import { mainSiteUrl, siteOfHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";

interface CallbackState { returnTo?: string }

function protocolError(error: Error | undefined): unknown {
  // react-oidc-context conserva el ErrorResponse validado por OIDC en innerError al normalizar el fallo.
  return error && "innerError" in error ? error.innerError : error;
}

function callbackState(error: unknown): CallbackState | undefined {
  return error && typeof error === "object" && "state" in error && error.state && typeof error.state === "object"
    ? error.state as CallbackState : undefined;
}

function accessError(error: unknown) {
  if (!error || typeof error !== "object" || !("error" in error) || error.error !== "access_denied" ||
    !("error_description" in error) || typeof error.error_description !== "string") return null;

  const [code, encodedName] = error.error_description.split("|", 2);
  if (code === "Tenancy.Access.PlatformOnly") {
    // ErrorResponse.state es el userState recuperado por OIDC. El código del error no contiene la puerta.
    const state = callbackState(error);
    const returnTo = safeReturnUrl(state?.returnTo ?? null, "/");
    return { status: "platformOnly" as const, access: accessOfPath(returnTo.split(/[?#]/u)[0] ?? returnTo) === "business" ? "business" as const : "consumer" as const };
  }
  if (code === "Tenancy.Access.NotMember") return { status: "noBusiness" as const };
  if ((!isUnavailableCode(code) && code !== "Tenancy.Member.Inactive") || !encodedName) return null;
  try {
    const organizationName = decodeURIComponent(encodedName);
    return isUnavailableCode(code) ? { status: code, organizationName } : { status: "inactive" as const, organizationName };
  } catch {
    return null;
  }
}

export function CallbackPage() {
  const { t } = useTranslation("auth");
  const auth = useAuth();
  const navigate = useNavigate();
  const navigated = useRef(false);
  const host = useContext(PublicSiteHostContext) ?? globalThis.location.host;
  const storefront = siteOfHost(host).kind === "storefront";

  const signedInReturn = safeReturnUrl((auth.user?.state as CallbackState | undefined)?.returnTo ?? null, "/");
  // Ingresó para seguir en otra pestaña, que quedó esperando con algo sin guardar (`auth/sessionHold.ts`). Si allá ya eligió
  // salir, está en el ingreso: este sigue en su lugar.
  const [resumesOtherTab] = useState(() => carriedResumeOtherTab() && !openerPath()?.startsWith(loginPathOf("consumer")));

  useEffect(() => {
    if (!auth.isAuthenticated || !auth.user || navigated.current) return;
    navigated.current = true;
    announceSignIn(auth.user.profile.access, auth.user.profile.sub);
    forgetResumeOtherTab();
    // La que la abrió sigue sola y esta se cierra. Si ya no está, o el navegador no deja cerrarla, queda el aviso para seguir.
    if (!resumesOtherTab) navigate(signedInReturn, { replace: true });
    else if (openerPath()) globalThis.close();
  }, [auth.isAuthenticated, auth.user, navigate, signedInReturn, resumesOtherTab]);

  // Al recargar esta dirección ya no hay un ingreso para completar.
  const nothingToComplete = !auth.isLoading && !auth.user && !auth.error;
  useEffect(() => { if (nothingToComplete) navigate("/", { replace: true }); }, [navigate, nothingToComplete]);

  if (auth.isAuthenticated && resumesOtherTab) return <AuthLayout access={accessOfPath(signedInReturn.split(/[?#]/u)[0] ?? signedInReturn) === "business" ? "business" : "consumer"}>
    <AuthStatus icon={Check} tone="ok" title={t("session.resumed.title")} detail={t("session.resumed.detail")}
      actions={<Button type="button" variant="outline" size="lg" onClick={() => { void navigate(signedInReturn, { replace: true }); }}>{t("session.resumed.stay")}</Button>} />
  </AuthLayout>;

  const error = protocolError(auth.error);
  const deniedBusiness = accessError(error);
  if (deniedBusiness?.status === "platformOnly") return <AuthLayout access={deniedBusiness.access}>
    <PlatformAccessResult access={deniedBusiness.access} platformHref={storefront ? mainSiteUrl(homeOf("platform")) : undefined}
      onSignedOut={() => { void navigate(storefront ? "/" : loginPathOf(deniedBusiness.access), { replace: true }); }} />
  </AuthLayout>;
  if (deniedBusiness) return <AuthLayout access="business">
    <BusinessAccessResult {...deniedBusiness} onSignedOut={() => { void navigate(storefront ? "/" : loginPathOf("business"), { replace: true }); }} />
  </AuthLayout>;

  // El retorno viene del estado validado por OIDC, nunca de los parámetros del callback.
  const state = callbackState(error);
  const returnTo = state ? safeReturnUrl(state.returnTo ?? null, "/") : undefined;
  const retryDoor = loginPathOf(accessOfPath(returnTo?.split(/[?#]/u)[0] ?? "/") ?? "consumer");
  const retryQuery = new URLSearchParams({ prompt: "login", ...(returnTo ? { returnUrl: returnTo } : {}) });

  return auth.error
    ? <SessionStatusPage status="error" loginPath={`${retryDoor}?${retryQuery}`} onRetry={storefront ? () => {
      void auth.signinRedirect({ extraQueryParams: { access: "consumer", prompt: "login" }, state: { returnTo: returnTo ?? "/" } });
    } : undefined} />
    : <SessionStatusPage status="starting" />;
}
