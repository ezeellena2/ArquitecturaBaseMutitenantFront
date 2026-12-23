import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { toastActionError } from "@/shared/api/errorMessage";
import { toastError } from "@/shared/ui/sonner";
import { platformUntakenQueryKey, untakenQueryKey } from "../../api/untaken";
import { chatsScopeQueryRoot, takeConversation, transferConversation, type ChatsScope } from "../api/chats";
import type { TransferTarget } from "./TransferMenu";

/** El id sale de la acción elegida, nunca del hilo que haya quedado seleccionado al responder. */
export function useConversationManagement(scope: ChatsScope, rejectedTake?: (error: unknown) => void) {
  const { t } = useTranslation("whatsapp");
  const client = useQueryClient();
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: chatsScopeQueryRoot(scope) }),
    client.invalidateQueries({ queryKey: scope.kind === "platform" ? platformUntakenQueryKey : untakenQueryKey }),
  ]);
  const failed = (error: unknown) => { toastActionError(error, t); void refresh(); };
  const take = useMutation({
    mutationFn: (id: string) => takeConversation(scope, id),
    onSuccess: refresh,
    onError: rejectedTake ?? ((error) => {
      if (error instanceof ApiError && error.code === "WhatsApp.Conversation.TakenByOther" && typeof error.problem.takenBy === "string" && error.problem.takenBy) {
        toastError(t("chats.errors.takenByOtherTake", { name: error.problem.takenBy }));
        void refresh();
      } else failed(error);
    }),
  });
  const transfer = useMutation({
    mutationFn: ({ id, target, version }: { id: string; target: TransferTarget; version: number }) => transferConversation(scope, id, { ...target, version }),
    onSuccess: refresh,
    onError: failed,
  });
  return { refresh, take, transfer };
}
