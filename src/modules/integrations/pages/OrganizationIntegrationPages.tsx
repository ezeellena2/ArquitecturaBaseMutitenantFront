import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { daysUntil } from "@/shared/time/serverClock";
import { homeOf } from "@/tenancy/access";
import { credentialKey, credentialsKey, fetchIntegrationCredential, type IntegrationCredentialCreated, type IntegrationCredentialDetail } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { IntegrationCredentialEditor } from "../components/IntegrationCredentialEditor";
import { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";
import { IntegrationFeedback } from "../components/IntegrationFeedback";
import { integrationStatusTones } from "../lib/tones";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { integrationListPath, integrationSettingsPath } from "../paths";
import { OrganizationIntegrationInventory } from "./OrganizationIntegrationSettings";

const formId = "integration-editor";

function useIntegrationBack() {
  const { phone } = useAppChrome();
  const { t } = useTranslation(["integrations", "settings"]);
  return phone ? { to: integrationListPath, label: t("title") } : { to: integrationSettingsPath, label: t("settings:title") };
}

export function IntegrationCreatePage() {
  const { t } = useTranslation(["integrations", "settings", "common"]);
  const [secret, setSecret] = useState<IntegrationCredentialCreated>();
  const navigate = useNavigate();
  const back = useIntegrationBack();
  const { phone } = useAppChrome();
  const limit = useRetryAfterCountdown();
  const editor = useIntegrationCredentialEditor({ onSecret: setSecret, limit });
  useBreadcrumbLeaf(t(secret ? "settings:title" : "create"));
  const edit = useEditPage({ isDirty: !secret && editor.form.formState.isDirty, error: editor.failure, errorMessage: editor.errorMessage,
    onSeeNew: editor.clearFailure, onContinueEditing: editor.clearFailure });
  const cancel = () => { void navigate(back.to, { replace: true }); };
  if (secret) {
    const issued = <IntegrationSecretDialog credential={secret} onClose={() => { setSecret(undefined); cancel(); }} />;
    return phone ? <OrganizationIntegrationInventory standalone>{issued}</OrganizationIntegrationInventory>
      : <Page title={t("settings:title")}><OrganizationIntegrationInventory />{issued}</Page>;
  }
  return <>
    <Page title={t("create")} phoneSubtitle={t("title")} backTo={back} banner={edit.banner}
      actions={<><Button variant="outline" disabled={editor.pending} onClick={cancel}>{t("common:actions.cancel")}</Button>
        <Button type="submit" form={formId} pending={editor.pending} disabled={limit.isRunning}>{limit.label ?? t("form.create")}</Button></>}>
      {edit.formError}
      <IntegrationCredentialEditor editor={editor} formId={formId} />
    </Page>
    {edit.leaveDialog}
  </>;
}

export function IntegrationDetailPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation(["integrations", "settings"]);
  const read = useQuery({ queryKey: credentialKey(id), queryFn: ({ signal }) => fetchIntegrationCredential(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(read.data?.name);
  const back = useIntegrationBack();
  if (read.isPending) return <PageLoading />;
  if (!read.data) return isNotFoundError(read.error)
    ? <NotFoundPage homePath={homeOf("business")} screen={t("title")} back={back} />
    : <LoadErrorPage onRetry={() => { void read.refetch(); }} screen={t("title")} back={back} />;
  return <IntegrationDetail key={read.data.id} credential={read.data} reload={async () => (await read.refetch()).data} />;
}

function IntegrationDetail({ credential, reload }: { credential: IntegrationCredentialDetail; reload: () => Promise<IntegrationCredentialDetail | undefined> }) {
  const { t } = useTranslation(["integrations", "settings"]);
  const client = useQueryClient();
  const [secret, setSecret] = useState<{ credential: IntegrationCredentialCreated; trigger?: HTMLElement | null }>();
  const [action, setAction] = useState<CredentialAction | null>(null);
  const back = useIntegrationBack();
  const rowActions = useCredentialRowActions(setAction);
  const limit = useRetryAfterCountdown();
  const editor = useIntegrationCredentialEditor({ credential, limit, onSecret: (value) => setSecret({ credential: value }),
    onSaved: () => toastSuccess(t("form.saved")) });
  const { isDirty } = editor.form.formState;
  const edit = useEditPage({ isDirty, error: editor.failure, errorMessage: editor.errorMessage, onContinueEditing: editor.clearFailure,
    conflict: { message: t("form.conflict"), seeNew: t("form.review") },
    onSeeNew: () => { void reload().then((fresh) => { if (fresh) { editor.resetTo(fresh); editor.clearFailure(); } }); },
  });
  const { phone } = useAppChrome();
  const revoked = credential.status === "revoked";
  const canChange = !revoked && !editor.pending;
  function refresh() {
    // Si el formulario está limpio, una acción propia puede avanzar su versión sin pedir que se descarten datos;
    // si está sucio, conserva su base y el próximo guardado revisa la concurrencia.
    void client.invalidateQueries({ queryKey: credentialsKey() });
    if (!isDirty) void reload().then((fresh) => { if (fresh) editor.resetTo(fresh); });
  }
  const fields = <IntegrationCredentialEditor editor={editor} credential={credential} formId={formId} />;
  const data = <IntegrationMetadata credential={credential} phone={phone} />;
  const feedback = <IntegrationFeedback id={credential.id} />;
  return <>
    <Page title={credential.name} backTo={back} banner={edit.banner} phoneSubtitle={t("title")}
      status={<StatusBadge tones={integrationStatusTones} value={credential.status} />}
      moreActions={revoked ? undefined : { label: t("rowActions", { name: credential.name }), items: rowActions(credential) }}
      actions={revoked ? undefined : <>
        <Button type="button" variant="outline" disabled={!isDirty || !canChange} onClick={() => { editor.resetTo(credential); editor.clearFailure(); }}>{t("form.discard")}</Button>
        <Button type="submit" form={formId} disabled={!isDirty || limit.isRunning} pending={editor.pending}>{limit.label ?? t("form.save")}</Button>
      </>}>
      <div className="flex flex-col gap-3.5 md:gap-4">
        {edit.formError}
        {phone ? <>{data}{feedback}{revoked ? null : fields}</> : <>{fields}{data}{feedback}</>}
      </div>
    </Page>
    {edit.leaveDialog}
    {action ? <IntegrationCredentialActions action={action} onClose={() => setAction(null)}
      onSecret={(value) => { setSecret({ credential: value, trigger: action.trigger }); refresh(); }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: credential.name })); refresh(); }} /> : null}
    {secret ? <IntegrationSecretDialog credential={secret.credential} rotated onClose={() => setSecret(undefined)} returnFocusTo={secret.trigger} /> : null}
  </>;
}

function IntegrationMetadata({ credential, phone }: { credential: IntegrationCredentialDetail; phone: boolean }) {
  const { t } = useTranslation("integrations");
  const days = credential.status === "active" ? daysUntil(credential.expiresAtUtc) : undefined;
  const mobileRoles = credential.roles.map(({ roleName, companyName }) => companyName
    ? t("roleInCompany", { role: roleName, company: companyName }) : roleName).join(", ");
  return <Section title={t(phone ? "form.integration" : "metadata.title")} phone="inset">
    <DetailGrid flush={!phone} phone={phone} className={phone ? "m-4" : undefined} items={[
      ...(phone ? [{ key: "status", label: t("columns.status"), value: <StatusBadge tones={integrationStatusTones} value={credential.status} /> }] : []),
      { key: "secret", label: t("columns.secret"), value: `…${credential.last4}` },
      { key: "expires", label: t("columns.expires"), value: <DateText value={credential.status === "revoked" ? null : credential.expiresAtUtc} /> },
      { key: "lastUsed", label: t("columns.lastUsed"), value: credential.lastUsedAtUtc ? <DateText value={credential.lastUsedAtUtc} kind="dateTime" /> : t("neverUsed") },
      ...(phone ? [{ key: "roles", label: t("columns.roles"), value: mobileRoles || t("form.noRoles") }] : [
        { key: "creator", label: t("metadata.creator"), value: credential.createdBy.name },
        { key: "created", label: t("metadata.created"), value: <DateText value={credential.createdAtUtc} kind="dateTime" /> },
      ]),
      ...(credential.revokedAtUtc ? [{ key: "revoked", label: t("metadata.revoked"), value: <DateText value={credential.revokedAtUtc} kind="dateTime" /> }] : []),
    ]} />
    {credential.status === "expired" || days !== undefined && days <= 7 ? <div className="p-3"><Banner tone="warning">
      {t(credential.status === "expired" ? "metadata.expired" : "metadata.expiring")}
    </Banner></div> : null}
  </Section>;
}
