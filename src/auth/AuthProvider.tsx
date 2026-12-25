import { useLayoutEffect, type ReactNode } from "react";
import { AuthProvider as OidcProvider, useAuth, type AuthContextProps } from "react-oidc-context";
import { configureHttpClient } from "@/shared/api/httpClient";
import { queryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { discardUnsavedWork, hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { authConfig } from "./authConfig";
import { rememberExpiredSessionNotice } from "./sessionExpiredNotice";
import { holdSession } from "./sessionHold";
import { rememberRecoveryAccess } from "./recoveryAccess";
import { accessOfPath, loginPathOf, parseAccess } from "@/tenancy/access";
import { siteOfHost } from "@/tenancy/publicSite";

let session: AuthContextProps | undefined;

/// La sesión con la cookie del navegador, como al recargar, para el mismo acceso y la misma organización. OIDC compara la
/// cuenta (`validateSubOnSilentRenew`): la de otra persona nunca reemplaza a la de la pantalla.
async function resumeSession(): Promise<string | undefined> {
  const profile = session?.user?.profile;
  const access = parseAccess(profile?.access);
  if (!access) return undefined;
  const extraQueryParams: Record<string, string> = { access };
  if (access === "business" && typeof profile?.tenant_id === "string") extraQueryParams.tenant = profile.tenant_id;
  return (await session?.signinSilent({ forceIframeAuth: true, extraQueryParams }))?.access_token;
}

/// Con algo sin guardar, la pantalla se queda hasta que la misma cuenta vuelva a ingresar.
async function keepScreen(signInHref: string): Promise<string | undefined> {
  const profile = session?.user?.profile;
  const access = parseAccess(profile?.access);
  if (!profile || !access || !hasUnsavedWork()) return undefined;
  const token = await holdSession({ access, account: profile.sub, signInHref, resume: resumeSession });
  // Los permisos pudieron cambiar entre una sesión y la otra.
  if (token) void queryClient.invalidateQueries({ queryKey: currentUserQueryKey });
  else discardUnsavedWork();
  return token;
}

// El puente está listo antes de la primera consulta que hagan los hijos.
const httpClientOptions = {
  getAccessToken: () => session?.user?.access_token,
  renewAccessToken: async () => (await session?.signinSilent())?.access_token,
  onSessionExpired: async () => {
    const returnUrl = `${globalThis.location.pathname}${globalThis.location.search}${globalThis.location.hash ?? ""}`;
    const storefront = siteOfHost(globalThis.location.host).kind === "storefront";
    // La puerta de empresa si la sesión era de empresa o si estaba en una ruta de empresa; si no, la de la persona.
    const sessionAccess = parseAccess(session?.user?.profile.access);
    const loginPath = loginPathOf(sessionAccess === "business" ? sessionAccess : accessOfPath(globalThis.location.pathname));
    const query = new URLSearchParams({ returnUrl, session: "expired" });
    // Mi cuenta vale en cualquier acceso: solo la sesión sabe que era de Plataforma.
    if (sessionAccess === "platform") query.set("access", sessionAccess);

    const resumedToken = storefront ? undefined : await keepScreen(`${loginPath}?${query}&resume=1`);
    if (resumedToken) return resumedToken;

    rememberExpiredSessionNotice();
    queryClient.clear();
    try {
      await session?.removeUser();
    } finally {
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

function HttpClientBridge({ children }: { children: ReactNode }) {
  const auth = useAuth();

  useLayoutEffect(() => {
    session = auth;
    if (auth.isAuthenticated) rememberRecoveryAccess(auth.user?.profile.access);
    configureHttpClient(httpClientOptions);
    return () => { session = undefined; };
  }, [auth]);

  return <>{children}</>;
}

export function AppAuthProvider({ children }: { children: ReactNode }) {
  return (
    <OidcProvider {...authConfig} onSigninCallback={onSigninCallback}>
      <HttpClientBridge>{children}</HttpClientBridge>
    </OidcProvider>
  );
}
