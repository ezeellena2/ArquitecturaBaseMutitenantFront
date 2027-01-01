// K3. El navegador y el archivo son ficticios, la URL de reproducción pertenece solo a este visor.
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { api } from "@/shared/api/httpClient";
import { attachVideoPlayback } from "./videoPlayback";

const path = "/api/organization/helpdesk/requests/pedido/captures/video";
const chunk = 64 * 1024;

function part(audio = false, total = chunk + 1) {
  const bytes = new Uint8Array(chunk);
  bytes.set([0, 0, 0, 32, ...new TextEncoder().encode("moov"), 0, 0, 0, 12,
    ...new TextEncoder().encode("avcC"), 1, 100, 0, 31]);
  if (audio) bytes.set(new TextEncoder().encode("mp4a"), 24);
  return new Response(bytes, { status: 206, headers: { "Content-Range": `bytes 0-${chunk - 1}/${total}` } });
}

function playback() {
  const element = document.createElement("video");
  let paused = true;
  Object.defineProperty(element, "paused", { get: () => paused });
  vi.spyOn(element, "load").mockImplementation(() => {});
  const buffer = Object.assign(new EventTarget(), {
    updating: false, appendBuffer: vi.fn(), remove: vi.fn(),
    buffered: { length: 0, start: () => 0, end: () => 30 },
  });
  class Source extends EventTarget {
    static isTypeSupported = vi.fn(() => true);
    readyState = "open";
    addSourceBuffer = vi.fn(() => buffer);
    endOfStream = vi.fn();
  }
  vi.stubGlobal("MediaSource", Source);
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:temporal");
  const release = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const get = vi.spyOn(api, "response");
  const failed = vi.fn();
  const access = new AbortController();
  const close = attachVideoPlayback(element, path, access.signal, failed);
  const source = create.mock.calls[0][0] as unknown as Source;
  source.dispatchEvent(new Event("sourceopen"));
  function play() { paused = false; element.dispatchEvent(new Event("play")); }
  function pause() { paused = true; element.dispatchEvent(new Event("pause")); }
  return { access, buffer, source, element, get, failed, release, close, play, pause };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([true, false])("pide rangos contiguos solo al reproducir, con el audio de origen %s", async audio => {
  const { get, element, source, buffer, play, pause, close, release } = playback();
  get.mockResolvedValueOnce(part(audio)).mockResolvedValueOnce(new Response("x", {
    status: 206, headers: { "Content-Range": `bytes ${chunk}-${chunk}/${chunk + 1}` },
  }));
  expect(element.src).toBe("blob:temporal");
  expect(get).not.toHaveBeenCalled();
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  expect(get).toHaveBeenCalledExactlyOnceWith(path, expect.objectContaining({
    headers: expect.objectContaining({ Range: `bytes=0-${chunk - 1}` }),
    credentials: "same-origin", cache: "no-store", signal: expect.any(AbortSignal),
  }));
  expect(source.addSourceBuffer).toHaveBeenCalledWith(`video/mp4; codecs="avc1.64001f${audio ? ",mp4a.40.2" : ""}"`);
  pause();
  buffer.dispatchEvent(new Event("updateend"));
  expect(get).toHaveBeenCalledOnce();
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledTimes(2));
  expect(get.mock.calls[1][1]?.headers).toMatchObject({ Range: `bytes=${chunk}-${chunk}` });
  buffer.dispatchEvent(new Event("updateend"));
  expect(source.endOfStream).toHaveBeenCalledOnce();
  close();
  expect(element).not.toHaveAttribute("src");
  expect(release).toHaveBeenCalledExactlyOnceWith("blob:temporal");
});

it("limita el adelanto y retira lo ya reproducido antes de seguir", async () => {
  const { get, buffer, element, play, close } = playback();
  get.mockResolvedValueOnce(part());
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  buffer.buffered.length = 1;
  buffer.dispatchEvent(new Event("updateend"));
  expect(get).toHaveBeenCalledOnce();
  element.currentTime = 29;
  element.dispatchEvent(new Event("timeupdate"));
  expect(buffer.remove).toHaveBeenCalledWith(0, expect.any(Number));
  expect(get).toHaveBeenCalledOnce();
  close();
});

it("si el fragmento supera el bloque sigue tras updateend, sin adelantar otro hasta que termine", async () => {
  const { get, buffer, element, play, close } = playback();
  const total = chunk * 10;
  get.mockResolvedValueOnce(part(false, total)).mockResolvedValueOnce(new Response(new Uint8Array(chunk * 8), {
    status: 206, headers: { "Content-Range": `bytes ${chunk}-${chunk * 9 - 1}/${total}` },
  }));
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  buffer.updating = true;
  element.dispatchEvent(new Event("timeupdate"));
  expect(get).toHaveBeenCalledOnce();
  buffer.updating = false;
  buffer.dispatchEvent(new Event("updateend"));
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledTimes(2));
  expect(get.mock.calls[1][1]?.headers).toMatchObject({ Range: `bytes=${chunk}-${chunk * 9 - 1}` });
  close();
});

it("al cambiar de tamaño entre rangos solicita nueva autorización y descarta el segundo", async () => {
  const { get, buffer, play, failed } = playback();
  get.mockResolvedValueOnce(part()).mockResolvedValueOnce(new Response("x", {
    status: 206, headers: { "Content-Range": `bytes ${chunk}-${chunk}/${chunk + 2}` },
  }));
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  buffer.dispatchEvent(new Event("updateend"));
  await vi.waitFor(() => expect(failed).toHaveBeenCalledExactlyOnceWith("expired"));
  expect(buffer.appendBuffer).toHaveBeenCalledOnce();
});

it("si el servidor retira el permiso después de un rango no vuelve a pedirlo solo", async () => {
  const { get, buffer, element, play, failed, release } = playback();
  get.mockResolvedValueOnce(part()).mockRejectedValueOnce(ApiError.client(404, "Helpdesk.Request.NotFound"));
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  buffer.dispatchEvent(new Event("updateend"));
  await vi.waitFor(() => expect(failed).toHaveBeenCalledExactlyOnceWith("expired"));
  element.dispatchEvent(new Event("timeupdate"));
  play();
  expect(get).toHaveBeenCalledTimes(2);
  expect(element).not.toHaveAttribute("src");
  expect(release).toHaveBeenCalledOnce();
});

it("aborta el segundo rango y descarta su respuesta tardía al revocar", async () => {
  const { get, buffer, play, access, failed, release } = playback();
  let respond!: (response: Response) => void;
  const late = new Promise<Response>(resolve => { respond = resolve; });
  get.mockResolvedValueOnce(part()).mockReturnValueOnce(late);
  play();
  await vi.waitFor(() => expect(buffer.appendBuffer).toHaveBeenCalledOnce());
  buffer.dispatchEvent(new Event("updateend"));
  expect(get).toHaveBeenCalledTimes(2);
  access.abort();
  expect(get.mock.calls[1][1]?.signal?.aborted).toBe(true);
  respond(new Response("x", { status: 206, headers: { "Content-Range": `bytes ${chunk}-${chunk}/${chunk + 1}` } }));
  await late;
  expect(release).toHaveBeenCalledOnce();
  expect(buffer.appendBuffer).toHaveBeenCalledOnce();
  expect(failed).not.toHaveBeenCalled();
});

it.each([[200, ""], [206, ""], [206, "bytes 1-2/3"], [206, "bytes 0-65536/65537"], [206, "bytes 0-2/3"]] as const)(
  "rechaza %i con rango ausente, incorrecto o cuerpo truncado (%s)", async (status, range) => {
    const { get, play, buffer, failed, release } = playback();
    get.mockResolvedValueOnce(new Response("x", { status, headers: { "Content-Range": range } }));
    play();
    await vi.waitFor(() => expect(failed).toHaveBeenCalledExactlyOnceWith("expired"));
    expect(buffer.appendBuffer).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledOnce();
  });
