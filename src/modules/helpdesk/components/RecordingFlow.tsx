/** F14. El dueño del borrador vive por encima de las rutas y decide cómo volver a su página o panel. */
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useContext, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AuthContext } from "react-oidc-context";
import { createScreenRecording, type RecordingState } from "../lib/screenRecording";
import { typedVideo } from "../lib/videoFile";
import { RecordingActions, RecordingBar } from "./RecordingControls";

type Controller = ReturnType<typeof createScreenRecording>;

function isCapturing(phase: RecordingState["phase"]) {
  return phase === "requesting" || phase === "recording" || phase === "stopping";
}

export interface RecordingDraft {
  actions: ReactNode;
  capturing: boolean;
  state: RecordingState;
  removeVideo: () => void;
}

export interface RecordingFlowProps {
  canRecord?: boolean;
  /** Los formatos que se pueden elegir. Sin ellos no se ofrece el selector. */
  accept?: string;
  onCaptureChange?: (active: boolean) => void;
  available?: boolean;
  access?: AbortSignal;
  browser: Parameters<typeof createScreenRecording>[2];
  limits: Parameters<Controller["start"]>[0];
  onReturn: () => void;
  onDiscard: () => void;
  onSwitchOrganization?: () => void;
  onChoose?: ComponentProps<typeof RecordingActions>["onChoose"];
  children: (draft: RecordingDraft) => ReactNode;
}

// Montar una vez por borrador y acceso. La ruta puede cambiar mientras el navegador entrega el último bloque.
export function RecordingFlow({ available = true, access, browser, limits, onReturn, onDiscard, onChoose,
  onSwitchOrganization, children, canRecord = true, accept, onCaptureChange }: RecordingFlowProps) {
  const { t } = useTranslation("helpdeskNew");
  const input = useRef<HTMLInputElement>(null);
  const profile = useContext(AuthContext)?.user?.profile;
  const client = useQueryClient();
  const [{ state, removeVideo }, show] = useState<Pick<RecordingDraft, "state" | "removeVideo">>({
    state: { phase: "idle" }, removeVideo: () => {},
  });
  const controller = useRef<Controller | null>(null);
  const host = useRef({ onReturn, onDiscard, onCaptureChange });
  useLayoutEffect(() => { host.current = { onReturn, onDiscard, onCaptureChange }; });
  useLayoutEffect(() => () => {
    const active = controller.current;
    controller.current = null;
    active?.dispose();
  }, []);

  useLayoutEffect(() => {
    if (!available && (isCapturing(state.phase) || state.phase === "ready")) removeVideo();
  }, [available, state.phase, removeVideo]);

  useLayoutEffect(() => {
    if (!access) return;
    const revoke = () => controller.current?.dispose();
    if (access.aborted) revoke();
    else access.addEventListener("abort", revoke, { once: true });
    return () => access.removeEventListener("abort", revoke);
  }, [access]);

  function start() {
    if (!available || !profile || access?.aborted) return;
    if (!controller.current) {
      let previous: RecordingState["phase"] = "idle";
      const active = createScreenRecording(client, profile, browser, next => {
        if (controller.current !== active) return;
        const returning = isCapturing(previous) && !isCapturing(next.phase);
        if (!isCapturing(previous) && isCapturing(next.phase)) host.current.onCaptureChange?.(true);
        previous = next.phase;
        show({ state: next, removeVideo: active.cancel });
        if (next.phase === "discarded") host.current.onDiscard();
        else if (returning) host.current.onReturn();
      });
      controller.current = active;
    }
    void controller.current.start(limits);
  }

  function choose(source: "camera" | "gallery" | "file") {
    const picker = input.current;
    if (!picker || access?.aborted) return;
    if (source === "camera") picker.setAttribute("capture", "environment");
    else picker.removeAttribute("capture");
    picker.click();
  }
  const actions = available && <RecordingActions state={state} onStart={profile && canRecord ? start : undefined}
    onChoose={accept ? choose : onChoose} />;
  return <>
    {available && accept && <input type="file" accept={accept} hidden ref={input} aria-label={t("video.choose")}
      onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file || access?.aborted || isCapturing(state.phase) || state.phase === "ready") return;
        show({ state: { phase: "ready", reason: "user", video: typedVideo(file) },
          removeVideo: () => show({ state: { phase: "idle" }, removeVideo: () => {} }) });
      }} />}
    {children({ actions, state, capturing: isCapturing(state.phase), removeVideo })}
    <RecordingBar state={state} onCancel={removeVideo} onStop={() => controller.current?.stop()}
      onSwitchOrganization={onSwitchOrganization} />
  </>;
}
