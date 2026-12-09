import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, configureHttpClient, resetHttpClient } from "./httpClient";

class UploadRequest extends EventTarget {
  static instances: UploadRequest[] = [];
  readonly upload = new EventTarget();
  readonly headers = new Headers();
  status = 0;
  statusText = "";
  responseText = "";
  body?: FormData;

  open = vi.fn();
  setRequestHeader = (name: string, value: string) => this.headers.set(name, value);
  getAllResponseHeaders = () => "content-type: application/json\r\nretry-after: 7\r\n";
  send = (body: FormData) => { this.body = body; UploadRequest.instances.push(this); };
  abort = vi.fn(() => {
    this.dispatchEvent(new Event("abort"));
    this.dispatchEvent(new Event("loadend"));
  });

  finish(status: number, body: object) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.dispatchEvent(new Event("load"));
    this.dispatchEvent(new Event("loadend"));
  }
}

afterEach(() => {
  UploadRequest.instances = [];
  resetHttpClient();
  vi.unstubAllGlobals();
});

describe("progreso de subida en httpClient", () => {
  it("reusa la renovación, el multipart y la clave, y transporta el 429 con Retry-After", async () => {
    vi.stubGlobal("XMLHttpRequest", UploadRequest);
    configureHttpClient({ getAccessToken: () => "old", renewAccessToken: async () => "new" });
    const form = new FormData();
    form.append("file", "archivo");
    const onUploadProgress = vi.fn();
    const pending = api.postForm("/api/upload", form, {
      onUploadProgress, headers: { "Idempotency-Key": "same", "Content-Type": "ignore" },
    }).catch((error: unknown) => error);

    const first = UploadRequest.instances[0];
    expect(first.open).toHaveBeenCalledWith("POST", new URL("/api/upload", location.href).href);
    first.upload.dispatchEvent(new ProgressEvent("progress", { lengthComputable: true, loaded: 2, total: 4 }));
    expect(onUploadProgress).toHaveBeenCalledWith(0.5);
    expect(first.headers.get("authorization")).toBe("Bearer old");
    first.finish(401, { code: "Http.Unauthorized" });
    await waitFor(() => expect(UploadRequest.instances).toHaveLength(2));

    const retry = UploadRequest.instances[1];
    expect(retry.headers.get("authorization")).toBe("Bearer new");
    expect(retry.headers.get("idempotency-key")).toBe("same");
    expect(retry.headers.has("content-type")).toBe(false);
    expect(retry.body).toBe(form);
    retry.finish(429, { code: "WhatsApp.Chat.UploadQueueFull", traceId: "test-trace" });
    expect(await pending).toMatchObject({
      status: 429, code: "WhatsApp.Chat.UploadQueueFull", retryAfterSeconds: 7, traceId: "test-trace",
    });
  });

  it("aborta el envío en curso y no abre destinos externos", async () => {
    vi.stubGlobal("XMLHttpRequest", UploadRequest);
    const controller = new AbortController();
    const onUploadProgress = vi.fn();
    const pending = api.postForm("/api/upload", new FormData(), { signal: controller.signal, onUploadProgress });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(UploadRequest.instances[0].abort).toHaveBeenCalledTimes(1);

    await expect(api.postForm("https://outside.example/upload", new FormData(), { onUploadProgress }))
      .rejects.toMatchObject({ isNetworkError: true });
    expect(UploadRequest.instances).toHaveLength(1);
  });
});
