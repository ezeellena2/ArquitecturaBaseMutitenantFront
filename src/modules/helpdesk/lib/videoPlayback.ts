/** S3 H6. Vincula el reproductor con una sesión y conserva en memoria solo la ventana en uso. */
import { ApiError } from "@/shared/api/ApiError";
import { api } from "@/shared/api/httpClient";
import { openBlobUrl } from "@/shared/lib/saveFile";

type PlaybackFailure = "unsupported" | "expired";

// El saneador emite fMP4 con el moov inicial, H.264 y AAC opcional. Leer el perfil real
// del avcC antes de abrir el SourceBuffer, sin buscar marcas en los datos de los fotogramas.
function codecs(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let pos = 0; pos + 8 <= bytes.length;) {
    const size = view.getUint32(pos);
    if (size < 8 || size > bytes.length - pos) break;
    if (view.getUint32(pos + 4) === 0x6d6f6f76) { // moov
      const meta = bytes.subarray(pos + 8, pos + size);
      const text = new TextDecoder("latin1").decode(meta);
      const avc = text.indexOf("avcC");
      if (avc < 0 || avc + 8 > meta.length || meta[avc + 4] !== 1) break;
      const profile = Array.from(meta.subarray(avc + 5, avc + 8), b => b.toString(16).padStart(2, "0")).join("");
      return `video/mp4; codecs="avc1.${profile}${text.includes("mp4a") ? ",mp4a.40.2" : ""}"`;
    }
    pos += size;
  }
}

async function readRange(path: string, start: number, expected: number | undefined, signal: AbortSignal,
  length?: number) {
  // El moov vacío del codificador cabe en la primera ventana. Luego, una sola lectura en vuelo.
  const end = Math.min(start + (length ?? (start ? 512 : 64) * 1024), expected ?? Infinity) - 1;
  const response = await api.response(path, {
    method: "GET", credentials: "same-origin", cache: "no-store", signal, redirect: "error",
    headers: { Accept: "video/mp4", Range: `bytes=${start}-${end}` },
  });
  signal.throwIfAborted();
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get("content-range") ?? "");
  const total = Number(match?.[3]);
  const last = Math.min(total - 1, end);
  if (response.status !== 206 || !match || !Number.isSafeInteger(total) || total <= start ||
      (expected !== undefined && total !== expected) || Number(match[1]) !== start || Number(match[2]) !== last ||
      !response.body) {
    throw new Error("Invalid playback range");
  }
  const bytes = new Uint8Array(last - start + 1);
  const reader = response.body.getReader();
  let used = 0;
  for (;;) {
    const { done, value } = await reader.read();
    signal.throwIfAborted();
    if (done) break;
    bytes.set(value, used); // Rechaza también un cuerpo mayor al rango anunciado.
    used += value.length;
  }
  if (used !== bytes.length) throw new Error("Incomplete playback range");
  return { bytes, total };
}

const downloadBytes = 4 * 1024 * 1024;

/**
 * Trae el archivo entero por tramos, solo cuando la persona pide descargarlo. Cada tramo vuelve a pasar por el permiso vigente.
 * Si la concesión breve vence a mitad de camino se pide otra, y sin acceso no se entrega nada.
 */
export async function readVideo(path: string, signal: AbortSignal, authorize: () => Promise<void>, progress: (share: number) => void) {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let start = 0;
  let total: number | undefined;
  await authorize();
  do {
    signal.throwIfAborted();
    let part: Awaited<ReturnType<typeof readRange>>;
    try {
      part = await readRange(path, start, total, signal, downloadBytes);
    } catch (error) {
      signal.throwIfAborted();
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
      await authorize();
      part = await readRange(path, start, total, signal, downloadBytes);
    }
    parts.push(part.bytes);
    start += part.bytes.length;
    total = part.total;
    progress(start / total);
  } while (start < total);
  return new Blob(parts, { type: "video/mp4" });
}

export function attachVideoPlayback(
  player: HTMLVideoElement, path: string, access: AbortSignal, failed: (reason: PlaybackFailure) => void,
) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let source: MediaSource;
  let preview: ReturnType<typeof openBlobUrl> | undefined;
  let buffer: SourceBuffer | undefined;
  let reading: AbortController | undefined;
  let total: number | undefined;
  let start = 0;
  let pruned = 0;

  function close() {
    if (signal.aborted) return;
    lifetime.abort();
    reading?.abort();
    if (preview) {
      player.removeAttribute("src");
      preview.release();
      player.load();
    }
  }

  function fail(reason: PlaybackFailure) {
    if (signal.aborted) return;
    close();
    failed(reason);
  }

  async function advance() {
    if (signal.aborted || source.readyState !== "open" || reading || buffer?.updating) return;
    try {
      if (start === total) {
        source.endOfStream();
        return;
      }
      if (player.paused) return;
      // Un bloque puede terminar a mitad de un fragmento. updateend también impulsa
      // la siguiente lectura cuando ese bloque aún no produjo tiempo reproducible.
      if (buffer?.buffered.length) {
        const time = player.currentTime;
        if (time - pruned > 20) {
          pruned = time - 15;
          buffer.remove(0, pruned);
          return;
        }
        if (buffer.buffered.end(buffer.buffered.length - 1) - time >= 8) return;
      }
      const range = new AbortController();
      reading = range;
      try {
        const part = await readRange(path, start, total, range.signal);
        if (range.signal.aborted || player.paused) return;
        if (!buffer) {
          const type = codecs(part.bytes);
          if (!type || !MediaSource.isTypeSupported(type)) return fail("unsupported");
          buffer = source.addSourceBuffer(type);
          buffer.addEventListener("updateend", pump, { signal });
          buffer.addEventListener("error", () => fail("expired"), { signal });
        }
        buffer.appendBuffer(part.bytes);
        start += part.bytes.length;
        total = part.total;
      } catch {
        if (!range.signal.aborted) fail("expired");
      } finally {
        if (reading === range) reading = undefined;
      }
    } catch {
      fail("expired");
    }
  }

  function pump() { void advance(); }
  if (access.aborted) return close;
  access.addEventListener("abort", close, { signal });
  try {
    source = new MediaSource();
    preview = openBlobUrl(source);
    source.addEventListener("sourceopen", pump, { signal });
    player.addEventListener("play", pump, { signal });
    player.addEventListener("timeupdate", pump, { signal });
    player.addEventListener("pause", () => { reading?.abort(); reading = undefined; }, { signal });
    player.addEventListener("error", () => fail("expired"), { signal });
    player.src = preview.url;
  } catch {
    fail("unsupported");
  }
  return close;
}
