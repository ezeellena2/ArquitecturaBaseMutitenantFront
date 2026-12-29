import type { QueryClient } from "@tanstack/react-query";

interface ReportAction {
  readonly label: string;
  readonly onClick: () => void;
}
type Offer = (traceId: string | undefined) => ReportAction | undefined;

// Cada cliente mantiene solo la acción de su marco activo. Al cambiar de acceso se retira la anterior.
const offers = new WeakMap<QueryClient, Offer>();
export function registerServerErrorAction(client: QueryClient, offer: Offer) {
  offers.set(client, offer);
  return () => { if (offers.get(client) === offer) offers.delete(client); };
}

/** Pide al marco activo la acción del aviso sin conservar referencias entre sesiones. */
export function serverErrorAction(client: QueryClient, traceId: string | undefined) {
  return offers.get(client)?.(traceId);
}
