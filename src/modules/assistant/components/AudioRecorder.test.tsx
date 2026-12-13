import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { AudioRecorder } from "./AudioRecorder";

const nativeDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
const microphoneStop = vi.fn();
const request = vi.fn(async () => ({ getTracks: () => [{ stop: microphoneStop }] }));

class TestRecorder {
  state = "inactive";
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  start() { this.state = "recording"; }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["grabación"]) });
    this.onstop?.();
  }
}

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  vi.stubGlobal("MediaRecorder", TestRecorder);
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: request } });
  request.mockClear();
  microphoneStop.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (nativeDevices) Object.defineProperty(navigator, "mediaDevices", nativeDevices);
  else Reflect.deleteProperty(navigator, "mediaDevices");
});

it("graba por acción explícita, libera el micrófono y devuelve el audio transcripto para revisar", async () => {
  const upload = vi.fn();
  const done = vi.fn();
  server.use(
    http.post("/api/organization/assistant/audio", ({ request: uploadRequest }) => {
      upload(uploadRequest.headers.get("Idempotency-Key"));
      return HttpResponse.json({ state: "Pending" }, { status: 202 });
    }),
    http.get("/api/organization/assistant/audio/:id", () => HttpResponse.json({
      state: "Ready", transcript: "Armame un formulario para recibir mercadería.",
    })),
  );
  const user = userEvent.setup();
  renderWithProviders(<AudioRecorder mimeType="audio/webm" maxBytes={1000} disabled={false} onReady={done} onError={vi.fn()} />);
  const record = await screen.findByRole("button", { name: "Grabar audio" });
  expect(request).not.toHaveBeenCalled();
  await user.click(record);
  expect(upload).not.toHaveBeenCalled();
  expect(await screen.findByRole("timer")).toHaveTextContent("Grabando · 0:00");
  const stop = await screen.findByRole("button", { name: "Detener" });
  expect(stop).toHaveFocus();
  await user.click(stop);
  await waitFor(() => expect(done).toHaveBeenCalledExactlyOnceWith({
    requestId: expect.any(String), transcript: "Armame un formulario para recibir mercadería.",
  }));
  expect(upload).toHaveBeenCalledExactlyOnceWith(expect.any(String));
  expect(microphoneStop).toHaveBeenCalledTimes(1);
});

it("libera el micrófono si se deja la pantalla y no sube la grabación", async () => {
  const upload = vi.fn();
  server.use(http.post("/api/organization/assistant/audio", () => {
    upload();
    return HttpResponse.json({ state: "Pending" }, { status: 202 });
  }));
  const user = userEvent.setup();
  const view = renderWithProviders(<AudioRecorder mimeType="audio/webm" maxBytes={1000} disabled={false}
    onReady={vi.fn()} onError={vi.fn()} />);
  await user.click(await screen.findByRole("button", { name: "Grabar audio" }));
  await screen.findByRole("button", { name: "Detener" });
  view.unmount();
  expect(microphoneStop).toHaveBeenCalledTimes(1);
  expect(upload).not.toHaveBeenCalled();
});


it("descarta la grabación, libera el micrófono y devuelve el foco sin guardar audio", async () => {
  const upload = vi.fn();
  const done = vi.fn();
  server.use(http.post("/api/organization/assistant/audio", () => {
    upload();
    return HttpResponse.json({ state: "Pending" }, { status: 202 });
  }));
  const user = userEvent.setup();
  renderWithProviders(<AudioRecorder mimeType="audio/webm" maxBytes={1000} disabled={false} onReady={done} onError={vi.fn()} />);
  await user.click(await screen.findByRole("button", { name: "Grabar audio" }));
  expect(await screen.findByRole("button", { name: "Detener" })).toHaveFocus();
  const start = performance.now();
  const time = vi.spyOn(performance, "now").mockReturnValue(start + 12_000);
  try {
    await waitFor(() => expect(screen.getByRole("timer")).toHaveTextContent("Grabando · 0:12"), { timeout: 1800 });
  } finally { time.mockRestore(); }
  await user.click(screen.getByRole("button", { name: "Descartar" }));
  expect(await screen.findByRole("button", { name: "Grabar audio" })).toHaveFocus();
  expect(microphoneStop).toHaveBeenCalledTimes(1);
  expect(done).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
});
