import { useSyncExternalStore } from "react";
import type { Access } from "@/tenancy/access";
import { listenForSignIn } from "./signInChannel";

/// La sesión terminó con algo sin guardar en la pantalla: no se la saca. `SessionEndedDialog` avisa, la persona vuelve a
/// ingresar en otra pestaña y el pedido que esperaba sigue solo, con la sesión nueva de esa misma cuenta. Con otra cuenta no
/// sigue: lo escrito nunca sale a nombre de otra persona.
export interface SessionHold {
  /** La puerta de ingreso, que se abre en otra pestaña. */
  readonly signInHref: string;
  /** Por qué todavía no sigue: ingresó otra cuenta, o la misma ya no puede entrar a donde estaba. */
  readonly failure: "otherAccount" | "unavailable" | null;
  /** «Salir sin guardar»: sigue la salida de siempre. */
  readonly leave: () => void;
}

interface HoldOptions<TSession> {
  readonly access: Access;
  readonly account: string;
  readonly signal?: AbortSignal;
  readonly signInHref: string;
  /** Pide la sesión con la cookie del navegador. No entrega nada si no hay una de la misma cuenta. */
  readonly resume: () => Promise<TSession | undefined>;
}

let current: SessionHold | null = null;
const listeners = new Set<() => void>();

function publish(next: SessionHold | null): void {
  current = next;
  for (const listener of listeners) listener();
}

/// Espera a que la misma cuenta vuelva a ingresar y entrega su sesión, o nada si la persona sale sin guardar. Primero prueba sin
/// avisar: otra pestaña pudo haber ingresado de nuevo. Después se entera por el aviso de la otra pestaña. Prueba también al
/// volver a esta, por si ese aviso se perdió, y al volver la conexión: un corte mientras se renovaba el token parece una sesión
/// terminada.
export function holdSession<TSession>({ access, account, signInHref, resume, signal }: HoldOptions<TSession>): Promise<TSession | undefined> {
  signal?.throwIfAborted();
  return new Promise((resolve) => {
    let waiting = true;
    // La cookie del navegador es de otra cuenta: hasta que vuelva la de esta pantalla, no se pide nada con ella.
    let otherAccount = false;
    let attempts = Promise.resolve();
    const show = (failure: SessionHold["failure"]) => publish({ signInHref, leave: () => finish(), failure });
    const cancel = () => finish();

    function finish(session?: TSession) {
      if (!waiting) return;
      waiting = false;
      stopListening();
      signal?.removeEventListener("abort", cancel);
      document.removeEventListener("visibilitychange", onReturn);
      globalThis.removeEventListener("online", onReturn);
      publish(null);
      resolve(session);
    }

    // De a un intento: el ingreso que llega durante otro prueba después, porque aquel pudo salir antes.
    function tryResume(): Promise<void> {
      attempts = attempts.then(async () => {
        const session = waiting ? await resume().catch(() => undefined) : undefined;
        if (session) finish(session);
      });
      return attempts;
    }

    const stopListening = listenForSignIn(access, (signedIn) => {
      otherAccount = signedIn !== account;
      if (otherAccount) show("otherAccount");
      else void tryResume().then(() => { if (waiting) show("unavailable"); });
    });
    const onReturn = () => { if (!otherAccount && document.visibilityState === "visible") void tryResume(); };
    signal?.addEventListener("abort", cancel, { once: true });
    document.addEventListener("visibilitychange", onReturn);
    globalThis.addEventListener("online", onReturn);
    void tryResume().then(() => { if (waiting && !isSessionHeld()) show(null); });
  });
}

/// La ruta de la pestaña que abrió esta: `undefined` si no hay o ya se cerró, y `null` si es de otro sitio, que no deja leerla. A
/// un sitio ajeno no se le cierra la pestaña que abrió: así no averigua si la persona tiene una sesión.
export function openerPath(): string | null | undefined {
  if (!globalThis.opener) return undefined;
  try {
    const { origin, pathname } = globalThis.opener.location;
    return origin === globalThis.location.origin ? pathname : null;
  } catch { return null; }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const snapshot = (): SessionHold | null => current;

/** Si «Tu sesión se cerró» está a la vista. */
export function isSessionHeld(): boolean {
  return current !== null;
}

export function useSessionHold(): SessionHold | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
