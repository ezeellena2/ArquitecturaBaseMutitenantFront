// S3 H6. Solo los bloques confirmados avanzan el envío. El permiso y los intentos pertenecen a un borrador.
import { expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { utcAfterDays } from "@/shared/time/serverClock";
import { createRequestVideoUpload, type VideoGrant, type VideoTransfer, type VideoUploadState } from "./requestVideoUpload";

function setup() {
  const scope = new AbortController();
  const video = new Blob(["abcdefghijklmnopqrstuvwxy"], { type: "video/mp4" });
  const grant = { grantId: "uno", completed: false, expiresAtUtc: utcAfterDays(1) };
  const reserve = vi.fn<VideoTransfer["reserve"]>().mockResolvedValue(grant);
  const put = vi.fn<VideoTransfer["put"]>().mockResolvedValue(undefined);
  const complete = vi.fn<VideoTransfer["complete"]>().mockImplementation(async grantId => ({ ...grant, grantId, completed: true }));
  const states: VideoUploadState[] = [];
  const upload = createRequestVideoUpload(video, 8, scope.signal, { reserve, put, complete }, state => states.push(state));
  return { upload, grant, scope, reserve, put, complete, last: () => states.at(-1) };
}

it("al cortar al 64 % repite solo la parte incierta y respeta la longitud final", async () => {
  const { upload, put, reserve, complete, last } = setup();
  put.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockRejectedValueOnce(ApiError.network());
  await upload.run();
  expect(last()).toEqual({ phase: "interrupted", progress: 0.64 });
  await upload.run();
  expect(reserve).toHaveBeenCalledExactlyOnceWith({ byteLength: 25, mediaType: "video/mp4" }, expect.any(String), expect.any(AbortSignal));
  expect(put.mock.calls.map(([id, n, data]) => [id, n, data.size])).toEqual([
    ["uno", 0, 8], ["uno", 1, 8], ["uno", 2, 8], ["uno", 2, 8], ["uno", 3, 1],
  ]);
  expect(complete).toHaveBeenCalledOnce();
  expect(last()).toMatchObject({ phase: "complete", progress: 1, grantId: "uno" });
});

it.each([false, true])("renueva sin mezclar bloques, recuperado %s", async completed => {
  const { upload, grant, put, reserve, complete, last } = setup();
  put.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockImplementationOnce(async () => {
    grant.expiresAtUtc = utcAfterDays(-1);
    throw ApiError.client(404, "Helpdesk.Request.NotFound");
  });
  await upload.run();
  expect(last()).toEqual({ phase: "expired", progress: 0.64 });
  reserve.mockResolvedValueOnce({ grantId: "dos", expiresAtUtc: utcAfterDays(1), completed });
  await upload.run();
  expect(reserve.mock.calls[1][0].previousGrantId).toBe("uno");
  expect(reserve.mock.calls[1][1]).not.toBe(reserve.mock.calls[0][1]);
  expect(put.mock.calls.slice(3).map(([id, index]) => [id, index])).toEqual(completed ? [] :
    [["dos", 0], ["dos", 1], ["dos", 2], ["dos", 3]]);
  expect(complete).toHaveBeenCalledTimes(completed ? 0 : 1);
  expect(last()).toMatchObject({ phase: "complete", progress: 1, grantId: "dos" });
});

it("repite una reserva incierta con la misma clave y recupera el cierre sin volver a subir", async () => {
  const { upload, put, reserve, complete, last } = setup();
  reserve.mockRejectedValueOnce(ApiError.network());
  complete.mockRejectedValueOnce(ApiError.network());
  await upload.run();
  await upload.run();
  expect(reserve.mock.calls[0][1]).toBe(reserve.mock.calls[1][1]);
  expect(last()?.phase).toBe("interrupted");
  await upload.run();
  await upload.run();
  expect(put).toHaveBeenCalledTimes(4);
  expect(complete).toHaveBeenCalledTimes(2);
  expect(last()?.phase).toBe("complete");
});

it("una versión distinta obliga a revisar, jamás continúa con el desplazamiento anterior", async () => {
  const { upload, put, last, reserve, grant, complete } = setup();
  put.mockResolvedValueOnce(undefined).mockRejectedValueOnce(ApiError.client(409, "General.ConcurrencyConflict"));
  await upload.run();
  expect(last()?.phase).toBe("conflict");
  reserve.mockResolvedValueOnce({ ...grant, grantId: "ajeno" });
  await upload.run();
  expect(last()?.phase).toBe("conflict");
  expect(put).toHaveBeenCalledTimes(2);
  expect(complete).not.toHaveBeenCalled();
  await upload.run();
  expect(put.mock.calls[2][1]).toBe(0);
});

it.each(["cancel", "revoke"])("impide doble clic y confirmación tardía tras %s", async cause => {
  const { upload, grant, scope, reserve, put, last } = setup();
  let resolve!: (grant: VideoGrant) => void;
  reserve.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  const pending = upload.run();
  await upload.run();
  expect(reserve).toHaveBeenCalledOnce();
  if (cause === "cancel") upload.cancel();
  else scope.abort();
  expect(reserve.mock.calls[0][2].aborted).toBe(true);
  resolve(grant);
  await pending;
  expect(put).not.toHaveBeenCalled();
  expect(last()?.phase).toBe(cause === "cancel" ? "canceled" : "discarded");
  if (cause === "cancel") {
    await upload.run();
    expect(reserve.mock.calls[1][1]).toBe(reserve.mock.calls[0][1]);
    expect(last()?.phase).toBe("complete");
  }
});

it("no ofrece renovar ni seguir si el permiso vigente fue revocado", async () => {
  const { upload, put, complete, last } = setup();
  put.mockRejectedValueOnce(ApiError.client(403, "General.Forbidden"));
  await upload.run();
  await upload.run();
  expect(last()?.phase).toBe("discarded");
  expect(put).toHaveBeenCalledOnce();
  expect(complete).not.toHaveBeenCalled();
});
