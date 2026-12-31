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
import { ReportProblem } from "./ReportProblem";

const me = { ...businessUser, features: ["helpdesk"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const root = "/api/organization/helpdesk";
const button = (name: string) => screen.findByRole("button", { name });
const title = () => screen.findByRole("textbox", { name: "Título" });

function setup(panel = false, storageAvailable = true) {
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
  const browser = { mediaDevices: { getDisplayMedia: pick },
    MediaRecorder: class { constructor() { return recorder; } } as unknown as typeof MediaRecorder };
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
    return <>
      {!closed && (panel
        ? <ReportProblem recording={recording} traceId="prueba" returnFocus={null} onClose={() => close(true)} />
        : <NewRequestPage recording={recording} />)}
      <output>{pathname}</output>
    </>;
  }
  const router = createMemoryRouter([{ path: "*", element: <Layout /> }], { initialEntries: [origin] });
  const view = renderWithProviders(<AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: vi.fn() }}>
    <RouterProvider router={router} />
  </AppChromeProvider>, { as: "business-admin", me });
  function finish() {
    act(() => {
      recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob(["fin"]) }));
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
  return { ...view, pick, posted, track, recorder, returned, discarded, router, record, finish, user, origin };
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
