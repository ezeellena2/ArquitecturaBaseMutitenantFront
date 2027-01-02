/** F14. Marco y rutas de la app, sin solicitar dispositivos ni guardar el pedido. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { serverErrorAction } from "@/shared/api/serverErrorAction";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { emulatedScreen } from "@/test/utils/printMedia";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { helpdeskPath, newRequestPath } from "./paths";

const api = "/api/organization/helpdesk";
const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  organizations: [...businessUser.organizations, { ...businessUser.organizations[0], id: "empresa-b", name: "Empresa B" }],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const button = (name: string) => screen.findByRole("button", { name });
const title = () => screen.findByRole("textbox", { name: "Título" });
const switchAccess = vi.fn();
vi.mock("@/tenancy/useSwitchAccess", () => ({
  useSwitchAccess: () => ({ switchAccess, isSwitching: false, hasError: false }),
}));

beforeAll(async () => {
  await Promise.all([import("./pages/NewRequestPage"), import("./pages/HelpdeskPage"), import("./components/ReportProblem")]);
});

async function openDraft(panel: boolean, pending = false) {
  const posted = vi.fn(() => HttpResponse.json({}, { status: 500 }));
  server.use(
    http.get(api + "/limits", () => HttpResponse.json({
      requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1, captureTypes: ["image/png"], storageAvailable: true,
      video: { maxDurationSeconds: 120, maxBytes: 8388608, blockBytes: 4194304, mediaTypes: ["video/mp4"] },
    })),
    http.get(api + "/own-requests", () => HttpResponse.json({
      items: [], nextCursor: null, hasMore: false, totalCount: 0, totalCapped: false, unseen: 0,
    })),
    http.post(api + "/requests/similar/search", () => HttpResponse.json({ items: [] })),
    http.post(api + "/requests", posted),
  );
  const track = Object.assign(new EventTarget(), { kind: "video", readyState: "live", stop: vi.fn() });
  const recorder = Object.assign(new EventTarget(), { state: "inactive", mimeType: "video/mp4",
    start: () => { recorder.state = "recording"; }, stop: () => { recorder.state = "inactive"; } });
  const stream = { getTracks: () => [track] };
  let allow!: (value: typeof stream) => void;
  const pick = vi.fn(() => pending ? new Promise<typeof stream>(resolve => { allow = resolve; }) : Promise.resolve(stream));
  const previous = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getDisplayMedia: pick } });
  vi.stubGlobal("MediaRecorder", class {
    static isTypeSupported = (type: string) => type === "video/mp4";
    constructor() { return recorder; }
  });
  const canPlay = vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("probably");
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:grabacion");
  onTestFinished(() => {
    if (previous) Object.defineProperty(navigator, "mediaDevices", previous);
    else Reflect.deleteProperty(navigator, "mediaDevices");
    vi.unstubAllGlobals();
    create.mockRestore();
    canPlay.mockRestore();
  });
  const origin = panel ? helpdeskPath : newRequestPath;
  const { queryClient, router } = renderRouteWithProviders(origin, { as: "business-admin", me });
  if (panel) {
    await waitFor(() => expect(serverErrorAction(queryClient, "prueba")).toBeDefined());
    act(() => serverErrorAction(queryClient, "prueba")!.onClick());
  }
  const user = userEvent.setup();
  fireEvent.change(await title(), { target: { value: "Texto reservado" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Privado" }));
  await user.click(await button("Grabar pantalla"));
  await user.click(await button("Grabar"));
  if (pending) await screen.findByText("Elegí qué compartir en el navegador.");
  else await screen.findByRole("timer");
  const destination = panel ? newRequestPath : helpdeskPath;
  await act(async () => { await router.navigate(destination); });
  expect(router.state.location.pathname).toBe(destination);
  expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Grabar pantalla" })).toBeNull();
  expect(serverErrorAction(queryClient, "otro")).toBeUndefined();
  expect(pick).toHaveBeenCalledOnce();
  return { posted, queryClient, router, user, origin, track, recorder, allow: () => allow(stream) };
}

it.each([false, true])("una sola grabación durante la navegación y regreso al borrador, panel %s", async panel => {
  const flow = await openDraft(panel);
  await flow.user.click(await button("Detener"));
  expect(flow.track.stop).toHaveBeenCalledOnce();
  act(() => {
    flow.recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob(["fin"], { type: "video/mp4" }) }));
    flow.recorder.dispatchEvent(new Event("stop"));
  });
  expect(await button("Quitar video")).toBeVisible();
  expect(await title()).toHaveValue("Texto reservado");
  expect(screen.getByRole("checkbox", { name: "Privado" })).toBeChecked();
  expect(flow.router.state.location.pathname).toBe(flow.origin);
  expect(screen.queryByRole("timer")).toBeNull();
  expect(flow.posted).not.toHaveBeenCalled();
  if (!panel) {
    await act(async () => { await flow.router.navigate(helpdeskPath); });
    // El video revisado queda con el borrador y no se ve desde la otra pantalla.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Quitar video" })).toBeNull();
    await act(async () => { await flow.router.navigate(newRequestPath); });
    expect(await button("Quitar video")).toBeVisible();
  }
});

it("cancelar el selector desde otra ruta recupera el alta y descarta el permiso tardío", async () => {
  const flow = await openDraft(false, true);
  await flow.user.click(await button("Cancelar"));
  expect(await title()).toHaveValue("Texto reservado");
  await act(async () => { flow.allow(); });
  expect(flow.track.stop).toHaveBeenCalledOnce();
  expect(flow.router.state.location.pathname).toBe(flow.origin);
  expect(screen.queryByRole("timer")).toBeNull();
  expect(flow.posted).not.toHaveBeenCalled();
});

it("al perder el permiso mientras se navega retira la barra y no vuelve al borrador", async () => {
  const flow = await openDraft(true);
  act(() => { flow.queryClient.setQueryData(currentUserQueryKey, { ...me, features: [] }); });
  await waitFor(() => expect(flow.track.stop).toHaveBeenCalledOnce());
  act(() => { flow.recorder.dispatchEvent(new Event("stop")); });
  expect(flow.router.state.location.pathname).toBe(newRequestPath);
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.queryByDisplayValue("Texto reservado")).toBeNull();
  expect(flow.posted).not.toHaveBeenCalled();
});

it("cancelar desde el menú mantiene la grabación y confirmar desde la barra retira el borrador antes del cambio", async () => {
  switchAccess.mockClear();
  const flow = await openDraft(false);
  (await button("Ana, Empresa A")).focus();
  await flow.user.keyboard("{Enter}");
  const menu = await screen.findByRole("menu");
  await flow.user.click(within(menu).getByRole("menuitemradio", { name: "Empresa B" }));
  expect(await screen.findByRole("dialog", { name: "¿Cambiar a Empresa B?" })).toHaveTextContent("Empresa A");
  await flow.user.click(await button("Cancelar"));
  expect(switchAccess).not.toHaveBeenCalled();
  expect(flow.track.stop).not.toHaveBeenCalled();
  await flow.user.click(await button("Cambiar organización"));
  await flow.user.click(await button("Cambiar y descartar"));
  expect(switchAccess).toHaveBeenCalledExactlyOnceWith({ access: "business", tenantId: "empresa-b" });
  expect(flow.track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole("timer")).toBeNull();
  await act(async () => { await flow.router.navigate(newRequestPath); });
  expect(await title()).toHaveValue("");
  expect(flow.posted).not.toHaveBeenCalled();
});

it("al entrar a Cuenta y Avisos conserva la grabación y vuelve al pedido", async () => {
  const viewport = emulatedScreen(1440);
  const flow = await openDraft(false);
  const leave = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(leave);
  expect(leave.defaultPrevented).toBe(true);
  for (const path of ["/cuenta", "/avisos", "/mas"]) {
    // Avisos y Más vuelven a Inicio en escritorio. La misma ventana se angosta durante la captura.
    if (path === "/avisos") viewport.resize(390);
    await act(async () => { await flow.router.navigate(path); });
    expect(flow.router.state.location.pathname).toBe(path);
    expect(flow.track.stop).not.toHaveBeenCalled();
    expect(screen.getByRole("timer")).toBeVisible();
  }
  await flow.user.click(await button("Detener"));
  act(() => {
    flow.recorder.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob(["fin"], { type: "video/mp4" }) }));
    flow.recorder.dispatchEvent(new Event("stop"));
  });
  expect(await title()).toHaveValue("Texto reservado");
  expect(flow.router.state.location.pathname).toBe(flow.origin);
  viewport.resize(1440);
  expect(flow.posted).not.toHaveBeenCalled();
});
