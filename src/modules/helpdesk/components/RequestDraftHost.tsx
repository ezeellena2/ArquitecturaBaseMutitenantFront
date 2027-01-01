/** F14. El pedido vive en el marco del acceso. Al navegar solo se desmonta su superficie de edición. */
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { useBeforeUnload, useLocation, useNavigate } from "react-router";
import { sessionSignal } from "@/auth/sessionScope";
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

export function RequestDraftHost(props: ModuleErrorProps) {
  const { draft, onClose } = props;
  const { t } = useTranslation(["helpdeskRequests", "helpdeskNew"]);
  const here = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { account, profiles } = useProfiles();
  const [origin] = useState(here);
  const [session] = useState(sessionSignal);
  const [capturing, setCapturing] = useState(false);
  const [switching, setSwitching] = useState<ProfileSwitch>();
  const away = here.pathname !== origin.pathname;
  const retain = draft?.retain;
  const covered = !draft?.page && draft?.covered;
  const alternatives = profiles.filter(profile => !profile.checked && !profile.unavailable && profile.key !== "personal");
  const target = profiles.find(profile => profile.key === switching?.key && !profile.checked);
  useUnsavedWork(capturing || away, { assistantContext: false });
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => {
    if ((capturing || away) && hasUnsavedWork()) event.preventDefault();
  }, [capturing, away]));

  useLayoutEffect(() => {
    if (capturing) return guardProfileSwitch(client, setSwitching);
    if (!away && !covered) retain?.(false);
  }, [away, capturing, client, covered, retain]);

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
        if (away) back();
      }
    },
    onDiscard: onClose,
    onSwitchOrganization: alternatives.length === 1 ? alternatives[0].select : undefined,
  };

  return <>
    {draft?.page ? <NewRequestPage recordingHost={recordingHost} />
      : <ReportProblem {...props} recordingHost={recordingHost} />}
    {/* La pantalla visitada puede tener su propia guarda. Si se elige seguir editando, el borrador sigue accesible. */}
    {away && !capturing && <Button type="button" className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2"
      onClick={back}>{t("helpdeskNew:similar.back")}</Button>}
    {capturing && switching && target && <ConfirmDialog open destructive wrapLongWords
      title={t("recording.switchTitle", { name: target.name })}
      description={t("recording.switchNotice", { name: activeOrganization(account)?.name })}
      confirmLabel={t("recording.switchConfirm")} onOpenChange={open => { if (!open) setSwitching(undefined); }}
      onConfirm={() => {
        if (session.aborted) return;
        // El desmontaje detiene las pistas antes de solicitar el otro perfil.
        flushSync(onClose);
        switching.proceed();
      }} />}
  </>;
}
