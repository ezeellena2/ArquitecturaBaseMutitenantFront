import { requestLegalAcceptance } from "@/auth/legalHold";
import { sessionSignal } from "@/auth/sessionScope";
import { accountErrorCodes, accountPaths } from "./accountContract";
import { ApiError } from "./ApiError";
import { announceOrganizationReload } from "./organizationAvailability";
import { isProblemDetails, type ProblemDetails } from "./problemDetails";
import { reauthenticationRequiredCode, requestRecentAuthentication } from "./recentAuthentication";
import { effectiveCulture } from "@/shared/i18n";
import { resetServerClock, synchronizeServerClock } from "@/shared/time/serverClock";

// Por acá pasan todos los pedidos a la Api: les pone la sesión y el idioma, renueva la sesión una vez si venció y convierte cada
// respuesta fallida en un `ApiError`.

interface HttpClientOptions {
  getAccessToken?: () => string | undefined;
  renewAccessToken?: () => Promise<string | undefined>;
  /**
   * La sesión de ese token terminó. Entrega uno nuevo solo si la misma persona volvió a ingresar sin salir de la pantalla. Si
   * volvió y la pantalla igual no puede seguir, entrega el error con el que fallan los pedidos que esperaban, sin repetirse.
   */
  onSessionExpired?: (endedToken: string) => Promise<string | ApiError | undefined | void> | void;
  requestTimeoutMs?: number;
}

interface ReceiveOptions {
  allowNotModified?: boolean;
  cookieOnly?: boolean;
  withTimeout?: boolean;
  onUploadProgress?: UploadProgress;
}

/** Fracción del cuerpo enviado, o null cuando el navegador no conoce el tamaño. */
export type UploadProgress = (fraction: number | null) => void;
type FormRequestInit = RequestInit & { onUploadProgress?: UploadProgress };

/** Tiempo máximo predeterminado para pedidos JSON comunes; se excluye en SSE (`api.response`) y subidas (`api.postForm`). */
export const defaultRequestTimeoutMs = 30_000;

const defaults: HttpClientOptions = {};
let options: HttpClientOptions = defaults;

interface SessionRetries {
  signal: AbortSignal;
  endedSession?: { token: string; resumed: Promise<string | ApiError | undefined> };
  renewalInFlight?: Promise<string | undefined>;
  lastRenewal?: { previousToken: string; renewedToken: string };
}

// Una renovación que termina tarde solo puede actualizar el estado de su propio perfil.
let retries: SessionRetries = { signal: sessionSignal() };

export function configureHttpClient(next: HttpClientOptions): void {
  options = { ...defaults, ...next };
}

export function resetHttpClient(): void {
  resetServerClock();
  options = defaults;
  retries = { signal: sessionSignal() };
}

function currentOrRenewedToken(session: SessionRetries, previousToken: string, renew: () => Promise<string | undefined>): Promise<string | undefined> {
  const current = options.getAccessToken?.();
  if (current && current !== previousToken) return Promise.resolve(current);
  if (session.lastRenewal?.previousToken === previousToken) return Promise.resolve(session.lastRenewal.renewedToken);
  if (session.renewalInFlight) return session.renewalInFlight;

  const pending = Promise.resolve().then(async () => {
    session.signal.throwIfAborted();
    const renewedToken = await renew();
    session.signal.throwIfAborted();
    if (renewedToken) session.lastRenewal = { previousToken, renewedToken };
    return renewedToken;
  }).finally(() => {
    if (session.renewalInFlight === pending) session.renewalInFlight = undefined;
  });
  session.renewalInFlight = pending;
  return pending;
}

async function readProblem(response: Response): Promise<ProblemDetails> {
  try {
    const body: unknown = await response.json();

    return isProblemDetails(body) ? body : {};
  } catch (error) {
    if (isAbortError(error)) throw error;
    return {};
  }
}

function isAbortError(error: unknown): boolean {
  // Una DOMException de otro contexto no necesariamente hereda de nuestro Error.
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

// Corta solo la espera de este caller: una renovación compartida sigue para los demás, y un cuerpo colgado deja de
// esperarse aunque el stream no se entere del abort.
function untilAborted<T>(pending: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  signal?.throwIfAborted();
  if (!signal) return pending;
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    pending.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

function throwTransportError(error: unknown, signal?: AbortSignal | null): never {
  signal?.throwIfAborted();
  if (isAbortError(error)) throw error;
  throw ApiError.network();
}

/** El código del 401 de autenticación (token vencido o revocado); un 401 de negocio trae su propio código. */
const sessionRejectedCode = "Http.Unauthorized";

// Lee una copia para que el error que se arma después conserve el código y el traceId del cuerpo original.
async function isSessionRejection(response: Response): Promise<boolean> {
  const { code } = await readProblem(response.clone());
  return code === undefined || code === sessionRejectedCode;
}

/**
 * La sesión de ese token terminó: se avisa una sola vez, y todos sus pedidos esperan lo mismo. Si la persona vuelve a
 * ingresar, siguen con el token nuevo o fallan con el error que se entregó; si no, cada uno conserva su 401.
 */
function endSession(session: SessionRetries, token: string): Promise<string | ApiError | undefined> {
  if (session.endedSession?.token !== token) {
    const resumed = Promise.resolve().then(() => {
      session.signal.throwIfAborted();
      return options.onSessionExpired?.(token);
    }).then((next) => next || undefined, (error: unknown) => {
      // Una cancelación sigue siendo tal. Si falló la salida, conserva el ProblemDetails original.
      if (isAbortError(error)) throw error;
      return undefined;
    });
    session.endedSession = { token, resumed };
  }
  return session.endedSession.resumed;
}

/** Una organización en mantenimiento vale para la app entera. Acá solo se avisa: qué se ve lo decide `useOrganizationReload`. */
function announced(error: ApiError): ApiError {
  announceOrganizationReload(error);
  return error;
}

async function send(
  path: string,
  init: RequestInit,
  token: string | undefined,
  cookieOnly = false,
  timeoutMs?: number,
  onUploadProgress?: UploadProgress,
): Promise<Response> {
  init.signal?.throwIfAborted();
  const headers = new Headers(init.headers);
  if (!headers.has("accept")) headers.set("accept", "application/json");

  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  } else if (cookieOnly) {
    headers.delete("authorization");
  }

  // La cultura efectiva, la misma de los textos y los formatos (resolveCulture).
  const language = effectiveCulture();

  if (language && !headers.has("accept-language")) {
    headers.set("accept-language", language);
  }

  if (init.body instanceof FormData) {
    // El navegador agrega el boundary; un Content-Type heredado lo rompería.
    headers.delete("content-type");
  } else if (typeof init.body === "string" && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  if (timeoutMs === undefined || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    const response = onUploadProgress && init.body instanceof FormData
      ? await sendFormWithProgress(path, init.body, headers, init.signal, onUploadProgress)
      : await fetch(path, { ...init, headers });
    synchronizeServerClock(response.headers.get("date"));
    return response;
  }

  const controller = new AbortController();
  let timedOut = false;
  const callerSignal = init.signal;
  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  callerSignal?.addEventListener("abort", onCallerAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(path, { ...init, headers, signal: controller.signal });
    synchronizeServerClock(response.headers.get("date"));
    return await readWithin(response, controller.signal);
  } catch (error) {
    callerSignal?.throwIfAborted();
    if (timedOut) throw ApiError.network();
    throw error;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}

// KAN-97: el plazo cubre también el cuerpo. Si se cortara al llegar los encabezados, un servidor que deja colgado el
// cuerpo dejaría el pedido esperando para siempre; por eso se lee entero acá, con el plazo corriendo, y sigue como una
// respuesta ya leída (con el mismo estado y los mismos encabezados). Un 204, 205 o 304 no lleva cuerpo por HTTP, aunque
// Chrome lo entregue con `body` vacío y no nulo; rearmarlo con cuerpo tira un TypeError, así que sigue tal cual.
const nullBodyStatuses = new Set([204, 205, 304]);

// Solo cambia el transporte del multipart: la renovación de sesión y ProblemDetails siguen en receive.
function sendFormWithProgress(
  path: string, body: FormData, headers: Headers, signal: AbortSignal | null | undefined, progress: UploadProgress,
): Promise<Response> {
  const target = new URL(path, location.href);
  if (target.origin !== location.origin || !target.pathname.startsWith("/api/")) throw new TypeError("Expected a same-origin API path");
  signal?.throwIfAborted();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    xhr.upload.addEventListener("progress", (event) => {
      progress(event.lengthComputable && event.total > 0 ? event.loaded / event.total : null);
    });
    xhr.addEventListener("load", () => {
      try {
        const receivedHeaders = new Headers();
        for (const line of xhr.getAllResponseHeaders().split(/\r?\n/)) {
          const colon = line.indexOf(":");
          if (colon > 0) receivedHeaders.append(line.slice(0, colon), line.slice(colon + 1).trim());
        }
        const receivedBody = nullBodyStatuses.has(xhr.status) ? null : xhr.responseText;
        resolve(new Response(receivedBody, { status: xhr.status, statusText: xhr.statusText, headers: receivedHeaders }));
      } catch (error) {
        reject(error);
      }
    }, { once: true });
    xhr.addEventListener("error", () => reject(ApiError.network()), { once: true });
    xhr.addEventListener("abort", () => reject(signal?.reason ?? new DOMException("", "AbortError")), { once: true });
    xhr.addEventListener("loadend", () => signal?.removeEventListener("abort", abort), { once: true });

    xhr.open("POST", target.href);
    headers.forEach((value, name) => xhr.setRequestHeader(name, value));
    signal?.addEventListener("abort", abort, { once: true });
    try {
      xhr.send(body);
    } catch (error) {
      signal?.removeEventListener("abort", abort);
      reject(error);
    }
  });
}

async function readWithin(response: Response, signal: AbortSignal): Promise<Response> {
  if (response.body === null || nullBodyStatuses.has(response.status)) return response;
  signal.throwIfAborted();
  const body = await untilAborted(response.arrayBuffer(), signal);
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function receive(
  path: string,
  init: RequestInit,
  { allowNotModified = false, cookieOnly = false, withTimeout = true, onUploadProgress }: ReceiveOptions = {},
): Promise<Response> {
  init.signal?.throwIfAborted();
  if (retries.signal.aborted) retries = { signal: sessionSignal() };
  const session = retries;
  const token = cookieOnly ? undefined : options.getAccessToken?.();
  const timeoutMs = withTimeout ? (options.requestTimeoutMs ?? defaultRequestTimeoutMs) : undefined;

  const attempt = async (accessToken: string | undefined): Promise<Response> => {
    let received: Response;
    try {
      received = await send(path, init, accessToken, cookieOnly, timeoutMs, onUploadProgress);
    } catch (error) {
      throwTransportError(error, init.signal);
    }
    init.signal?.throwIfAborted();
    return received;
  };

  let response = await attempt(token);
  let activeToken = token;

  if (response.status === 401 && token && options.renewAccessToken) {
    const signal = init.signal ? AbortSignal.any([init.signal, session.signal]) : session.signal;
    signal.throwIfAborted();
    let renewedToken: string | undefined;
    let endedToken: string | undefined = token;
    if (session.endedSession?.token !== token) {
      try {
        renewedToken = await untilAborted(currentOrRenewedToken(session, token, options.renewAccessToken), signal);
      } catch (error) {
        signal.throwIfAborted();
        if (isAbortError(error)) throw error;
        // El 401 original conserva su código y traceId si la sesión ya no se puede renovar.
      }
      signal.throwIfAborted();
    }
    if (renewedToken) {
      activeToken = renewedToken;
      response = await attempt(renewedToken);
      // Con un token recién renovado, solo un 401 de autenticación es la sesión revocada en el medio; uno de negocio
      // (por ejemplo, la invitación que pide entrar con el código) llega a la pantalla sin sacar a la persona.
      endedToken = response.status === 401 && await isSessionRejection(response) ? renewedToken : undefined;
    }
    signal.throwIfAborted();
    const resumed = endedToken && await untilAborted(endSession(session, endedToken), signal);
    signal.throwIfAborted();
    if (resumed instanceof ApiError) throw announced(resumed);
    if (resumed) {
      activeToken = resumed;
      response = await attempt(resumed);
    }
  }

  init.signal?.throwIfAborted();

  // Términos nuevos con cambios sin guardar: espera a que la persona acepte en otra pestaña y repite una sola vez el
  // mismo pedido (cuerpo, versión y clave de idempotencia), porque el back rechaza antes de registrar la clave.
  if (response.status === 403 && !cookieOnly && path !== accountPaths.me && path !== accountPaths.acceptLegal) {
    const { code } = await readProblem(response.clone());
    if (code === accountErrorCodes.legalAcceptanceRequired) {
      session.signal.throwIfAborted();
      const waiting = requestLegalAcceptance(init.signal);
      if (waiting) {
        const accepted = await waiting;
        session.signal.throwIfAborted();
        if (accepted) {
          const latestToken = options.getAccessToken?.();
          const retryToken = latestToken && latestToken !== token ? latestToken : activeToken;
          response = await attempt(retryToken);
        }
      }
    }
  }

  init.signal?.throwIfAborted();

  // Solo transporta: qué pantalla muestra un 403 lo decide la consulta que lo pidió (queryClient).
  if (!response.ok && !(allowNotModified && response.status === 304)) {
    const problem = await readProblem(response);
    init.signal?.throwIfAborted();
    if (!cookieOnly && problem.code === accountErrorCodes.legalAcceptanceRequired) session.signal.throwIfAborted();
    const retryAfter = response.headers.get("retry-after");
    const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : undefined;
    throw announced(new ApiError(response.status, typeof seconds === "number" && Number.isFinite(seconds)
      ? { ...problem, retryAfter: seconds } : problem));
  }

  return response;
}

async function readBody<T>(response: Response): Promise<T> {
  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return undefined as T;
  }

  // Un 202 sin cuerpo (el reenvío de una invitación) puede llegar sin `Content-Length`, según el servidor y lo que haya
  // en el medio: se lee el texto y un cuerpo vacío es "sin resultado", no un JSON roto.
  const text = await response.text();

  return (text === "" ? undefined : JSON.parse(text)) as T;
}

/** El pedido que confirma no espera a una confirmación: si fallara así, esperaría a sí mismo. */
export const recentAuthenticationPath = "/api/platform/reauthentication";

async function request<T>(path: string, init: RequestInit = {}, receiveOptions: ReceiveOptions = {}): Promise<T> {
  const origin = sessionSignal();
  try {
    return readBody<T>(await receive(path, init, receiveOptions));
  } catch (error) {
    // E9: sin una confirmación reciente, el back responde antes de registrar la clave. Confirmado, se repite una sola vez
    // el mismo pedido (cuerpo, versión y clave); un segundo 403 llega al formulario.
    if (!(error instanceof ApiError) || error.code !== reauthenticationRequiredCode || path === recentAuthenticationPath) throw error;
    origin.throwIfAborted();
    const confirmation = requestRecentAuthentication(init.signal);
    if (!confirmation) throw error;
    await confirmation;
    origin.throwIfAborted();
    return readBody<T>(await receive(path, init, receiveOptions));
  }
}

async function getWithMetadata<T>(path: string, init: RequestInit = {}) {
  const response = await receive(path, { ...init, method: "GET" }, { allowNotModified: true });
  return {
    data: response.status === 304 ? undefined : await readBody<T>(response),
    etag: response.headers.get("etag"),
    notModified: response.status === 304,
  };
}

export const api = {
  // La prueba de una credencial es independiente de la sesión. No renueva el ingreso, no acepta
  // redirecciones, no envía cookies y nunca usa la dirección pública recibida en un contrato.
  postWithBearer: (path: `/${string}`, bearer: string, body: unknown, accept: string, signal: AbortSignal) => {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin || url.pathname !== path) throw new TypeError("Expected a same-origin path");
    return send(path, {
      method: "POST", mode: "same-origin", redirect: "error", credentials: "omit", cache: "no-store",
      referrerPolicy: "no-referrer", headers: { accept }, body: JSON.stringify(body), signal,
    }, bearer, false, options.requestTimeoutMs ?? defaultRequestTimeoutMs);
  },
  // SSE y binarios reciben la misma autenticación/errores sin consumir el cuerpo ni cortar por tiempo.
  response: (path: string, init: RequestInit = {}) => receive(path, init, { withTimeout: false }),
  cookieResponse: (path: string, init: RequestInit = {}) =>
    receive(path, { ...init, credentials: "include" }, { cookieOnly: true, withTimeout: false }),
  get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "GET" }),
  getWithMetadata,
  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  postForm: <T>(path: string, body: FormData, { onUploadProgress, ...init }: FormRequestInit = {}) =>
    request<T>(path, { ...init, method: "POST", body }, { withTimeout: false, onUploadProgress }),
  // Solo con la cookie, sin token: un 401 de una cookie propia (el desafío del segundo factor) no renueva ni cierra la
  // sesión que tenga abierta el navegador.
  getCookie: <T>(path: string, init?: RequestInit) =>
    request<T>(path, { ...init, method: "GET", credentials: "same-origin" }, { cookieOnly: true }),
  postCookie: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: "POST", body: body === undefined ? undefined : JSON.stringify(body), credentials: "same-origin" }, { cookieOnly: true }),
  put: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: "PUT", body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "DELETE" }),
};
