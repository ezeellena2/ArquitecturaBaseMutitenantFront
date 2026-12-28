import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plug, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { isNotFoundError } from "@/shared/api/errorMessage";
import { useRetryAfterCountdown } from "@/shared/api/useRetryAfterCountdown";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { Button } from "@/shared/ui/button";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page } from "@/shared/ui/Page";
import { PageLoading } from "@/shared/ui/PageLoading";
import { Section } from "@/shared/ui/Section";
import { toastSuccess } from "@/shared/ui/sonner";
import { activeOrganization, homeOf } from "@/tenancy/access";
import { credentialKey, credentialsKey, fetchIntegrationCredential, type IntegrationCredentialCreated, type IntegrationCredentialDetail } from "../api/credentials";
import { IntegrationCredentialActions } from "../components/IntegrationCredentialActions";
import { IntegrationCredentialEditor } from "../components/IntegrationCredentialEditor";
import { IntegrationFeedback } from "../components/IntegrationFeedback";
import { IntegrationSecretDialog } from "../components/IntegrationSecretDialog";
import { IntegrationAccessGrid, IntegrationStatusNotice } from "../components/IntegrationSummary";
import { credentialRolesByScope } from "../lib/credentialRoles";
import { integrationStackClass } from "../lib/layout";
import { integrationStatus, integrationStatusTones } from "../lib/tones";
import { useCredentialRowActions, type CredentialAction } from "../lib/useCredentialRowActions";
import { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";
import { integrationConnectPath, integrationListPath } from "../paths";

const formId = "integration-editor";

function useIntegrationBack() {
  const { t } = useTranslation("integrations");
  return { ...useListReturn(integrationListPath), label: t("title") };
}

/** Muestra una integración de la organización, sus roles y comentarios para administrar su acceso. */
export function IntegrationDetailPage() {
  const { id = "" } = useParams();
  const { t } = useTranslation("integrations");
  const read = useQuery({ queryKey: credentialKey(id), queryFn: ({ signal }) => fetchIntegrationCredential(id, signal),
    enabled: Boolean(id), meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(read.data?.name);
  const back = useIntegrationBack();
  if (read.isPending) return <PageLoading />;
  if (!read.data) return isNotFoundError(read.error)
    ? <NotFoundPage homePath={homeOf("business")} back={back} />
    : <LoadErrorPage onRetry={() => { void read.refetch(); }} screen={t("title")} back={back} />;
  return <IntegrationDetail key={read.data.id} credential={read.data} reload={async () => (await read.refetch()).data} />;
}

function IntegrationDetail({ credential, reload }: { credential: IntegrationCredentialDetail; reload: () => Promise<IntegrationCredentialDetail | undefined> }) {
  const { t } = useTranslation("integrations");
  const client = useQueryClient();
  const { data: account } = useCurrentUser();
  const organization = activeOrganization(account)?.name;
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
  const revoked = credential.status === "revoked";
  const canChange = !revoked && !editor.pending;
  const scopes = credentialRolesByScope(credential.roles).map(({ company }) => company ?? organization).filter(Boolean).join(", ");
  function refresh() { void client.invalidateQueries({ queryKey: credentialsKey() }); }
  return <>
    <Page title={credential.name} backTo={back} banner={edit.banner} phoneBody="gray" phoneSubtitle={t("title")} footerActions
      cover={{ leading: <Plug className="size-5" /> }}
      summary={<span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusBadge tones={integrationStatusTones} value={integrationStatus(credential)} className="rounded-full bg-[var(--superficie)] px-2 py-0.5" />{scopes}
      </span>}
      moreActions={revoked ? undefined : { label: t("rowActions", { name: credential.name }), items: rowActions(credential) }}
      actions={revoked ? undefined : <>
        <Button type="button" variant="outline" disabled={!isDirty || !canChange} onClick={() => { editor.resetTo(credential); editor.clearFailure(); }}>{t("form.discard")}</Button>
        <Button type="submit" form={formId} disabled={!isDirty || limit.isRunning} pending={editor.pending}>{limit.label ?? t("form.save")}</Button>
      </>}>
      <div className={integrationStackClass}>
        {edit.formError}
        <IntegrationStatusNotice credential={credential} />
        <Section title={t("metadata.title")} headingIcon={<ShieldCheck className="size-4" />}>
          <div className="px-4 py-1 md:px-5"><IntegrationAccessGrid credential={credential} omitRoles /></div>
          <div className="px-4 pb-4 md:px-5">
            <Button asChild variant="outline" className="max-md:w-full">
              <Link to={`${integrationConnectPath}?credentialId=${encodeURIComponent(credential.id)}`}>{t("connect.title")}</Link>
            </Button>
          </div>
        </Section>
        <IntegrationCredentialEditor editor={editor} credential={credential} formId={formId} />
        <IntegrationFeedback id={credential.id} />
      </div>
    </Page>
    {edit.leaveDialog}
    {action ? <IntegrationCredentialActions action={action} onClose={() => setAction(null)}
      onSecret={(value) => {
        // Rotar es una escritura propia: el formulario sigue desde la versión que respondió y conserva lo que se esté editando.
        editor.wrote(action.row.version, value.version, undefined);
        setSecret({ credential: value, trigger: action.trigger }); refresh();
      }}
      onRevoked={() => { toastSuccess(t("revoke.removed", { name: credential.name })); refresh(); }} /> : null}
    {secret ? <IntegrationSecretDialog credential={secret.credential} rotated onClose={() => setSecret(undefined)} returnFocusTo={secret.trigger} /> : null}
  </>;
}
