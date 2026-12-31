/** F14. El dueño del borrador vive por encima de las rutas y decide cómo volver a su página o panel. */
import { useQueryClient } from "@tanstack/react-query";
import { useContext, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AuthContext } from "react-oidc-context";
import { createScreenRecording, type RecordingState } from "../lib/screenRecording";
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
export function RecordingFlow({ available = true, access, browser, limits, onReturn, onDiscard, onChoose, onSwitchOrganization, children }: RecordingFlowProps) {
  const profile = useContext(AuthContext)?.user?.profile;
  const client = useQueryClient();
  const [{ state, removeVideo }, show] = useState<Pick<RecordingDraft, "state" | "removeVideo">>({
    state: { phase: "idle" }, removeVideo: () => {},
  });
  const controller = useRef<Controller | null>(null);
  const host = useRef({ onReturn, onDiscard });
  useLayoutEffect(() => { host.current = { onReturn, onDiscard }; });
  useLayoutEffect(() => () => {
    const active = controller.current;
    controller.current = null;
    active?.dispose();
  }, []);

  useLayoutEffect(() => {
    if (available || !controller.current) return;
    if (isCapturing(state.phase) || state.phase === "ready") controller.current.cancel();
  }, [available, state.phase]);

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
        previous = next.phase;
        show({ state: next, removeVideo: active.cancel });
        if (next.phase === "discarded") host.current.onDiscard();
        else if (returning) host.current.onReturn();
      });
      controller.current = active;
    }
    void controller.current.start(limits);
  }

  const actions = available && <RecordingActions state={state} onStart={profile ? start : undefined} onChoose={onChoose} />;
  return <>
    {children({ actions, state, capturing: isCapturing(state.phase), removeVideo })}
    <RecordingBar state={state} onCancel={removeVideo} onStop={() => controller.current?.stop()}
      onSwitchOrganization={onSwitchOrganization} />
  </>;
}
