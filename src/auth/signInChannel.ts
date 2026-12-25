import { sideOfAccess } from "./signOutChannel";

/// Ingresar avisa a las demás pestañas del mismo origen, para que siga la que se quedó esperando con algo sin guardar
/// (`sessionHold.ts`). Lleva la cuenta y su lado, el público o el de Plataforma, y nunca un token: cada pestaña pide su propia
/// sesión. Como el aviso de Salir (`signOutChannel.ts`), no guarda nada.
const channelName = "arquitecturabasemt.sign-in";

export function announceSignIn(access: unknown, account: string): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage({ side: sideOfAccess(access), account });
  channel.close();
}

/// Entrega la cuenta que ingresó de ese mismo lado, hasta que se llama a lo que devuelve.
export function listenForSignIn(access: unknown, onSignIn: (account: string) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (typeof data !== "object" || data === null || !("side" in data) || !("account" in data)) return;
    if (data.side === sideOfAccess(access) && typeof data.account === "string") onSignIn(data.account);
  };
  return () => channel.close();
}
