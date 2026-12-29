import { useQueryClient } from "@tanstack/react-query";
import type { MouseEvent } from "react";
import { useNavigate } from "react-router";
import { offerAuthoringRequest } from "@/shared/assistant-actions";
import type { ApiSchemas, MeResponse } from "@/shared/api/types";
import { homeOf } from "@/tenancy/access";

type AssistantAuthoringKind = NonNullable<ApiSchemas["SendAssistantMessageHttpRequest"]["authoringKind"]>;

/** Abre el Asistente con el pedido de Formularios solo al activar la acción en esta pestaña. */
export function useStartAuthoring(me: MeResponse | undefined, phone: boolean, kind: AssistantAuthoringKind) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const home = homeOf("business");
  const to = phone ? `${home}/asistente` : home;

  function start(prompt: string) {
    if (!me) return;
    const state = offerAuthoringRequest(client, me, prompt, kind);
    if (state) void navigate(to, { state });
  }

  function link(prompt: string) {
    return {
      to,
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        start(prompt);
      },
    };
  }

  return { start, link };
}
