/// Aceptar términos avisa a las demás pestañas del mismo origen, para que siga la que se quedó esperando con algo sin guardar
/// (`legalHold.ts`). Lleva la cuenta y su lado, el público o el de Plataforma, sin tokens ni datos sensibles.
import { sideOfAccess } from "./signOutChannel";

const channelName = "arquitecturabasemt.legal-accepted";

export function announceLegalAccepted(access: unknown, account: string): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage({ side: sideOfAccess(access), account });
  channel.close();
}

/// Entrega la cuenta que aceptó términos de ese mismo lado, hasta que se llama a lo que devuelve.
export function listenForLegalAccepted(access: unknown, onAccepted: (account: string) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (typeof data !== "object" || data === null || !("side" in data) || !("account" in data)) return;
    if (data.side === sideOfAccess(access) && typeof data.account === "string") onAccepted(data.account);
  };
  return () => channel.close();
}
