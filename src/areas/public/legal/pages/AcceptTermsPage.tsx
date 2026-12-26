import { zodResolver } from "@hookform/resolvers/zod";
import type { TFunction } from "i18next";
import { Check, ExternalLink, FileText } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { Trans, useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { announceLegalAccepted } from "@/auth/legalAcceptedChannel";
import { resumeLegalTab } from "@/auth/resumeLegalTab";
import { openerPath } from "@/auth/sessionHold";
import { currentUserQueryKey, useCurrentUser } from "@/auth/useCurrentUser";
import { useSignOut } from "@/auth/useSignOut";
import { AuthEyebrow } from "@/layouts/components/AuthEyebrow";
import { AuthStatus } from "@/layouts/components/AuthStatus";
import { LogOutIcon } from "@/shared/ui/icons";
import { AuthLayout } from "@/layouts/AuthLayout";
import { ApiError } from "@/shared/api/ApiError";
import { accountPagePaths } from "@/shared/api/accountContract";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { clearAccessError } from "@/shared/api/accessErrorStore";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import type { AcceptLegalRequest } from "@/shared/api/types";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { PageLoading } from "@/shared/ui/PageLoading";
import { acceptLegalDocuments } from "../api/acceptance";
import { homeOf } from "@/tenancy/access";

/// Lo que se valida antes de mandar: la casilla de aceptación, con el texto del tablero Aceptar-Terminos.
function acceptFormSchema(t: TFunction) {
  return z.object({ accepted: z.boolean().refine(Boolean, t("legal:accept.acceptRequired")) });
}

type AcceptForm = z.infer<ReturnType<typeof acceptFormSchema>>;

/// «Actualizamos los términos» (tablero Aceptar-Terminos), con React Hook Form y zod como el editor de Roles: «Aceptar y
/// seguir» no se apaga; sin la casilla, la aceptación se pide debajo de ella y se va al marcarla.
export function AcceptTermsPage() {
  const { t } = useTranslation(["legal", "errors"]);
  const { data, isPending, refetch } = useCurrentUser();
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const schema = useMemo(() => acceptFormSchema(t), [t]);
  // La casilla no se vuelve a revisar al tocarla: el aviso se va con el cambio (`clearErrors`) y vuelve solo al enviar.
  const form = useForm<AcceptForm>({ resolver: zodResolver(schema), defaultValues: { accepted: false }, reValidateMode: "onSubmit" });
  const [failure, setFailure] = useState<string | null>(null);
  // Abierta desde otra pestaña que espera con algo sin guardar (`auth/legalHold.ts`). Si allá ya eligió salir sin guardar,
  // quedó en esta misma dirección: esta sigue a destino.
  const [resumesOtherTab] = useState(() => {
    const requested = new URLSearchParams(location.search).get("resume") === "1";
    const opener = openerPath();
    return (requested || resumeLegalTab.isSet()) && opener !== null && !opener?.startsWith(accountPagePaths.acceptLegal);
  });
  const [resumed, setResumed] = useState(false);
  const announced = useRef(false);
  const request = useIdempotentMutation((value: AcceptLegalRequest, key) => acceptLegalDocuments(value, key), { meta: { handlesError: true } });
  const fallback = homeOf(data?.access ?? "consumer");
  const candidate: unknown = location.state?.returnTo;
  const returnTo = typeof candidate === "string" && candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\") && !candidate.startsWith("/aceptar-terminos") ? candidate : fallback;
  const documents = data?.pendingLegalDocuments ?? [];
  // Al cambiar los documentos en otra pestaña, quitar la marca antes de pintar la versión nueva.
  // Solo se reinicia el campo para conservar el aviso de conflicto del servidor.
  const revision = JSON.stringify([data?.id, documents.map(({ id, version }) => [id, version])]);
  const { resetField } = form;
  useLayoutEffect(() => { resetField("accepted"); }, [revision, resetField]);
  useEffect(() => {
    if (resumesOtherTab && !resumed) resumeLegalTab.remember();
  }, [resumesOtherTab, resumed]);
  useEffect(() => {
    if (!data || documents.length > 0 || !resumesOtherTab || resumed || announced.current) return;
    announced.current = true;
    clearAccessError();
    announceLegalAccepted(data.access, data.id);
    resumeLegalTab.forget();
    if (openerPath()) globalThis.close();
  }, [data, documents.length, resumesOtherTab, resumed]);
  const terms = documents.find((document) => document.kind === "Terms");
  const privacy = documents.find((document) => document.kind === "Privacy");
  const acceptError = form.formState.errors.accepted?.message;

  const submit = form.handleSubmit(() => {
    setFailure(null);
    request.mutate({ documents: documents.map((document) => ({ id: document.id, version: document.version })) }, {
      onSuccess: async () => {
        clearAccessError();
        await queryClient.invalidateQueries({ queryKey: currentUserQueryKey });
        if (data) announceLegalAccepted(data.access, data.id);
        if (resumesOtherTab) {
          resumeLegalTab.forget();
          setResumed(true);
          if (openerPath()) globalThis.close();
        } else {
          void navigate(returnTo, { replace: true });
        }
      },
      onError: (error) => {
        setFailure(apiErrorMessage(error, t));
        if (error instanceof ApiError && error.code === "Legal.Document.VersionChanged") { form.reset({ accepted: false }); void refetch(); }
      },
    });
  });

  async function leave() {
    if (!(await signOut())) setFailure(t("errors:server"));
  }
  if (isPending) return <PageLoading />;
  if (!data) return <LoadErrorPage standalone onRetry={() => { void refetch(); }} />;
  if (resumed || (resumesOtherTab && documents.length === 0)) {
    return <AuthLayout access={data.access === "business" ? "business" : "consumer"} brandPanel="blank">
      <AuthStatus icon={Check} tone="ok" title={t("legal:accept.resumedTitle")} detail={t("legal:accept.resumedDetail")}
        actions={<Button type="button" variant="outline" size="lg" onClick={() => { void navigate(returnTo, { replace: true }); }}>{t("legal:accept.resumedStay")}</Button>} />
    </AuthLayout>;
  }
  if (documents.length === 0) { clearAccessError(); return <Navigate to={returnTo} replace />; }
  return <AuthLayout access={data.access === "business" ? "business" : "consumer"} brandPanel="blank">
    <form noValidate className="flex flex-col gap-5.5" onSubmit={(event) => { void submit(event); }}>
      <div>
        <AuthEyebrow>{t("legal:accept.eyebrow")}</AuthEyebrow>
        <h1 className="text-[1.5rem] leading-[1.2] font-bold tracking-[-0.02em]">{t("legal:accept.title")}</h1>
        {terms && privacy ? <p className="mt-2 text-sm leading-normal text-[var(--t2)]">{t("legal:accept.bothChanged")}</p> : null}
      </div>
      <div className="divide-y divide-[var(--borde)] rounded-2xl border border-[var(--borde)] px-3.5">
        {documents.map((document) => {
          const isTerms = document.kind === "Terms";
          return <Link key={document.id} to={isTerms ? "/terminos" : "/privacidad"} target="_blank" rel="noopener"
            className="flex items-center gap-3 py-4 text-sm hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]">
            <FileText aria-hidden="true" className="size-4.5 shrink-0 text-[var(--marca-tx)]" />
            <span className="min-w-0 flex-1 wrap-anywhere">
              {terms && privacy ? <>
                <span className="block font-semibold">{t(isTerms ? "legal:documents.terms" : "legal:documents.privacy")}</span>
                <span className="mt-1 block text-[0.8125rem] text-[var(--t2)]">{t("legal:accept.version", { version: document.version })}</span>
              </> : <Trans ns="legal" i18nKey={isTerms ? "accept.termsChanged" : "accept.privacyChanged"}
                values={{ termsVersion: terms?.version, privacyVersion: privacy?.version }}
                components={{ terms: <strong className="font-semibold" />, privacy: <strong className="font-semibold" /> }} />}
            </span>
            <ExternalLink aria-hidden="true" className="size-4 shrink-0 text-[var(--t2)]" />
          </Link>;
        })}
      </div>
      <label className="flex items-start gap-2.5 text-[0.875rem] leading-normal"><input type="checkbox" {...form.register("accepted", { onChange: () => form.clearErrors("accepted") })} className="mt-0.5 size-4.5 shrink-0 accent-[var(--marca)]" /><span><Trans ns="legal" i18nKey="accept.agreement" components={{ terms: <Link to="/terminos" target="_blank" rel="noopener" className="font-semibold text-[var(--marca-tx)] hover:underline" />, privacy: <Link to="/privacidad" target="_blank" rel="noopener" className="font-semibold text-[var(--marca-tx)] hover:underline" /> }} /></span></label>
      {acceptError ? <p role="alert" className="-mt-4 text-[0.8125rem] text-[var(--peligro)]">{acceptError}</p> : null}
      <FormError message={failure} />
      <div className="flex flex-col gap-2.5"><Button type="submit" size="lg" pending={request.isPending} pendingLabel={t("legal:accept.accepting")}>{t("legal:accept.continue")}</Button><Button type="button" size="lg" variant="outline" onClick={() => { void leave(); }}><LogOutIcon className="size-4.5" />{t("legal:accept.signOut")}</Button></div>
    </form>
  </AuthLayout>;
}
