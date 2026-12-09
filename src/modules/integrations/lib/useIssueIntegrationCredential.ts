import { useRef } from "react";
import { useMountedRef } from "@/shared/hooks/useMountedRef";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import type { IntegrationCredentialCreated } from "../api/credentials";

/** TanStack recibe el resultado de la operación sin el secreto. Solo se entrega al diálogo que inició el pedido. */
export function useIssueIntegrationCredential<T>(send: (request: T, key: string) => Promise<IntegrationCredentialCreated>) {
  const issued = useRef<IntegrationCredentialCreated | undefined>(undefined);
  const inFlight = useRef(false);
  const mounted = useMountedRef();
  const mutation = useIdempotentMutation<void, T>(async (request, key) => {
    const credential = await send(request, key);
    if (mounted.current) issued.current = credential;
  }, { gcTime: 0, meta: { handlesError: true }, sameOperation: (previous, next) => JSON.stringify(previous) === JSON.stringify(next) });

  async function issue(request: T) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await mutation.mutateAsync(request);
      return mounted.current ? issued.current : undefined;
    } finally {
      issued.current = undefined;
      inFlight.current = false;
    }
  }

  return { issue, isPending: mutation.isPending };
}
