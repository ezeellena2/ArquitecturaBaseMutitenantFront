// F14. El formulario real vive en el marco de dos rutas. El selector y los bloques son ficticios.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { createMemoryRouter, RouterProvider, useLocation, useNavigate } from "react-router";
import { expect, it, vi } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { helpdeskLimitsQueryKey } from "../api/helpdesk";
import { NewRequestPage } from "../pages/NewRequestPage";
import { newRequestPath } from "../paths";
import { utcAfterDays } from "@/shared/time/serverClock";
import { requestVideoRecording } from "./RequestVideoRecording";
import { ReportProblem } from "./ReportProblem";

const me = { ...businessUser, features: ["helpdesk"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const root = "/api/organization/helpdesk";
const button = (name: string) => screen.findByRole("button", { name });
const title = () => screen.findByRole("textbox", { name: "Título" });

const videoLimits = { maxDurationSeconds: 12, maxBytes: 20, blockBytes: 4194304, mediaTypes: ["video/mp4"] };
function setup(panel = false, storageAvailable = true, output?: string) {
  const posted = vi.fn(), returned = vi.fn(), discarded = vi.fn();
  server.use(
    http.get(root + "/limits", () => HttpResponse.json({ requestsPerHour: 10, maxCaptures: 2,
      maxCaptureMegabytes: 1, captureTypes: ["image/png"], storageAvailable })),
    http.post(root + "/requests/similar/search", () => HttpResponse.json({ items: [] })),
    http.post(root + "/requests", () => { posted(); return HttpResponse.json({}, { status: 500 }); }),
  );
  const track = Object.assign(new EventTarget(), { kind: "video", readyState: "live", stop: vi.fn() });
  const pick = vi.fn(async () => ({ getTracks: () => [track] }) as unknown as MediaStream);
  const recorder = Object.assign(new EventTarget(), { state: "inactive", mimeType: "video/webm",
    start: vi.fn(() => { recorder.state = "recording"; }),
    stop: vi.fn(() => { recorder.state = "inactive"; }) });
  const scope = new AbortController();
  const create = vi.fn(), grant = vi.fn();
  const reserve = vi.fn(async () => ({ grantId: "subida", expiresAtUtc: utcAfterDays(1), completed: true }));
  const browser = { mediaDevices: { getDisplayMedia: pick },
    MediaRecorder: class {
      static isTypeSupported = (type: string) => type === "video/mp4";
      constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
        create(options);
        if (output) recorder.mimeType = output;
        return recorder;
      }
    } as unknown as typeof MediaRecorder };
  const origin = panel ? "/org/usuarios" : newRequestPath;
  function Layout() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [closed, close] = useState(false);
    const recording = {
      browser, limits: { durationMs: 120000, maxBytes: 20 },
      onDiscard: () => { discarded(); close(true); },
      onReturn: () => { returned(); if (pathname !== origin) void navigate(origin); },
      renderVideo: (video: Blob, remove: () => void) => <button type="button" onClick={remove}>{`Quitar ${video.size} bytes`}</button>,
    };
    const mounted = output ? requestVideoRecording({
      ...recording, video: videoLimits, access: scope.signal, name: "ensayo.mp4", canPlay: () => true,
      transfer: { reserve, put: vi.fn(), complete: vi.fn() }, onGrantChange: grant,
    }) : recording;
    return <>
      {!closed && (panel
        ? <ReportProblem recording={mounted} traceId="prueba" returnFocus={null} onClose={() => close(true)} />
        : <NewRequestPage recording={mounted} />)}
      <output>{pathname}</output>
    </>;
  }
  const router = createMemoryRouter([{ path: "*", element: <Layout /> }], { initialEntries: [origin] });
  const view = renderWithProviders(<AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: vi.fn() }}>
    <RouterProvider router={router} />
  </AppChromeProvider>, { as: "business-admin", me });
  function finish(type = "") {
    act(() => {
      recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob(["fin"], { type }) }));
      recorder.dispatchEvent(new Event("stop"));
    });
  }
  const user = userEvent.setup();
  async function record() {
    expect(await button("Grabar pantalla")).toBeEnabled();
    await user.click(await button("Grabar pantalla"));
    expect(pick).not.toHaveBeenCalled();
    await user.click(await button("Grabar"));
    await button("Detener");
    expect(pick).toHaveBeenCalledWith({ video: true, audio: false });
    await act(async () => { await router.navigate("/org/formularios"); });
    expect(router.state.location.pathname).toBe("/org/formularios");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("timer")).toBeVisible();
  }
  return { ...view, create, scope, reserve, grant, pick, posted, track, recorder, returned, discarded, router, record, finish, user, origin };
}

async function fill() {
  await title();
  fireEvent.click(screen.getByRole("checkbox", { name: "Privado" }));
  fireEvent.change(await title(), { target: { value: "Texto reservado" } });
  fireEvent.change(screen.getByRole("textbox", { name: "¿Qué pasó?" }), { target: { value: "Detalle privado" } });
  const file = new File(["img"], "privada.png", { type: "image/png" });
  fireEvent.change(document.querySelector("input[type=file]")!, { target: { files: [file] } });
}

it.each([false, true])("conserva el pedido privado y su captura al volver, panel %s", async panel => {
  const flow = setup(panel);
  await fill();
  await flow.record();
  await flow.user.click(await button("Detener"));
  expect(flow.returned).not.toHaveBeenCalled();
  flow.finish();
  const remove = await button("Quitar 3 bytes");
  expect(flow.router.state.location.pathname).toBe(flow.origin);
  expect(flow.returned).toHaveBeenCalledOnce();
  expect(await title()).toHaveValue("Texto reservado");
  expect(screen.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("Detalle privado");
  expect(screen.getByRole("checkbox", { name: "Privado" })).toBeChecked();
  expect(screen.getByText("privada.png")).toBeVisible();
  const send = await button(panel ? "Enviar a soporte" : "Enviar");
  expect(send).toBeEnabled();
  await flow.user.click(send);
  expect(await screen.findByText(/Quitá el video para enviar/)).toBeVisible();
  expect(flow.posted).not.toHaveBeenCalled();
  await flow.user.click(remove);
  expect(screen.queryByText(/Quitá el video para enviar/)).toBeNull();
  expect(await title()).toHaveValue("Texto reservado");
  expect(await button(panel ? "Enviar a soporte" : "Enviar")).toBeEnabled();
  expect(flow.posted).not.toHaveBeenCalled();
  if (!panel) {
    await act(async () => { await flow.router.navigate("/org/usuarios"); });
    expect(flow.router.state.location.pathname).toBe(flow.origin);
    expect(await screen.findByRole("dialog", { name: /Salir sin guardar/ })).toBeVisible();
  }
});

it.each(["otro acceso", "permiso"])("un bloque tardío no restaura el formulario tras perder el acceso por %s", async cause => {
  const flow = setup();
  await fill();
  await flow.record();
  if (cause === "otro acceso") {
    const profile = fixtureAuth("business-admin").user!.profile;
    act(() => { selectSession({ ...profile, tenant_id: "otra" }); selectSession(profile); });
  } else act(() => { flow.queryClient.setQueryData(currentUserQueryKey, { ...me, features: [] }); });
  flow.finish();
  await waitFor(() => expect(flow.track.stop).toHaveBeenCalledOnce());
  expect(flow.returned).not.toHaveBeenCalled();
  expect(flow.discarded).toHaveBeenCalledOnce();
  expect(screen.queryByDisplayValue("Texto reservado")).toBeNull();
  expect(screen.queryByRole("timer")).toBeNull();
  expect(flow.posted).not.toHaveBeenCalled();
});

it("sin almacenamiento no ofrece el selector, incluso con el marco de prueba", async () => {
  const flow = setup(false, false);
  await title();
  expect(screen.queryByRole("button", { name: "Grabar pantalla" })).toBeNull();
  expect(flow.pick).not.toHaveBeenCalled();
});

it("si deja de haber almacenamiento detiene la captura sin perder el pedido ni aceptar bloques tardíos", async () => {
  const flow = setup();
  await fill();
  await flow.record();
  act(() => {
    flow.queryClient.setQueryData([...helpdeskLimitsQueryKey, me.activeTenantId, me.id],
      { requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1, captureTypes: ["image/png"], storageAvailable: false });
  });
  flow.finish();
  expect(await title()).toHaveValue("Texto reservado");
  expect(flow.returned).toHaveBeenCalledOnce();
  expect(flow.track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: /Grabar pantalla|Quitar 3 bytes/ })).toBeNull();
  expect(flow.posted).not.toHaveBeenCalled();
});

it.each(["cancelar", "denegar"])("regresa al borrador al %s con el selector pendiente en otra ruta", async action => {
  const flow = setup();
  await fill();
  let accept!: (stream: MediaStream) => void;
  let decline!: (error: DOMException) => void;
  flow.pick.mockImplementationOnce(() => new Promise<MediaStream>((resolve, reject) => {
    accept = resolve;
    decline = reject;
  }));
  await flow.user.click(await button("Grabar pantalla"));
  await flow.user.click(await button("Grabar"));
  await act(async () => { await flow.router.navigate("/org/formularios"); });
  expect(flow.router.state.location.pathname).toBe("/org/formularios");
  if (action === "cancelar") {
    await flow.user.click(await button("Cancelar"));
    await act(async () => { accept({ getTracks: () => [flow.track] } as unknown as MediaStream); });
    expect(flow.track.stop).toHaveBeenCalledOnce();
  } else {
    await act(async () => { decline(new DOMException("", "NotAllowedError")); });
  }
  expect(flow.router.state.location.pathname).toBe(flow.origin);
  expect(flow.returned).toHaveBeenCalledOnce();
  expect(await title()).toHaveValue("Texto reservado");
  expect(flow.recorder.start).not.toHaveBeenCalled();
  expect(flow.posted).not.toHaveBeenCalled();
});

it("K3 devuelve el MP4 al pedido, conserva la captura y desvincula al quitar", async () => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:local");
  const flow = setup(false, true, 'video/mp4;codecs="avc1.42E01E"');
  await fill();
  await flow.record();
  expect(flow.create).toHaveBeenCalledExactlyOnceWith({ mimeType: "video/mp4" });
  expect(screen.getByRole("timer")).toHaveTextContent("00:12");
  await flow.user.click(await button("Detener"));
  flow.finish("video/mp4");
  const preview = await screen.findByLabelText("Vista previa del video");
  Object.defineProperty(preview, "duration", { value: 12 });
  fireEvent.loadedMetadata(preview);
  expect(flow.reserve).not.toHaveBeenCalled();
  await flow.user.click(await button("Subir video"));
  await waitFor(() => expect(flow.grant).toHaveBeenCalledWith("subida"));
  expect(flow.reserve).toHaveBeenCalledWith(expect.objectContaining({ byteLength: 3, mediaType: "video/mp4" }),
    expect.any(String), expect.any(AbortSignal));
  await flow.user.click(await button("Quitar video"));
  expect(flow.grant).toHaveBeenLastCalledWith(undefined);
  expect(await title()).toHaveValue("Texto reservado");
  expect(screen.getByText("privada.png")).toBeVisible();
  expect(flow.posted).not.toHaveBeenCalled();
});

it.each([["video/webm", "video/mp4"], ["video/mp4", "video/webm"]])(
  "K3 recupera el panel sin cambiar el formato ante grabador %s y bloque %s", async (output, chunk) => {
    const flow = setup(true, true, output);
    await fill();
    await flow.record();
    await flow.user.click(await button("Detener"));
    flow.finish(chunk);
    expect(await title()).toHaveValue("Texto reservado");
    expect(flow.router.state.location.pathname).toBe(flow.origin);
    expect(flow.track.stop).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText("Vista previa del video")).toBeNull();
    expect(screen.getByText(/No pudimos completar la grabación/)).toBeVisible();
    expect(flow.reserve).not.toHaveBeenCalled();
    expect(flow.posted).not.toHaveBeenCalled();
  });

it("K3 descarta el acceso retirado mientras se espera el último bloque", async () => {
  const flow = setup(false, true, "video/mp4");
  await fill();
  await flow.record();
  await flow.user.click(await button("Detener"));
  act(() => flow.scope.abort());
  flow.finish("video/mp4");
  expect(flow.discarded).toHaveBeenCalledOnce();
  expect(flow.returned).not.toHaveBeenCalled();
  expect(flow.reserve).not.toHaveBeenCalled();
  expect(screen.queryByDisplayValue("Texto reservado")).toBeNull();
});

it("K3 exige capacidad común y límites válidos antes de pedir permiso", () => {
  const pick = vi.fn();
  const browser = { mediaDevices: { getDisplayMedia: pick },
    MediaRecorder: class { static isTypeSupported = (type: string) => type === "video/mp4"; } as unknown as typeof MediaRecorder };
  const opts = { browser, video: videoLimits, access: new AbortController().signal,
    transfer: { reserve: vi.fn(), put: vi.fn(), complete: vi.fn() }, onGrantChange: vi.fn(),
    onDiscard: vi.fn(), onReturn: vi.fn(), name: "ensayo.mp4", canPlay: () => true };
  expect(requestVideoRecording(opts)?.limits).toMatchObject({ maxBytes: 20, durationMs: 12000 });
  expect(requestVideoRecording({ ...opts, video: undefined })).toBeUndefined();
  expect(requestVideoRecording({ ...opts, canPlay: () => false })).toBeUndefined();
  expect(requestVideoRecording({ ...opts, browser: { ...browser, MediaRecorder: undefined } })).toBeUndefined();
  expect(requestVideoRecording({ ...opts, video: { ...videoLimits, mediaTypes: ["video/webm"] } })).toBeUndefined();
  const both = { ...videoLimits, mediaTypes: ["video/mp4", "video/webm"] };
  expect(requestVideoRecording({ ...opts, video: both })?.limits).toMatchObject({ mimeType: "video/mp4" });
  browser.MediaRecorder.isTypeSupported = type => type === "video/webm";
  expect(requestVideoRecording({ ...opts, video: both })?.limits).toMatchObject({ mimeType: "video/webm" });
  expect(requestVideoRecording(opts)).toBeUndefined();
  browser.MediaRecorder.isTypeSupported = type => type === "video/mp4";
  for (const maxDurationSeconds of [0, 1.5, 2147484, Infinity]) {
    expect(requestVideoRecording({ ...opts, video: { ...videoLimits, maxDurationSeconds } })).toBeUndefined();
  }
  browser.MediaRecorder.isTypeSupported = () => false;
  expect(requestVideoRecording(opts)).toBeUndefined();
  expect(pick).not.toHaveBeenCalled();
});
