/** S3 · Reserva, envío binario, confirmación y permiso de reproducción por acceso. */
import { Blob as FetchBlob } from "node:buffer";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { server } from "@/test/mocks/server";
import { authorizeVideo, capturePath, videoTransfer } from "./video";

const grantId = "11000000-0000-4000-8000-000000000009";
const key = "11000000-0000-4000-8000-000000000011";
const root = "/api/organization/helpdesk/videos";

it("S3 · conserva identidad del permiso y entrega bytes crudos, sin nombre de archivo ni clave en la URL", async () => {
  const signal = new AbortController().signal;
  const input = { byteLength: 4, mediaType: "video/mp4", previousGrantId: key };
  const grant = { grantId, completed: false, expiresAtUtc: "2030-01-02T00:00:00Z" };
  const calls: unknown[] = [];
  server.use(
    http.post(root, async ({ request }) => {
      calls.push(request.headers.get("Idempotency-Key"), await request.json(), new URL(request.url).search);
      return HttpResponse.json(grant);
    }),
    http.put(root + "/" + grantId + "/blocks/0", async ({ request }) => {
      calls.push(request.headers.get("content-type"), Array.from(new Uint8Array(await request.arrayBuffer())));
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(root + "/" + grantId + "/complete", async ({ request }) => {
      calls.push(await request.text());
      return HttpResponse.json({ ...grant, completed: true });
    }),
  );
  await expect(videoTransfer.reserve(input, key, signal)).resolves.toEqual(grant);
  await videoTransfer.put(grantId, 0, new FetchBlob([new Uint8Array([0, 255, 12, 7])]) as unknown as Blob, signal);
  await expect(videoTransfer.complete(grantId, signal)).resolves.toMatchObject({ grantId, completed: true });
  expect(calls).toEqual([key, input, "", "application/octet-stream", [0, 255, 12, 7], ""]);
});

it.each(["organization", "platform"] as const)("S3 · pide reproducción en %s sin entregar el enlace a otro acceso", async access => {
  const path = "/api/" + access + "/helpdesk/requests/" + key + "/captures/" + grantId;
  const proof = vi.fn(() => new HttpResponse(null, { status: 204 }));
  server.use(http.post(path + "/playback", proof));
  expect(capturePath(access, key, grantId)).toBe(path);
  await authorizeVideo(access, key, grantId, new AbortController().signal);
  expect(proof).toHaveBeenCalledOnce();
});
