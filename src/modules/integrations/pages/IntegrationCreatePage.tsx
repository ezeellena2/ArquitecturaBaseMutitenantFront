import { KeyRound, Plug } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { activeOrganization } from "@/tenancy/access";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { Button } from "@/shared/ui/button";
import { Page } from "@/shared/ui/Page";
import { Section } from "@/shared/ui/Section";
import type { IntegrationCredentialCreated } from "../api/credentials";
import { IntegrationCredentialEditor } from "../components/IntegrationCredentialEditor";
import { IntegrationReview } from "../components/IntegrationReview";
import { IntegrationSecret } from "../components/IntegrationSecret";
import { IntegrationSteps, type IntegrationStep } from "../components/IntegrationSteps";
import type { CredentialFormValues } from "../lib/credentialForm";
import { integrationStackClass } from "../lib/layout";
import { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";
import { integrationListPath } from "../paths";

const formId = "integration-editor";

/**
 * V6C-C03 y C04: datos, revisión y entrega en la misma dirección. El formulario sigue montado mientras se revisa, así
 * «Volver» lo encuentra como estaba. El secreto vive solo en este componente: salir, volver o recargar lo borra.
 */
export function IntegrationCreatePage() {
  const { t } = useTranslation(["integrations", "common"]);
  const [review, setReview] = useState<CredentialFormValues>();
  const [secret, setSecret] = useState<IntegrationCredentialCreated>();
  const [invalidAttempts, setInvalidAttempts] = useState(0);
  const step: IntegrationStep = secret ? "delivery" : review ? "review" : "data";
  const { data: account } = useCurrentUser();
  const organization = activeOrganization(account)?.name;
  const navigate = useNavigate();
  const { to, state } = useListReturn(integrationListPath);
  const limit = useRetryAfterCountdown();
  const editor = useIntegrationCredentialEditor({ onSecret: setSecret, limit,
    onFieldError: () => { setReview(undefined); setInvalidAttempts((count) => count + 1); } });
  // Se creó en un intento anterior cuya respuesta se perdió: repetirla no vuelve a entregar el secreto.
  const alreadyIssued = editor.failure instanceof ApiError && editor.failure.code === "Integrations.Credential.SecretAlreadyIssued";
  useBreadcrumbLeaf(t(secret ? "secret.deliveryTitle" : "create"));
  const edit = useEditPage({ isDirty: !secret && !alreadyIssued && editor.form.formState.isDirty, error: editor.failure, errorMessage: editor.errorMessage,
    onSeeNew: editor.clearFailure, onContinueEditing: editor.clearFailure });

  const body = useRef<HTMLDivElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    (step === "delivery" ? copyButton : body).current?.focus();
  }, [step]);
  // Después del foco del paso: un dato rechazado, acá o en el servidor, lleva a su campo.
  useEffect(() => {
    if (invalidAttempts > 0) body.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalidAttempts]);

  const check = editor.form.handleSubmit((values) => { editor.clearFailure(); setReview(values); },
    () => setInvalidAttempts((count) => count + 1));
  const toList = () => { void navigate(integrationListPath, { replace: true }); };
  const leave = () => { void navigate(to, { replace: true, state }); };
  // Los botones de cada paso ocupan el mismo lugar. El segundo clic de un doble clic no crea sin revisar ni cierra la entrega.
  const once = (run: () => void) => (event: MouseEvent) => { if (event.detail <= 1) run(); };

  return <>
    <Page title={t(secret ? "secret.deliveryTitle" : "create")} phoneSubtitle={t("title")} phoneBody="gray" banner={edit.banner} footerActions
      backTo={{ to, state, label: t("title") }} cover={{ leading: secret ? <KeyRound className="size-5" /> : <Plug className="size-5" /> }}
      summary={secret ? secret.name : [organization, t("serviceAccess")].filter(Boolean).join(" · ")}
      actions={secret ? <Button type="button" onClick={once(toList)}>{t("common:actions.done")}</Button>
        : alreadyIssued ? <Button type="button" onClick={toList}>{t("form.seeIntegrations")}</Button>
        : review ? <>
          <Button type="button" variant="outline" disabled={editor.pending} onClick={() => { editor.clearFailure(); setReview(undefined); }}>{t("common:actions.back")}</Button>
          <Button type="button" pending={editor.pending} disabled={limit.isRunning} onClick={once(() => { void editor.submit(); })}>{limit.label ?? t("form.create")}</Button>
        </> : <>
          <Button type="button" variant="outline" onClick={leave}>{t("common:actions.cancel")}</Button>
          <Button type="submit" form={formId}>{t("form.check")}</Button>
        </>}>
      <div className={integrationStackClass}>
        <IntegrationSteps current={step} />
        {edit.formError}
        <div ref={body} tabIndex={-1} role="group" aria-label={t(`steps.${step}`)} className="outline-none">
          {secret ? <Section title={t("secret.once")} headingIcon={<KeyRound className="size-4" />}>
            <div className="flex flex-col gap-3.5 p-4 md:p-5"><IntegrationSecret credential={secret} copyRef={copyButton} /></div>
          </Section> : <>
            {review ? <IntegrationReview values={review} /> : null}
            <div hidden={Boolean(review)}><IntegrationCredentialEditor editor={editor} formId={formId} onSubmit={check} /></div>
          </>}
        </div>
      </div>
    </Page>
    {/* Una salida frenada mientras se creaba no puede tapar el secreto: ya no hay nada sin guardar. */}
    {secret || alreadyIssued ? null : edit.leaveDialog}
  </>;
}
