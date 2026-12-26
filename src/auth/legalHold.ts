import { useSyncExternalStore } from "react";
import { accountPagePaths } from "@/shared/api/accountContract";
import type { Access } from "@/tenancy/access";
import { listenForLegalAccepted } from "./legalAcceptedChannel";

/// Se publicaron términos nuevos con algo sin guardar en la pantalla: no se la saca. `LegalAcceptanceDialog` avisa,
/// la persona acepta en otra pestaña y los pedidos que esperaban siguen una sola vez con los mismos datos y clave.
export interface LegalHold {
  /** La pantalla de aceptación que se abre en otra pestaña. */
  readonly acceptHref: string;
  /** Por qué todavía no sigue: aceptó otra cuenta, o todavía faltan aceptar los términos vigentes. */
  readonly failure: "otherAccount" | "stillPending" | null;
  /** «Salir sin guardar»: descarta lo escrito y pasa a aceptar los términos como siempre. */
  readonly leave: () => void;
}

export type LegalCheckOutcome = "accepted" | "pending" | "otherAccount" | "error";

interface LegalHoldOptions {
  readonly access: Access;
  readonly account: string;
  readonly acceptHref: string;
  /** Consulta `/api/me` fresco para saber si la misma cuenta ya aceptó los términos vigentes. */
  readonly check: () => Promise<LegalCheckOutcome>;
  /** Se corre cuando la persona elige «Salir sin guardar». */
  readonly onLeave?: () => void;
}

let current: LegalHold | null = null;
let activeHold: { promise: Promise<boolean>; cancel: () => void } | null = null;
let registeredHost: (() => Promise<boolean> | null) | null = null;
const listeners = new Set<() => void>();

function publish(next: LegalHold | null): void {
  current = next;
  for (const listener of listeners) listener();
}

export function acceptLegalHref(access: Access): string {
  const query = new URLSearchParams({ resume: "1" });
  if (access !== "consumer") query.set("access", access);
  return `${accountPagePaths.acceptLegal}?${query}`;
}

/// Espera a que la misma cuenta acepte los términos nuevos y devuelve `true`, o `false` si la persona elige salir sin guardar.
/// Comparte una sola espera si llegan varios pedidos a la vez. Primero prueba sin avisar: otra pestaña pudo haberlos aceptado.
export function holdLegalAcceptance({ access, account, acceptHref, check, onLeave }: LegalHoldOptions): Promise<boolean> {
  if (activeHold) return activeHold.promise;

  let cancel = () => {};
  const promise = new Promise<boolean>((resolve) => {
    let waiting = true;
    let otherAccount = false;
    let attempts = Promise.resolve<LegalCheckOutcome>("pending");
    const show = (failure: LegalHold["failure"]) => publish({
      acceptHref,
      failure,
      leave: () => {
        onLeave?.();
        finish(false);
      },
    });

    function finish(accepted: boolean) {
      if (!waiting) return;
      waiting = false;
      stopListening();
      document.removeEventListener("visibilitychange", onReturn);
      globalThis.removeEventListener("online", onReturn);
      if (activeHold?.promise === promise) activeHold = null;
      publish(null);
      resolve(accepted);
    }

    cancel = () => finish(false);

    // De a una consulta: una aceptación que llega mientras se consulta se comprueba después, sin perderse.
    function tryCheck(): Promise<LegalCheckOutcome> {
      const next = attempts.then(async (): Promise<LegalCheckOutcome> => {
        if (!waiting) return "accepted";
        const outcome = await check().catch((): LegalCheckOutcome => "error");
        if (!waiting) return "accepted";
        if (outcome === "accepted") finish(true);
        else if (outcome === "otherAccount") {
          otherAccount = true;
          show("otherAccount");
        }
        return outcome;
      });
      attempts = next;
      return next;
    }

    const stopListening = listenForLegalAccepted(access, (acceptedBy) => {
      otherAccount = acceptedBy !== account;
      if (otherAccount) show("otherAccount");
      else {
        if (current?.failure === "otherAccount") show(null);
        void tryCheck().then((outcome) => { if (waiting && outcome === "pending") show("stillPending"); });
      }
    });
    const onReturn = () => { if (!otherAccount && document.visibilityState === "visible") void tryCheck(); };
    document.addEventListener("visibilitychange", onReturn);
    globalThis.addEventListener("online", onReturn);

    void tryCheck().then(() => { if (waiting && !isLegalHeld()) show(null); });
  });

  activeHold = { promise, cancel };
  return promise;
}

/** El diálogo de términos se anota mientras está montado. Sin anfitrión o sin cambios sin guardar, el 403 sigue su curso. */
export function registerLegalAcceptanceHost(handler: () => Promise<boolean> | null): () => void {
  registeredHost = handler;
  return () => {
    if (registeredHost === handler) registeredHost = null;
    dismissLegalHold();
  };
}

/**
 * Pide esperar a que la persona acepte los términos nuevos sin perder lo escrito. Devuelve `null` si no hay cambios
 * sin guardar o no hay anfitrión montado. Abortar `signal` corta solo a este caller.
 */
export function requestLegalAcceptance(signal?: AbortSignal | null): Promise<boolean> | null {
  const pending = activeHold?.promise ?? registeredHost?.() ?? null;
  if (!pending) return null;
  signal?.throwIfAborted();
  if (!signal) return pending;
  return new Promise<boolean>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    pending.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/** Cierra cualquier espera abierta (al desmontar el anfitrión o entre tests). */
export function dismissLegalHold(): void {
  activeHold?.cancel();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const snapshot = (): LegalHold | null => current;

/** Si «Actualizamos los términos» está a la vista sobre una pantalla con cambios sin guardar. */
export function isLegalHeld(): boolean {
  return current !== null;
}

export function useLegalHold(): LegalHold | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
