import type { User } from "oidc-client-ts";
import { useLayoutEffect, type ReactNode } from "react";
import { AuthContext, AuthProvider as OidcProvider, useAuth, type AuthContextProps } from "react-oidc-context";
import type { ApiError } from "@/shared/api/ApiError";
import { configureHttpClient } from "@/shared/api/httpClient";
import { organizationReloadRequired } from "@/shared/api/organizationAvailability";
import { queryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse } from "@/shared/api/types";
import { discardUnsavedWork, hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { authConfig } from "./authConfig";
import { sessionExpiredNotice } from "./sessionExpiredNotice";
import { holdSession } from "./sessionHold";
import { requireCurrentProfile, selectSession, sessionSignal } from "./sessionScope";
import { rememberRecoveryAccess } from "./recoveryAccess";
import { accessOfPath, activeOrganization, loginPathOf, parseAccess } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";

let session: AuthContextProps | undefined;

/// La sesión que volvió cuando los datos de la organización ya se habían mudado. La pantalla que la esperaba tiene versiones de
/// antes, así que no la usa: sus pedidos siguen con la que terminó, y cada uno responde que hay que recargar.
let outdated: { ended: string; resumed: string } | undefined;

/// Con qué datos de la organización se entró (`tenant_revision`): cambia cuando se mudan, y sin mudanzas no viene.
const dataRevision = (profile: User["profile"] | undefined) => String(profile?.tenant_revision ?? 0);

/// La sesión con la cookie del navegador, como al recargar, para el mismo acceso y la misma organización. OIDC compara la
/// cuenta (`validateSubOnSilentRenew`): la de otra persona nunca reemplaza a la de la pantalla.
async function resumeSession(): Promise<User | undefined> {
  const profile = session?.user?.profile;
  const access = parseAccess(profile?.access);
  if (!access) return undefined;
  const extraQueryParams: Record<string, string> = { access };
  if (access === "business" && typeof profile?.tenant_id === "string") extraQueryParams.tenant = profile.tenant_id;
  return (await session?.signinSilent({ forceIframeAuth: true, extraQueryParams })) ?? undefined;
}

/// Con algo sin guardar, la pantalla se queda hasta que la misma cuenta vuelva a ingresar. Si mientras tanto se mudaron los
/// datos de la organización, lo que esperaba falla sin repetirse, como con cualquier sesión de antes del mantenimiento.
async function keepScreen(endedToken: string, signInHref: string): Promise<string | ApiError | undefined> {
  const profile = session?.user?.profile;
  const access = parseAccess(profile?.access);
  if (!profile || !access || !hasUnsavedWork()) return undefined;
  const signal = sessionSignal();
  const resumed = await holdSession({ access, account: profile.sub, signInHref, resume: resumeSession, signal });
  signal.throwIfAborted();
  if (!resumed) {
    discardUnsavedWork();
    return undefined;
  }
  requireCurrentProfile(resumed.profile);
  if (dataRevision(resumed.profile) !== dataRevision(profile)) {
    outdated = { ended: endedToken, resumed: resumed.access_token };
    const organization = activeOrganization(queryClient.getQueryData<MeResponse>(currentUserQueryKey));
    return organizationReloadRequired(String(profile.tenant_id), organization?.name ?? "");
  }
  // Los permisos pudieron cambiar entre una sesión y la otra.
  void queryClient.invalidateQueries({ queryKey: currentUserQueryKey });
  return resumed.access_token;
}

// El puente está listo antes de la primera consulta que hagan los hijos.
const httpClientOptions = {
  getAccessToken: () => {
    requireCurrentProfile(session?.user?.profile);
    const token = session?.user?.access_token;
    return outdated && token === outdated.resumed ? outdated.ended : token;
  },
  renewAccessToken: async () => {
    const renewed = await session?.signinSilent();
    if (renewed) requireCurrentProfile(renewed.profile);
    return renewed?.access_token;
  },
  onSessionExpired: async (endedToken: string) => {
    const signal = sessionSignal();
    const returnUrl = `${globalThis.location.pathname}${globalThis.location.search}${globalThis.location.hash ?? ""}`;
    const storefront = siteOfHost(globalThis.location.host).kind === "storefront";
    // La puerta de empresa si la sesión era de empresa o si estaba en una ruta de empresa; si no, la de la persona.
    const sessionAccess = parseAccess(session?.user?.profile.access);
    const loginPath = loginPathOf(sessionAccess === "business" ? sessionAccess : accessOfPath(globalThis.location.pathname));
    const query = new URLSearchParams({ returnUrl, session: "expired" });
    // Mi cuenta vale en cualquier acceso: solo la sesión sabe que era de Plataforma.
    if (sessionAccess === "platform") query.set("access", sessionAccess);

    const resumed = storefront ? undefined : await keepScreen(endedToken, `${loginPath}?${query}&resume=1`);
    signal.throwIfAborted();
    if (resumed) return resumed;

    sessionExpiredNotice.remember();
    queryClient.clear();
    try {
      await session?.removeUser();
    } finally {
      if (session?.user) signal.throwIfAborted();
      if (storefront) await session?.signinRedirect({ extraQueryParams: { access: "consumer", prompt: "login" }, state: { returnTo: returnUrl } });
      else globalThis.location.assign(`${loginPath}?${query}`);
    }
    return undefined;
  },
};
configureHttpClient(httpClientOptions);

function onSigninCallback(): void {
  globalThis.history.replaceState({}, document.title, globalThis.location.pathname);
}

function HttpClientBridge({ children, rememberAccess }: { children: ReactNode; rememberAccess: boolean }) {
  const auth = useAuth();

  useLayoutEffect(() => {
    session = auth;
    selectSession(auth.user?.profile);
    if (rememberAccess && auth.isAuthenticated) rememberRecoveryAccess(auth.user?.profile.access, auth.user?.profile.tenant_id);
    configureHttpClient(httpClientOptions);
  }, [auth, rememberAccess]);

  // Renovar el token repinta el puente. Solo al desmontarlo termina también la espera de sus pedidos.
  useLayoutEffect(() => () => {
    session = undefined;
    outdated = undefined;
    selectSession(undefined);
  }, []);

  return <>{children}</>;
}

/** Vincula la sesión OIDC en memoria con los pedidos para que una pantalla pueda retomarlos solo en el perfil que los inició. */
export function AppAuthProvider({ children, authContext }: { children: ReactNode; authContext?: AuthContextProps }) {
  // Las pruebas y galerías usan su propia sesión HTTP. Solo OIDC decide qué acceso recuperar al recargar la pestaña.
  const content = <HttpClientBridge rememberAccess={!authContext}>{children}</HttpClientBridge>;
  return authContext
    ? <AuthContext.Provider value={authContext}>{content}</AuthContext.Provider>
    : <OidcProvider {...authConfig} onSigninCallback={onSigninCallback}>{content}</OidcProvider>;
}
