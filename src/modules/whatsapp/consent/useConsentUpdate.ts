/** Permitir o cortar: un pedido a la vez aunque se toque dos veces, y lo que respondió pasa a ser lo que se ve. */
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRef } from "react";
import { isConsentStale } from "./errors";

export function useConsentUpdate<TState, TRequest>(queryKey: QueryKey, send: (request: TRequest) => Promise<TState>) {
  const client = useQueryClient();
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: send,
    meta: { handlesError: true },
    onSuccess: async (state) => {
      // Una lectura anterior que todavía no llegó no puede pisar lo que se acaba de decidir.
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, state);
    },
    onError: async (error) => { if (isConsentStale(error)) await client.invalidateQueries({ queryKey, exact: true }); },
    onSettled: () => { sending.current = false; },
  });
  return {
    error: mutation.error,
    /** Ya se guardó; falta que la pantalla siga con lo que corresponde. */
    isDone: mutation.isSuccess,
    /** Lo que se está mandando, para mostrar la espera en su botón. */
    pending: mutation.isPending ? mutation.variables : undefined,
    submit(request: TRequest, onDone: () => void, onSettled?: () => void) {
      if (sending.current) return;
      sending.current = true;
      mutation.mutate(request, { onSuccess: onDone, onSettled });
    },
  };
}
