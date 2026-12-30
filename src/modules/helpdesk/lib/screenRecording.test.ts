/** Solo simula el selector del navegador, las pistas y los últimos bloques del grabador. */
import { QueryClient } from "@tanstack/react-query";
import type { User } from "oidc-client-ts";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { businessE6Admin } from "@/test/mocks/currentUsers";
import { createScreenRecording, type RecordingState } from "./screenRecording";

const profile: User["profile"] = {
  iss: "https://example.test", aud: "web", sub: "ana", iat: 1, exp: 4102444800, access: "business", tenant_id: "uno",
};
const owner = {
  ...businessE6Admin, id: "ana", activeTenantId: "uno", features: ["helpdesk"],
  effectivePermissions: { organization: ["helpdesk.request"], platform: [], companies: {} },
};
const limits = { durationMs: 1200, maxBytes: 6 };

class Track extends EventTarget {
  readyState = "live";
  stop = vi.fn(() => { this.readyState = "ended"; });
  readonly kind: string;
  constructor(kind = "video") { super(); this.kind = kind; }
}

class Recorder extends EventTarget {
  state = "inactive";
  mimeType = "video/webm";
  start = vi.fn(() => { this.state = "recording"; });
  stop = vi.fn(() => { this.state = "inactive"; });
  data(text: string) {
    this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob([text], { type: this.mimeType }) }));
  }
  finish(text = "fin") {
    this.data(text);
    this.dispatchEvent(new Event("stop"));
  }
}

function setup() {
  const client = new QueryClient();
  client.setQueryData(currentUserQueryKey, owner);
  const track = new Track();
  const tracks = [track];
  const stream = { getTracks: () => tracks } as unknown as MediaStream;
  const request = vi.fn(async (_options?: DisplayMediaStreamOptions) => stream);
  const recorder = new Recorder();
  const construct = vi.fn();
  class TestRecorder {
    constructor(input: MediaStream) { construct(input); return recorder; }
  }
  const browser = {
    mediaDevices: { getDisplayMedia: request },
    MediaRecorder: TestRecorder as unknown as typeof MediaRecorder,
  };
  const changed = vi.fn<(state: RecordingState) => void>();
  const control = createScreenRecording(client, profile, browser, changed);
  return { client, track, tracks, stream, request, recorder, construct, browser, changed, control };
}

beforeEach(() => { vi.useFakeTimers(); selectSession(profile); });
afterEach(() => { selectSession(undefined); vi.useRealTimers(); });

it("abrir el pedido no pide acceso, Grabar pide solo pantalla una vez y Detener espera el último bloque", async () => {
  const { request, construct, stream, recorder, track, control, changed } = setup();
  expect(request).not.toHaveBeenCalled();
  const start = control.start(limits);
  expect(request).toHaveBeenCalledWith({ video: true, audio: false });
  expect(construct).not.toHaveBeenCalled();
  await control.start(limits);
  await start;
  expect(request).toHaveBeenCalledOnce();
  expect(construct).toHaveBeenCalledWith(stream);
  expect(recorder.start).toHaveBeenCalledOnce();
  recorder.data("abc");
  control.stop();
  control.stop();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(recorder.stop).toHaveBeenCalledOnce();
  expect(changed).toHaveBeenLastCalledWith({ phase: "stopping", reason: "user" });
  recorder.finish();
  const last = changed.mock.lastCall?.[0];
  expect(last?.phase).toBe("ready");
  if (last?.phase !== "ready") throw new Error("Sin revisión");
  expect(last.video.size).toBe(6);
  expect(last.video.type).toBe("video/webm");
  selectSession({ ...profile, tenant_id: "dos" });
  expect(changed).toHaveBeenLastCalledWith({ phase: "discarded" });
});

it.each([["NotAllowedError", "denied"], ["AbortError", "idle"], ["NotReadableError", "failed"]])(
  "permiso %s sin pista ni reintento automático", async (error, phase) => {
    const { control, request, construct, changed } = setup();
    request.mockRejectedValueOnce(new DOMException("", error));
    await control.start(limits);
    expect(changed).toHaveBeenLastCalledWith({ phase });
    expect(construct).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledOnce();
  },
);

it("sin grabador o sin límites válidos no se abre el selector", async () => {
  const { control, browser, request, changed } = setup();
  await control.start({ ...limits, maxBytes: 0 });
  await control.start({ ...limits, durationMs: Number.NaN });
  await control.start({ ...limits, durationMs: 2 ** 32 });
  expect(changed).toHaveBeenLastCalledWith({ phase: "unavailable" });
  Reflect.deleteProperty(browser, "MediaRecorder");
  await control.start(limits);
  expect(changed).toHaveBeenLastCalledWith({ phase: "unsupported" });
  expect(request).not.toHaveBeenCalled();
});

it.each(["cancel", "leave", "organization", "pagehide"])("aceptación tardía tras %s suelta la pista sin grabar", async reason => {
  const { control, track, construct, stream, request, changed } = setup();
  let grant!: (stream: MediaStream) => void;
  request.mockImplementationOnce(() => new Promise(resolve => { grant = resolve; }));
  const pending = control.start(limits);
  if (reason === "cancel") control.cancel();
  if (reason === "leave") control.dispose();
  if (reason === "pagehide") window.dispatchEvent(new Event("pagehide"));
  if (reason === "organization") { selectSession({ ...profile, tenant_id: "dos" }); selectSession(profile); }
  grant(stream);
  await pending;
  expect(track.stop).toHaveBeenCalledOnce();
  expect(construct).not.toHaveBeenCalled();
  expect(changed).toHaveBeenLastCalledWith({ phase: reason === "cancel" ? "idle" : "discarded" });
});

it.each(["account", "organization", "access", "logout", "permission", "module", "pagehide", "dispose"])(
  "descarta al cambiar %s, sin aceptar eventos tardíos ni reutilizar el control", async reason => {
    const { control, track, client, request, recorder, changed } = setup();
    await control.start(limits);
    recorder.data("abc");
    if (reason === "account") selectSession({ ...profile, sub: "otro" });
    if (reason === "organization") { selectSession({ ...profile, tenant_id: "dos" }); selectSession(profile); }
    if (reason === "access") selectSession({ ...profile, access: "consumer" });
    if (reason === "logout") selectSession(undefined);
    if (reason === "permission") client.setQueryData(currentUserQueryKey, { ...owner, effectivePermissions: { ...owner.effectivePermissions, organization: ["helpdesk.readall"] } });
    if (reason === "module") client.setQueryData(currentUserQueryKey, { ...owner, features: [] });
    if (reason === "pagehide") window.dispatchEvent(new Event("pagehide"));
    if (reason === "dispose") control.dispose();
    expect(track.stop).toHaveBeenCalledOnce();
    expect(recorder.stop).toHaveBeenCalledOnce();
    recorder.finish();
    await control.start(limits);
    expect(request).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith({ phase: "discarded" });
    expect(changed.mock.calls.some(([state]) => state.phase === "ready")).toBe(false);
  },
);

it("renovar la misma sesión no interrumpe la captura, el límite la detiene sin enviar", async () => {
  const { control, recorder, track, changed } = setup();
  await control.start(limits);
  selectSession({ ...profile, iat: 2 });
  vi.advanceTimersByTime(limits.durationMs - 1);
  expect(track.stop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(track.stop).toHaveBeenCalledOnce();
  recorder.finish();
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ phase: "ready", reason: "duration" }));
});

it("al completar los bytes se detiene, si el último bloque excede el máximo se rechaza todo", async () => {
  const { control, recorder, track, changed } = setup();
  await control.start(limits);
  recorder.data("123456");
  expect(track.stop).toHaveBeenCalledOnce();
  recorder.finish("7");
  expect(changed).toHaveBeenLastCalledWith({ phase: "tooLarge" });
});

it("si llega audio inesperado libera todas las pistas sin crear el grabador", async () => {
  const { control, track, tracks, construct, changed } = setup();
  const audio = new Track("audio");
  tracks.push(audio);
  await control.start(limits);
  expect(track.stop).toHaveBeenCalledOnce();
  expect(audio.stop).toHaveBeenCalledOnce();
  expect(construct).not.toHaveBeenCalled();
  expect(changed).toHaveBeenLastCalledWith({ phase: "failed" });
});

it("cancelar antes del último bloque del navegador no deja video", async () => {
  const { control, track, recorder, changed } = setup();
  await control.start(limits);
  track.dispatchEvent(new Event("ended"));
  expect(recorder.stop).toHaveBeenCalledOnce();
  control.cancel();
  recorder.finish();
  expect(changed).toHaveBeenLastCalledWith({ phase: "idle" });
});

it("sin permiso de alta vigente no pide capturar", async () => {
  const { control, request, client } = setup();
  client.removeQueries({ queryKey: currentUserQueryKey });
  await control.start(limits);
  expect(request).not.toHaveBeenCalled();
});

it("un permiso viejo no toma el lugar de la grabación nueva", async () => {
  const { control, construct, request, track, recorder, changed } = setup();
  const old = new Track();
  let grant!: (stream: MediaStream) => void;
  request.mockImplementationOnce(() => new Promise(resolve => { grant = resolve; }));
  const pending = control.start(limits);
  control.cancel();
  await control.start(limits);
  grant({ getTracks: () => [old] } as unknown as MediaStream);
  await pending;
  expect(old.stop).toHaveBeenCalledOnce();
  expect(track.stop).not.toHaveBeenCalled();
  expect(construct).toHaveBeenCalledOnce();
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ phase: "recording" }));
  control.cancel();
  expect(track.stop).toHaveBeenCalledOnce();
  recorder.finish();
  expect(changed).toHaveBeenLastCalledWith({ phase: "idle" });
});

it.each(["error", "empty", "failure", "overflow"])("descarta la grabación inválida por %s", async reason => {
  const { control, track, recorder, changed } = setup();
  if (reason === "failure") recorder.start.mockImplementationOnce(() => { throw new DOMException("", "NotSupportedError"); });
  await control.start(limits);
  if (reason === "error") recorder.dispatchEvent(new Event("error"));
  if (reason === "empty") recorder.finish("");
  if (reason === "overflow") recorder.data("1234567");
  expect(track.stop).toHaveBeenCalledOnce();
  recorder.finish();
  vi.advanceTimersByTime(limits.durationMs);
  expect(changed).toHaveBeenLastCalledWith({ phase: reason === "overflow" ? "tooLarge" : "failed" });
  expect(changed.mock.calls.some(([state]) => state.phase === "ready")).toBe(false);
});

it("navegar sin cambiar el acceso conserva la grabación y el fin de compartir permite la revisión", async () => {
  const { control, track, recorder, changed } = setup();
  await control.start(limits);
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(track.stop).not.toHaveBeenCalled();
  track.dispatchEvent(new Event("ended"));
  recorder.finish();
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ phase: "ready", reason: "browser" }));
  control.cancel();
  expect(changed).toHaveBeenLastCalledWith({ phase: "idle" });
});

it("si se revoca el permiso mientras se detiene no entrega el último bloque", async () => {
  const { control, client, recorder, changed } = setup();
  await control.start(limits);
  control.stop();
  client.removeQueries({ queryKey: currentUserQueryKey });
  recorder.finish();
  expect(changed).toHaveBeenLastCalledWith({ phase: "discarded" });
  expect(changed.mock.calls.some(([state]) => state.phase === "ready")).toBe(false);
});
