import { useCallback, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { AssistantProposalMark, useAssistantProposal, type AssistantProposal } from "@/shared/assistant-actions";
import { useAbandonOnLeave } from "@/shared/hooks/useAbandonOnLeave";
import { useListReturn } from "@/shared/hooks/useListReturn";
import type { ModuleContentProps, ModuleOrigin } from "@/shared/modules/types";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Page } from "@/shared/ui/Page";
import { requestAccess } from "../access";
import { RequestForm, type RecordingHost, type RequestRecording } from "../components/RequestForm";
import { useRequestScreen } from "../components/useRequestScreen";
import { requestProposal, requestProposalKey, type RequestProposal } from "../lib/requestProposal";
import { helpdeskPath, requestPath } from "../paths";

/** El marco conserva el borrador al navegar. Se descarta al enviarlo, al cancelarlo o con la identidad que lo abrió. */
export interface KeptDraft {
  onDirtyChange: (dirty: boolean) => void;
  discard: () => void;
}

interface NewRequestProps {
  recording?: RequestRecording;
  recordingHost?: RecordingHost;
  origin?: ModuleOrigin;
  kept?: KeptDraft;
}

/** El alta tiene su propia guarda de salida. Un cambio de identidad retira también esa guarda. */
export function NewRequestPage(props: Partial<ModuleContentProps> & NewRequestProps) {
  const { data: me } = useCurrentUser();
  if (!me?.activeTenantId || requestAccess(me) !== "allowed") return null;
  const name = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  const Editor = props.kept ? NewRequestEditor : ProposedRequest;
  return <Editor key={JSON.stringify([me.id, me.activeTenantId])} organization={name} recording={props.recording}
    recordingHost={props.recordingHost} origin={props.origin} kept={props.kept} />;
}

type Exit = Pick<ReturnType<typeof useAbandonOnLeave>, "canAct" | "allowNextNavigation">;

// El bloqueo solo pertenece a la superficie visible. Al navegar grabando, la ruta visitada puede usar su propia guarda.
function DraftGuard({ blocked, sending, cancel, target }: {
  blocked: boolean; sending: boolean; cancel: RefObject<(() => void) | null>; target: RefObject<Exit | null>;
}) {
  const { t } = useTranslation(["errors", "helpdeskNew"]);
  // El intento de salir corta el envío: el motivo se fija antes, no con el estado que queda después.
  const [asked, ask] = useState(false);
  const abandon = useCallback(() => {
    ask(sending);
    cancel.current?.();
  }, [cancel, sending]);
  const guard = useAbandonOnLeave(blocked, undefined, abandon);
  useImperativeHandle(target, () => guard, [guard]);
  return <ConfirmDialog open={guard.isBlocked} onOpenChange={open => { if (!open) guard.stay(); }}
    title={t(asked ? "helpdeskNew:leaveSending.title" : "errors:unsaved.title")}
    description={t(asked ? "helpdeskNew:leaveSending.description" : "errors:unsaved.description")}
    confirmLabel={t(asked ? "helpdeskNew:leaveSending.leave" : "errors:unsaved.leave")}
    cancelLabel={t("errors:unsaved.continueEditing")} destructive={!asked} onConfirm={guard.leave} />;
}

type EditorProps = NewRequestProps & { organization?: string };

/** Una propuesta del Asistente se edita aparte. No reemplaza ni hereda lo que la persona venía escribiendo. */
function ProposedRequest(props: EditorProps) {
  const { t } = useTranslation("helpdeskNew");
  const proposal = useAssistantProposal(requestProposalKey, requestProposal, undefined, undefined, { readReceipt: true });
  if (proposal.status === "loading" || proposal.status === "waiting") return <FormSkeleton zones={3} />;
  if (proposal.status !== "none" && proposal.status !== "ready") return <Page title={t("heading")}>
    <p role="status">{t(proposal.status === "applied" ? "proposal.applied" : "proposal.unavailable")}</p>
    <Link to={helpdeskPath}>{t("back")}</Link>
  </Page>;
  const ready = proposal.status === "ready" ? proposal : undefined;
  return <NewRequestEditor key={ready?.proposalId} {...props} proposal={ready} />;
}

function NewRequestEditor({ organization, recording, recordingHost, origin, kept, proposal }: EditorProps & {
  proposal?: Extract<AssistantProposal<RequestProposal>, { status: "ready" }>;
}) {
  const { t } = useTranslation(["helpdeskNew", "errors"]);
  const navigate = useNavigate();
  const back = useListReturn(helpdeskPath);
  const [isDirty, setDirty] = useState(false);
  const [isSending, setSending] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  const exit = useRef<Exit | null>(null);
  // La pantalla de origen es la del momento en que se abrió el borrador, aunque después se visiten otras.
  const [opened] = useState(origin);
  const screen = useRequestScreen(opened);
  const onDirtyChange = kept?.onDirtyChange;
  const changeDirty = useCallback((dirty: boolean) => {
    setDirty(dirty);
    onDirtyChange?.(dirty);
  }, [onDirtyChange]);

  function leave() {
    void navigate(back.to, { state: back.state });
    kept?.discard();
  }

  return <RequestForm proposal={proposal} recording={recording} recordingHost={recordingHost} {...screen}
    onCancel={() => { if (kept && isDirty) setCanceling(true); else leave(); }}
    onCreated={id => {
      // Una propuesta del Asistente tapó el borrador durante el envío. Ya se creó: no puede reaparecer listo para enviarse.
      if (!exit.current) { kept?.discard(); return; }
      if (!exit.current.canAct()) return;
      exit.current.allowNextNavigation();
      void navigate(requestPath(id) + back.to.slice(helpdeskPath.length), { replace: true });
      kept?.discard();
    }}
    page={{ setDirty: changeDirty, setSending, registerCancel: callback => { cancel.current = callback; }, render: (content, actions) => <>
      <Page title={t("heading")} titleAside={proposal && <AssistantProposalMark />} backTo={{ ...back, label: t("back") }}
        summary={organization} phoneSubtitle={organization} actions={actions}>{content}</Page>
      <DraftGuard blocked={kept ? isSending : isDirty} sending={!!kept && isSending} target={exit} cancel={cancel} />
      <ConfirmDialog open={canceling} onOpenChange={setCanceling} destructive title={t("errors:unsaved.title")}
        description={t("errors:unsaved.description")} confirmLabel={t("errors:unsaved.leave")}
        cancelLabel={t("errors:unsaved.continueEditing")} onConfirm={leave} />
    </> }} />;
}
