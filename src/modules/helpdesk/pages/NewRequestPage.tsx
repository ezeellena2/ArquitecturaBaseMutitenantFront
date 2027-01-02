import { useImperativeHandle, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { AssistantProposalMark, useAssistantProposal } from "@/shared/assistant-actions";
import { useEditPage, type EditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import type { ModuleContentProps } from "@/shared/modules/types";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { requestAccess } from "../access";
import { RequestForm, type RecordingHost, type RequestRecording } from "../components/RequestForm";
import { requestProposal, requestProposalKey } from "../lib/requestProposal";
import { helpdeskPath, requestPath } from "../paths";

/** El alta tiene su propia guarda de salida. Un cambio de identidad retira también esa guarda. */
export function NewRequestPage({ recording, recordingHost }: Partial<ModuleContentProps> & {
  recording?: RequestRecording; recordingHost?: RecordingHost;
}) {
  const { data: me } = useCurrentUser();
  if (!me?.activeTenantId || requestAccess(me) !== "allowed") return null;
  const name = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  return <NewRequestEditor key={JSON.stringify([me.id, me.activeTenantId])} organization={name} recording={recording} recordingHost={recordingHost} />;
}

// El bloqueo solo pertenece a la superficie visible. Al navegar grabando, la ruta visitada puede usar su propia guarda.
function DraftGuard({ dirty, cancel, target }: {
  dirty: boolean; cancel: RefObject<(() => void) | null>; target: RefObject<EditPage | null>;
}) {
  const edit = useEditPage({
    isDirty: dirty, error: null, onSeeNew: () => {}, onContinueEditing: () => {},
    onNavigationAttempt: () => cancel.current?.(),
  });
  useImperativeHandle(target, () => edit, [edit]);
  return edit.leaveDialog;
}

function NewRequestEditor({ organization, recording, recordingHost }: {
  organization?: string; recording?: RequestRecording; recordingHost?: RecordingHost;
}) {
  const { t } = useTranslation("helpdeskNew");
  const navigate = useNavigate();
  const back = useListReturn(helpdeskPath);
  const [isDirty, setDirty] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  const edit = useRef<EditPage | null>(null);
  const proposal = useAssistantProposal(requestProposalKey, requestProposal, undefined, undefined, { readReceipt: true });
  if (proposal.status === "loading" || proposal.status === "waiting") return <FormSkeleton zones={3} />;
  if (proposal.status !== "none" && proposal.status !== "ready") return <Page title={t("heading")}>
    <p role="status">{t(proposal.status === "applied" ? "proposal.applied" : "proposal.unavailable")}</p>
    <Link to={helpdeskPath}>{t("back")}</Link>
  </Page>;
  const ready = proposal.status === "ready" ? proposal : undefined;
  return <RequestForm key={ready?.proposalId} proposal={ready} recording={recording} recordingHost={recordingHost}
    onCancel={() => { void navigate(back.to, { state: back.state }); }}
    onCreated={id => {
      if (!edit.current?.canAct()) return;
      edit.current.allowNextNavigation();
      void navigate(requestPath(id) + back.to.slice(helpdeskPath.length), { replace: true });
    }}
    page={{ setDirty, registerCancel: callback => { cancel.current = callback; }, render: (content, actions) => <>
      <Page title={t("heading")} titleAside={ready && <AssistantProposalMark />} backTo={{ ...back, label: t("back") }}
        summary={organization} phoneSubtitle={organization} actions={actions}>{content}</Page>
      <DraftGuard dirty={isDirty} target={edit} cancel={cancel} />
    </> }} />;
}
