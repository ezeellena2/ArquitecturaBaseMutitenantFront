// V3F-Video. No hay grabación ni red. La página da acceso al video solo al autorizar la reproducción.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { selectSession } from "@/auth/sessionScope";
import { fixtureAuth } from "@/test/mocks/authContext";
import { ApiError } from "@/shared/api/ApiError";
import { api } from "@/shared/api/httpClient";
import { utcAfterDays } from "@/shared/time/serverClock";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { VideoTransfer } from "../lib/requestVideoUpload";
import { RequestVideo, RequestVideoViewer } from "./RequestVideo";

const button = (name: string) => screen.findByRole("button", { name });
const limits = { maxBytes: 25, blockBytes: 8, maxDurationSeconds: 38, mediaTypes: ["video/mp4", "video/quicktime", "video/webm"] };
function draft(type = "video/mp4", size = 25) {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:video-local");
  const scope = new AbortController();
  const file = new File(["x".repeat(size)], "prueba.mp4", { type });
  const ready = vi.fn(), discarded = vi.fn();
  const grant = { grantId: "carga", completed: false, expiresAtUtc: utcAfterDays(1) };
  const reserve = vi.fn<VideoTransfer["reserve"]>().mockResolvedValue(grant);
  const put = vi.fn<VideoTransfer["put"]>().mockResolvedValue(undefined);
  const complete = vi.fn<VideoTransfer["complete"]>().mockResolvedValue({ ...grant, completed: true });
  function Draft() {
    const [present, setPresent] = useState(true);
    return <>
      {present && <RequestVideo file={file} name={file.name} limits={limits} access={scope.signal}
        transfer={{ reserve, put, complete }} onRemove={() => setPresent(false)}
        onDiscard={discarded} onReady={ready} />}
      <textarea defaultValue="Borrador privado" aria-label="Detalle" />
    </>;
  }
  const view = renderWithProviders(<Draft />, { as: "business-admin" });
  async function metadata(duration = 38) {
    const player = await screen.findByLabelText("Vista previa del video");
    Object.defineProperty(player, "duration", { configurable: true, value: duration });
    fireEvent.loadedMetadata(player);
  }
  return { ...view, scope, metadata, ready, discarded, reserve, put, complete };
}

it("interrupción al 64 %, reanudación y retiro conservan el texto", async () => {
  const user = userEvent.setup();
  const flow = draft();
  flow.put.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockRejectedValueOnce(ApiError.network());
  await flow.metadata();
  expect(screen.getByText("prueba.mp4")).toBeVisible();
  expect(flow.reserve).not.toHaveBeenCalled();
  await user.click(await button("Subir video"));
  await button("Reanudar");
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0.64");
  expect(await axe(flow.container)).toHaveNoViolations();
  await user.click(await button("Reanudar"));
  expect(await screen.findByText("Video listo para enviar")).toBeVisible();
  expect(flow.ready).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ grantId: "carga" }));
  await user.click(await button("Quitar video"));
  expect(screen.queryByText("prueba.mp4")).toBeNull();
  expect(screen.getByRole("textbox")).toHaveValue("Borrador privado");
});

it.each([["video/x-matroska", 20], ["video/mp4", 26], ["video/mp4", 0]] as const)(
  "rechaza %s de %i bytes antes de preparar la vista", async (type, size) => {
    const flow = draft(type, size);
    await button("Quitar video");
    expect(flow.container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("button", { name: "Subir video" })).toBeNull();
    expect(flow.reserve).not.toHaveBeenCalled();
  });

it.each([0, 38.1, Infinity])("rechaza una duración de %s segundos", async length => {
  const flow = draft();
  await flow.metadata(length);
  if (length === Infinity) fireEvent.durationChange(screen.getByLabelText("Vista previa del video"));
  expect(screen.getByRole("alert")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Subir video" })).toBeNull();
  expect(flow.reserve).not.toHaveBeenCalled();
});

it("mide una grabación WebM sin duración antes de ofrecer la carga", async () => {
  const flow = draft("video/webm");
  await flow.metadata(Infinity);
  expect(screen.queryByRole("button", { name: "Subir video" })).toBeNull();
  const player = screen.getByLabelText<HTMLVideoElement>("Vista previa del video");
  Object.defineProperty(player, "duration", { configurable: true, value: 12 });
  fireEvent.durationChange(player);
  expect(screen.getByText("00:12")).toBeVisible();
  expect(player.currentTime).toBe(0);
  await userEvent.click(await button("Subir video"));
  await waitFor(() => expect(flow.reserve).toHaveBeenCalledWith(
    expect.objectContaining({ mediaType: "video/webm" }), expect.any(String), expect.any(AbortSignal)));
});

it("un MOV que el navegador no reproduce se puede subir y el rechazo del servidor explica qué hacer", async () => {
  const flow = draft("video/quicktime");
  flow.complete.mockRejectedValueOnce(ApiError.client(409, "Helpdesk.Request.FilesUnavailable"));
  fireEvent.error(await screen.findByLabelText("Vista previa del video"));
  expect(screen.getByText(/no puede mostrar este video antes de subirlo/)).toBeVisible();
  await userEvent.click(await button("Subir video"));
  expect(await screen.findByText(/supera la duración permitida. Volvé a intentarlo/)).toBeVisible();
  expect(flow.ready).not.toHaveBeenCalled();
  await userEvent.click(await button("Volver a intentar"));
  await waitFor(() => expect(flow.ready).toHaveBeenCalledOnce());
  expect(flow.reserve).toHaveBeenCalledOnce();
});

it("una revocación durante la reserva retira la vista y no vuelve a adjuntar", async () => {
  const flow = draft();
  let finish!: () => void;
  flow.reserve.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({ grantId: "tardío", completed: true, expiresAtUtc: utcAfterDays(1) });
  }));
  await flow.metadata();
  await userEvent.click(await button("Subir video"));
  await button("Cancelar carga");
  await act(async () => { flow.scope.abort(); finish(); });
  expect(flow.container.querySelector("video")).toBeNull();
  expect(flow.discarded).toHaveBeenCalledOnce();
  expect(flow.ready).not.toHaveBeenCalled();
  expect(flow.put).not.toHaveBeenCalled();
});

function viewer(supported = true) {
  vi.stubGlobal("MediaSource", supported ? class extends EventTarget {} : undefined);
  onTestFinished(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:privado");
  const release = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  const scope = new AbortController();
  const authorize = vi.fn<(signal: AbortSignal) => Promise<void>>().mockResolvedValue(undefined);
  const path = "/api/organization/helpdesk/requests/pedido/captures/video";
  const view = renderWithProviders(<RequestVideoViewer name="ejemplo.mp4" access={scope.signal} path={path}
    authorize={authorize} />, { as: "business-admin" });
  return { ...view, scope, authorize, path, release };
}

it("informa la incompatibilidad sin pedir permiso ni publicar la ruta y solo ofrece descargarlo", async () => {
  const { authorize, container } = viewer(false);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(authorize).not.toHaveBeenCalled();
  expect(container.querySelector("video")).toBeNull();
  expect(screen.getAllByRole("button").map(item => item.textContent)).toEqual(["Descargar video"]);
});

const range = (start: number, text: string, total: number) => new Response(text, { status: 206,
  headers: { "Content-Range": `bytes ${start}-${start + text.length - 1}/${total}` } });

it("descarga solo al pedirlo, renueva el permiso vencido y guarda el archivo entero", async () => {
  const { authorize, path } = viewer();
  const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const size = 4 * 1024 * 1024;
  const read = vi.spyOn(api, "response")
    .mockResolvedValueOnce(range(0, "a".repeat(size), size + 3))
    .mockRejectedValueOnce(ApiError.client(404, "Helpdesk.Request.NotFound"))
    .mockResolvedValueOnce(range(size, "fin", size + 3));
  expect(read).not.toHaveBeenCalled();
  await userEvent.click(await button("Descargar video"));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect((save.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe("ejemplo.mp4.mp4");
  expect(authorize).toHaveBeenCalledTimes(2);
  expect(read.mock.calls.map(([url, init]) => [url, new Headers(init?.headers).get("Range")])).toEqual([
    [path, `bytes=0-${size - 1}`], [path, `bytes=${size}-${size + 2}`], [path, `bytes=${size}-${size + 2}`],
  ]);
  const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
  expect([blob.size, blob.type]).toEqual([size + 3, "video/mp4"]);
  expect(await button("Descargar video")).toBeVisible();
});

it("sin acceso la descarga no guarda nada y retira el visor", async () => {
  const { authorize, container } = viewer();
  const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const read = vi.spyOn(api, "response").mockResolvedValueOnce(range(0, "a".repeat(4 * 1024 * 1024), 4 * 1024 * 1024 + 2))
    .mockRejectedValue(ApiError.client(404, "Helpdesk.Request.NotFound"));
  authorize.mockResolvedValueOnce(undefined).mockRejectedValueOnce(ApiError.client(404, "Helpdesk.Request.NotFound"));
  await userEvent.click(await button("Descargar video"));
  await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  expect(container.querySelector("progress")).toBeNull();
  expect(read).toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it("cancelar la descarga no guarda el archivo incompleto", async () => {
  viewer();
  const save = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.spyOn(api, "response").mockImplementation((_, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
  }));
  await userEvent.click(await button("Descargar video"));
  await userEvent.click(await button("Cancelar descarga"));
  expect(await button("Descargar video")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(save).not.toHaveBeenCalled();
});

it("abre solo con permiso, vuelve a pedirlo tras error y corta el visor al salir", async () => {
  const { authorize, container, scope, release } = viewer();
  const user = userEvent.setup();
  expect(container.querySelector("video")).toBeNull();
  expect(authorize).not.toHaveBeenCalled();
  await user.click(await button("Reproducir video"));
  const player = await screen.findByLabelText("Reproducción de ejemplo.mp4");
  expect(player).toHaveAttribute("src", "blob:privado");
  fireEvent.error(player);
  expect(player).not.toHaveAttribute("src");
  await user.click(await button("Volver a solicitar acceso"));
  await screen.findByLabelText("Reproducción de ejemplo.mp4");
  expect(authorize).toHaveBeenCalledTimes(2);
  act(() => scope.abort());
  expect(release).toHaveBeenCalledTimes(2);
  expect(container.querySelector("video")).toBeNull();
  expect(screen.queryByText("ejemplo.mp4")).toBeNull();
});

it("el visor no publica una ruta si perdió permiso durante la espera", async () => {
  const { authorize, container } = viewer();
  authorize.mockRejectedValueOnce(ApiError.client(404, "Helpdesk.Request.NotFound"));
  await userEvent.click(await button("Reproducir video"));
  await waitFor(() => expect(screen.queryByText("ejemplo.mp4")).toBeNull());
  expect(container.querySelector("video")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("cambiar de organización mientras se reproduce retira el visor aunque vuelva a la misma", async () => {
  const { authorize, release } = viewer();
  await userEvent.click(await button("Reproducir video"));
  const player = await screen.findByLabelText("Reproducción de ejemplo.mp4");
  const profile = fixtureAuth("business-admin").user!.profile;
  act(() => {
    selectSession({ ...profile, tenant_id: "otra" });
    selectSession(profile);
  });
  expect(release).toHaveBeenCalledOnce();
  expect(player).not.toHaveAttribute("src");
  expect(authorize).toHaveBeenCalledOnce();
  expect(screen.queryByText("ejemplo.mp4")).toBeNull();
});

it("volver a la organización de origen no recupera el video anterior", async () => {
  const flow = draft();
  await flow.metadata();
  const profile = fixtureAuth("business-admin").user!.profile;
  act(() => {
    selectSession({ ...profile, tenant_id: "otra" });
    selectSession(profile);
  });
  expect(flow.discarded).toHaveBeenCalledOnce();
  expect(flow.container.querySelector("video")).toBeNull();
  expect(flow.reserve).not.toHaveBeenCalled();
});

it("no abre la ruta tras una autorización que llega tarde", async () => {
  const { authorize, scope, container } = viewer();
  let done!: () => void;
  authorize.mockImplementationOnce(() => new Promise(resolve => { done = resolve; }));
  await userEvent.click(await button("Reproducir video"));
  await act(async () => { scope.abort(); done(); });
  expect(authorize.mock.calls[0][0].aborted).toBe(true);
  expect(container.querySelector("video")).toBeNull();
  expect(screen.queryByText("ejemplo.mp4")).toBeNull();
});
