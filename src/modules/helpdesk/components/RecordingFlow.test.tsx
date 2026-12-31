// Marco local de F14 con rutas desmontables y medios ficticios. No usa permisos del equipo.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Link, MemoryRouter, useLocation, useNavigate } from "react-router";
import { expect, it, vi } from "vitest";
import { selectSession } from "@/auth/sessionScope";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { businessUser } from "@/test/mocks/currentUsers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { newRequestPath } from "../paths";
import { RecordingFlow } from "./RecordingFlow";

const me = { ...businessUser, features: ["helpdesk"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const other = "/org/formularios";
const button = (name: string) => screen.findByRole("button", { name });

function setup(maxBytes = 30) {
  const track = Object.assign(new EventTarget(), { kind: "video", readyState: "live", stop: vi.fn() });
  const request = vi.fn(async () => ({ getTracks: () => [track] }) as unknown as MediaStream);
  const recorder = Object.assign(new EventTarget(), { state: "inactive", mimeType: "video/webm",
    start: vi.fn(() => { recorder.state = "recording"; }),
    stop: vi.fn(() => { recorder.state = "inactive"; }) });
  const browser = { mediaDevices: { getDisplayMedia: request },
    MediaRecorder: class { constructor() { return recorder; } } as unknown as typeof MediaRecorder };
  const returned = vi.fn(), discarded = vi.fn();
  function Layout() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [draft, setDraft] = useState("");
    const [switching, setSwitching] = useState(false);
    return <RecordingFlow browser={browser} limits={{ durationMs: 120000, maxBytes }}
      onDiscard={() => { discarded(); setDraft(""); }}
      onReturn={() => { returned(); if (pathname !== newRequestPath) void navigate(newRequestPath); }}
      onSwitchOrganization={() => setSwitching(true)}>
      {({ actions, state, removeVideo }) => <>
        {pathname === newRequestPath ? <>
          <input aria-label="Descripción" value={draft} onChange={e => setDraft(e.target.value)} />
          {actions}
          {state.phase === "ready" && <button onClick={removeVideo}>{`Quitar ${state.video.size} bytes`}</button>}
          <Link to={other}>{"Formularios"}</Link>
        </> : <Link to={newRequestPath}>{"Pedido"}</Link>}
        {switching && <>
          <button onClick={() => setSwitching(false)}>{"Quedarme"}</button>
          <button onClick={() => selectSession(undefined)}>{"Salir del acceso"}</button>
        </>}
      </>}
    </RecordingFlow>;
  }
  const result = renderWithProviders(<MemoryRouter initialEntries={[newRequestPath]}>
    <AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: vi.fn() }}>
      <Layout />
    </AppChromeProvider>
  </MemoryRouter>, { as: "business-admin", me });
  const user = userEvent.setup();
  async function record() {
    await user.click(await button("Grabar pantalla"));
    expect(request).not.toHaveBeenCalled();
    await user.click(await button("Grabar"));
    await button("Detener");
    expect(request).toHaveBeenCalledWith({ video: true, audio: false });
    await user.click(screen.getByRole("link", { name: "Formularios" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("timer")).toBeVisible();
  }
  function data(value: string) {
    recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob([value]) }));
  }
  function finish() { act(() => { data("fin"); recorder.dispatchEvent(new Event("stop")); }); }
  return { ...result, track, request, recorder, returned, discarded, user, record, data, finish };
}

it.each(["barra", "navegador", "límite"])("vuelve al mismo borrador tras el último bloque, fin por %s", async end => {
  const flow = setup(end === "límite" ? 3 : 30);
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Borrador privado" } });
  await flow.record();
  await flow.user.click(await button("Cambiar organización"));
  await flow.user.click(await button("Quedarme"));
  expect(flow.track.stop).not.toHaveBeenCalled();
  if (end === "barra") await flow.user.click(await button("Detener"));
  if (end === "navegador") act(() => { flow.track.dispatchEvent(new Event("ended")); });
  if (end === "límite") act(() => { flow.data("abc"); });
  expect(flow.track.stop).toHaveBeenCalledOnce();
  expect(flow.recorder.stop).toHaveBeenCalledOnce();
  expect(flow.returned).not.toHaveBeenCalled();
  expect(screen.getByText("Finalizando la grabación…")).toBeVisible();
  if (end === "límite") act(() => { flow.recorder.dispatchEvent(new Event("stop")); });
  else flow.finish();
  await flow.user.click(await button("Quitar 3 bytes"));
  expect(flow.returned).toHaveBeenCalledOnce();
  expect(screen.getByRole("textbox")).toHaveValue("Borrador privado");
  expect(await button("Grabar pantalla")).toBeVisible();
  expect(flow.request).toHaveBeenCalledOnce();
});

it.each(["salida", "permiso", "desmontaje"])("descarta el último bloque sin volver ante %s", async cause => {
  const flow = setup();
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Reservado" } });
  await flow.record();
  if (cause === "salida") {
    await flow.user.click(await button("Cambiar organización"));
    await flow.user.click(await button("Salir del acceso"));
  } else if (cause === "permiso") {
    await flow.user.click(await button("Detener"));
    act(() => { flow.queryClient.setQueryData(currentUserQueryKey, { ...me, features: [] }); });
  } else flow.unmount();
  flow.finish();
  expect(flow.returned).not.toHaveBeenCalled();
  expect(flow.track.stop).toHaveBeenCalledOnce();
  expect(flow.recorder.stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole("timer")).toBeNull();
  if (cause !== "desmontaje") {
    await waitFor(() => expect(flow.discarded).toHaveBeenCalledOnce());
    await flow.user.click(screen.getByRole("link", { name: "Pedido" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.queryByRole("button", { name: /Quitar|Grabar pantalla/ })).toBeNull();
  }
});

it("si el bloque final supera el máximo, vuelve al texto sin adjuntar un video parcial", async () => {
  const flow = setup(2);
  fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Conservar" } });
  await flow.record();
  await flow.user.click(await button("Detener"));
  flow.finish();
  expect(await screen.findByText(/La grabación superó el tamaño permitido/)).toBeVisible();
  expect(flow.returned).toHaveBeenCalledOnce();
  expect(flow.recorder.stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: /Quitar/ })).toBeNull();
  expect(screen.getByRole("textbox")).toHaveValue("Conservar");
});
