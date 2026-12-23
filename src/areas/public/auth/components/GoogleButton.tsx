import { useId, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useLoginChannels } from "@/shared/account/useLoginChannels";
import { AuthSeparator } from "./AuthSeparator";
import { AuthLink, AuthLinkRow } from "./AuthLink";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/button";
import googleMark from "@/assets/google-mark.svg";
import { effectiveCulture } from "@/shared/i18n";
import { browserTimeZone } from "@/shared/time/browserTimeZone";
import { getLoginMethods, loginMethodsQueryKey } from "../api/methods";
import { getGoogleSignupAntiforgery, googleSignupAntiforgeryQueryKey } from "../api/googleSignup";

export type GoogleButtonProps =
  | { mode: "login"; access: "consumer" | "business"; returnUrl: string; acceptedTerms?: never; onTermsRequired?: never; returnTo?: never }
  | { mode: "signup"; acceptedTerms: boolean; onTermsRequired: () => void; returnTo: string; access?: "consumer" | "business"; returnUrl?: never };

// El enlace solo elige la vista. La identidad la verifica Google y el alta requiere términos y antiforgery.
export function GoogleSignupLink({ access, returnUrl }: { access: "consumer" | "business"; returnUrl?: string }) {
  const { t } = useTranslation("auth");
  const { data } = useLoginChannels();
  if (!data?.channels.some((channel) => channel.key === "google")) return null;
  const query = new URLSearchParams({ channel: "google" });
  if (access === "consumer" && returnUrl) query.set("returnUrl", returnUrl);
  return <AuthLink className="mt-1 min-h-7 whitespace-normal underline" to={{
    pathname: access === "business" ? "/registro/empresa" : "/registro", search: query.toString(),
  }}>{t(access === "business" ? "login.registerBusinessGoogle" : "login.createGoogle")}</AuthLink>;
}

export function OtherSignupMethods({ children }: { children: ReactNode }) {
  const { t } = useTranslation("auth");
  const [params] = useSearchParams();
  const preferred = params.get("channel") === "google";
  const methods = useLoginChannels(preferred);
  if (!preferred) return children;
  if (methods.isPending) return null;
  if (!methods.data?.channels.some((channel) => channel.key === "google")) return children;
  const other = new URLSearchParams(params);
  other.delete("channel");
  return <AuthLinkRow><AuthLink replace to={{ search: other.toString() }}>{t("signup.otherMethod")}</AuthLink></AuthLinkRow>;
}

function GoogleMark() {
  return <img src={googleMark} className="size-4.5" alt="" aria-hidden="true" />;
}

function loginGoogleUrl(props: Extract<GoogleButtonProps, { mode: "login" }>): string {
  const query = new URLSearchParams({ returnUrl: props.returnUrl, access: props.access });
  return `/api/auth/external/google?${query}`;
}

export function GoogleButton(props: GoogleButtonProps) {
  const { t } = useTranslation("auth");
  const { data } = useQuery({ queryKey: loginMethodsQueryKey, queryFn: getLoginMethods, meta: { silent: true } });
  const available = data?.channels.some((channel) => channel.key === "google") === true;
  const formId = useId();
  const { data: csrf } = useQuery({
    queryKey: googleSignupAntiforgeryQueryKey,
    queryFn: getGoogleSignupAntiforgery,
    enabled: available && props.mode === "signup",
    meta: { silent: true },
  });
  if (!available) return null;

  const label = props.mode === "signup"
    ? t(props.access === "business" ? "businessSignup.google" : "signup.google")
    : t("login.google");
  // Botón secundario del tablero: letra de 14 (el principal, «Crear cuenta» o «Enviar código», es de 15) y el logo a
  // 10 del texto.
  const className = "w-full gap-2.5! border-[var(--borde2)] text-[0.875rem]! text-[var(--t1)]";
  if (props.mode === "signup") {
    const culture = effectiveCulture() ?? navigator.language;
    const timeZoneId = browserTimeZone();
    return <>
      <form id={formId} action="/api/auth/external/google" method="post" hidden>
        <input type="hidden" name="__RequestVerificationToken" value={csrf?.requestToken ?? ""} />
        <input type="hidden" name="signup" value="true" />
        <input type="hidden" name="acceptedTerms" value="true" />
        <input type="hidden" name="access" value={props.access ?? "consumer"} />
        <input type="hidden" name="returnTo" value={props.returnTo} />
        <input type="hidden" name="culture" value={culture} />
        {timeZoneId ? <input type="hidden" name="timeZoneId" value={timeZoneId} /> : null}
      </form>
      {/* No se apaga por los términos: sin la casilla, avisa debajo de ella y no sale (tablero Registro). */}
      <Button type="submit" form={formId} variant="outline" size="lg" className={className}
        disabled={!csrf?.requestToken}
        onClick={(event) => {
          if (props.acceptedTerms) return;
          event.preventDefault();
          props.onTermsRequired();
        }}><GoogleMark />{label}</Button>
    </>;
  }
  return <>
    <Button asChild variant="outline" size="lg" className={className}>
      <a href={loginGoogleUrl(props)}><GoogleMark />{label}</a>
    </Button>
    <AuthSeparator />
  </>;
}
