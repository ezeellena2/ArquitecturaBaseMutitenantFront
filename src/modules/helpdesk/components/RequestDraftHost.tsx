/** F14. El pedido vive en el marco del acceso. Al navegar solo se desmonta su superficie de edición. */
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useLocation, useNavigate } from "react-router";
import { sessionSignal } from "@/auth/sessionScope";
import { assistantProposalParam } from "@/shared/assistant-actions";
import { useUnsavedWork } from "@/shared/hooks/useUnsavedWork";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import type { ModuleErrorProps } from "@/shared/modules/types";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { activeOrganization } from "@/tenancy/access";
import { guardProfileSwitch, type ProfileSwitch } from "@/tenancy/profileSwitchGuard";
import { useProfiles } from "@/tenancy/useProfiles";
import { NewRequestPage } from "../pages/NewRequestPage";
import { ReportProblem } from "./ReportProblem";
import type { RecordingHost } from "./RequestForm";

/**
 * La página conserva lo escrito mientras se visitan otras pantallas del mismo acceso. Una propuesta del Asistente se abre
 * aparte, sobre ese borrador, y no se conserva al salir.
 */
export function RequestDraftHost(props: ModuleErrorProps) {
  const { draft } = props;
  const here = useLocation();
  const proposing = new URLSearchParams(here.search).has(assistantProposalParam);
  const [keeps] = useState(() => !!draft?.page && !!draft.keep && !proposing);
  const [path] = useState(here.pathname);
  const [busy, setBusy] = useState(false);
  const [revision, reset] = useState(0);
  const retain = draft?.retain;
  const proposalDraft = useMemo(() => retain && {
    page: true, retain: (value: boolean) => { setBusy(value); retain(value); },
  }, [retain]);
  if (!keeps || !draft) return <DraftHost {...props} />;
  const proposal = busy || proposing && here.pathname === path;
  return <>
    <DraftHost {...props} keeps draft={{ ...draft, covered: draft.covered || proposal }} />
    {proposal && proposalDraft && <DraftHost key={revision} {...props} draft={{ ...proposalDraft, covered: draft.covered, origin: draft.origin }}
      onClose={() => { proposalDraft.retain(false); reset(value => value + 1); }} />}
  </>;
}

function DraftHost({ keeps, ...props }: ModuleErrorProps & { keeps?: boolean }) {
  const { draft, onClose } = props;
  const { t } = useTranslation(["helpdeskRequests", "helpdeskNew"]);
  const here = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { account, profiles } = useProfiles();
  const [origin] = useState(here);
  const [session] = useState(sessionSignal);
  const [capturing, setCapturing] = useState(false);
  const [returning, setReturning] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [switching, setSwitching] = useState<ProfileSwitch>();
  const away = here.pathname !== origin.pathname;
  const retain = draft?.retain;
  const keep = draft?.keep;
  const covered = draft?.covered;
  const pending = capturing || away || dirty;
  const alternatives = profiles.filter(profile => !profile.checked && !profile.unavailable && profile.key !== "personal");
  const target = profiles.find(profile => profile.key === switching?.key && !profile.checked);
  // Lejos de su página, el borrador no se anuncia como trabajo de la pantalla visitada.
  useUnsavedWork(pending, { assistantContext: dirty && !away && !capturing });
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => {
    if (pending && hasUnsavedWork()) event.preventDefault();
  }, [pending]));

  useLayoutEffect(() => {
    if (capturing || dirty) return guardProfileSwitch(client, setSwitching);
  }, [capturing, client, dirty]);
  useLayoutEffect(() => {
    if (!capturing && !away && !covered) retain?.(false);
  }, [away, capturing, covered, retain]);
  useLayoutEffect(() => { if (keeps) keep?.(dirty); }, [dirty, keep, keeps]);
  if (returning && !away) setReturning(false);

  function back() {
    void navigate({ pathname: origin.pathname, search: origin.search, hash: origin.hash }, { state: origin.state });
  }
  const recordingHost: RecordingHost = {
    hidden: away || covered,
    onCaptureChange(active) {
      setCapturing(active);
      if (active) retain?.(true);
      else {
        setSwitching(undefined);
        if (away) { setReturning(true); back(); }
      }
    },
    onDiscard: onClose,
    onSwitchOrganization: alternatives.length === 1 ? alternatives[0].select : undefined,
  };

  return <>
    {draft?.page ? <NewRequestPage recordingHost={recordingHost} origin={draft.origin}
      kept={keeps ? { onDirtyChange: setDirty, discard: onClose } : undefined} />
      : <ReportProblem {...props} recordingHost={recordingHost} />}
    {/* La pantalla visitada puede tener su propia guarda. Si se elige seguir editando, el borrador sigue accesible. */}
    {away && returning && !capturing && <Button type="button" className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2"
      onClick={back}>{t("helpdeskNew:similar.back")}</Button>}
    {(capturing || dirty) && switching && target && <ConfirmDialog open destructive wrapLongWords
      title={t("recording.switchTitle", { name: target.name })}
      description={t(capturing ? "recording.switchNotice" : "helpdeskNew:draftSwitch", { name: activeOrganization(account)?.name })}
      confirmLabel={t("recording.switchConfirm")} onOpenChange={open => { if (!open) setSwitching(undefined); }}
      onConfirm={() => {
        if (session.aborted) return;
        // El desmontaje detiene las pistas antes de solicitar el otro perfil.
        flushSync(onClose);
        switching.proceed();
      }} />}
  </>;
}
