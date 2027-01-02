// V3F-Video. No hay grabación ni red. La página da acceso al video solo al autorizar la reproducción.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { selectSession } from "@/auth/sessionScope";
import { fixtureAuth } from "@/test/mocks/authContext";
import { ApiError } from "@/shared/api/ApiError";
import { utcAfterDays } from "@/shared/time/serverClock";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { VideoTransfer } from "../lib/requestVideoUpload";
import { RequestVideo, RequestVideoViewer } from "./RequestVideo";

const button = (name: string) => screen.findByRole("button", { name });
const limits = { maxBytes: 25, blockBytes: 8, maxDurationSeconds: 38, mediaTypes: ["video/mp4"] };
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

it.each([["video/webm", 20], ["video/quicktime", 20], ["video/mp4", 26], ["video/mp4", 0]] as const)(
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
  expect(screen.getByRole("alert")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Subir video" })).toBeNull();
  expect(flow.reserve).not.toHaveBeenCalled();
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

it("informa la incompatibilidad sin pedir permiso ni publicar la ruta", async () => {
  const { authorize, container } = viewer(false);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(authorize).not.toHaveBeenCalled();
  expect(container.querySelector("video, button")).toBeNull();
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
