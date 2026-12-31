/** F14. El dueño del borrador vive por encima de las rutas y decide cómo volver a su página o panel. */
import { useQueryClient } from "@tanstack/react-query";
import { useContext, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AuthContext } from "react-oidc-context";
import { createScreenRecording, type RecordingState } from "../lib/screenRecording";
import { RecordingActions, RecordingBar } from "./RecordingControls";

type Controller = ReturnType<typeof createScreenRecording>;

interface RecordingFlowProps {
  browser: Parameters<typeof createScreenRecording>[2];
  limits: Parameters<Controller["start"]>[0];
  onReturn: () => void;
  onDiscard: () => void;
  onSwitchOrganization?: () => void;
  onChoose?: ComponentProps<typeof RecordingActions>["onChoose"];
  children: (draft: { actions: ReactNode; state: RecordingState; removeVideo: () => void }) => ReactNode;
}

// Montar una vez por borrador y acceso. La ruta puede cambiar mientras el navegador entrega el último bloque.
export function RecordingFlow({ browser, limits, onReturn, onDiscard, onChoose, onSwitchOrganization, children }: RecordingFlowProps) {
  const profile = useContext(AuthContext)?.user?.profile;
  const client = useQueryClient();
  const [state, setState] = useState<RecordingState>({ phase: "idle" });
  const controller = useRef<Controller | null>(null);
  const host = useRef({ onReturn, onDiscard });
  useLayoutEffect(() => { host.current = { onReturn, onDiscard }; });
  useLayoutEffect(() => () => {
    const active = controller.current;
    controller.current = null;
    active?.dispose();
  }, []);

  function start() {
    if (!profile) return;
    if (!controller.current) {
      const active = createScreenRecording(client, profile, browser, next => {
        if (controller.current !== active) return;
        setState(next);
        if (next.phase === "discarded") host.current.onDiscard();
        if (next.phase === "ready" || next.phase === "failed" || next.phase === "tooLarge") host.current.onReturn();
      });
      controller.current = active;
    }
    void controller.current.start(limits);
  }

  const cancel = () => controller.current?.cancel();
  const actions = <RecordingActions state={state} onStart={profile ? start : undefined} onChoose={onChoose} />;
  return <>
    {children({ actions, state, removeVideo: cancel })}
    <RecordingBar state={state} onCancel={cancel} onStop={() => controller.current?.stop()}
      onSwitchOrganization={onSwitchOrganization} />
  </>;
}
