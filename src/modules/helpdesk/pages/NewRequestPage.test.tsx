import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { helpdeskLimitsQueryKey } from "../api/helpdesk";
import { RequestForm } from "../components/RequestForm";
import { NewRequestPage } from "./NewRequestPage";

const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const api = "/api/organization/helpdesk";
const limits = { requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1, captureTypes: ["image/jpeg", "image/png"], storageAvailable: true };
const received = { id: "11000000-0000-4000-8000-000000000001", title: "Mi pedido", status: "Received" };
const title = () => screen.findByRole("textbox", { name: "Título" });

beforeEach(() => {
  server.use(
    http.get(api + "/limits", () => HttpResponse.json(limits)),
    http.post(api + "/requests/similar/search", () => HttpResponse.json({ items: [] })),
  );
});

function open(panel = false, phone = false) {
  const onCreated = vi.fn();
  const router = createMemoryRouter([
    { path: "/", element: panel ? <RequestForm onCancel={vi.fn()} onCreated={onCreated} /> : <NewRequestPage /> },
    { path: "/org/soporte/:id", element: <div /> },
  ]);
  const rendered = renderWithProviders(
    <AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>
      <RouterProvider router={router} />
    </AppChromeProvider>, { as: "business-admin", me });
  return { ...rendered, router, onCreated, user: userEvent.setup() };
}

async function fill() {
  fireEvent.change(await title(), { target: { value: received.title } });
  fireEvent.change(screen.getByRole("textbox", { name: "¿Qué pasó?" }), { target: { value: "Se cortó la carga" } });
}

it.each([true, false])("F16 · solo informa quién ordena cuando está disponible, en celular %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const { user, queryClient } = open(false, phone);
  await fill();
  if (phone) await user.click(screen.getByRole("button", { name: "Revisar envío" }));
  await screen.findByText("Lo que recibe soporte");
  expect(screen.queryByText("Lo ordena")).toBeNull();
  expect(screen.queryByText("La IA de la app")).toBeNull();
  const refresh = async (classifies: boolean) => {
    server.use(http.get(api + "/limits", () => HttpResponse.json({ ...limits, classifies })));
    await act(() => queryClient.invalidateQueries({ queryKey: helpdeskLimitsQueryKey }));
  };
  await refresh(true);
  await screen.findByText("Lo ordena");
  expect(screen.getByText("La IA de la app")).toBeVisible();
  expect(screen.queryByText(/prioridad|componente|motivo interno/i)).toBeNull();
  await refresh(false);
  await waitFor(() => expect(screen.queryByText("Lo ordena")).toBeNull());
  expect(screen.queryByText("La IA de la app")).toBeNull();
  expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
});

it.each([true, false])("S3 · al enviar vincula solo el video finalizado, incluso después de revisar en celular %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const canPlay = vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("probably");
  const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:video");
  onTestFinished(() => { canPlay.mockRestore(); url.mockRestore(); });
  const grantId = "12000000-0000-4000-8000-000000000019";
  const upload = vi.fn(() => HttpResponse.json({ grantId, completed: true, expiresAtUtc: "2030-01-01T00:00:00Z" }));
  const posted: FormData[] = [];
  server.use(
    http.get(api + "/limits", () => HttpResponse.json({ ...limits,
      video: { maxDurationSeconds: 90, maxBytes: 1000, blockBytes: 50, mediaTypes: ["video/mp4"] } })),
    http.post(api + "/videos", upload),
    http.post(api + "/requests", async ({ request }) => {
      posted.push(await request.formData());
      return HttpResponse.json(received, { status: 202 });
    }),
  );
  const { router, user } = open(false, phone);
  await fill();
  await user.click(screen.getByRole("button", { name: "Adjuntar video" }));
  if (phone) await user.click(await screen.findByRole("button", { name: "Galería" }));
  const picker = screen.getByLabelText("Elegir video");
  expect(picker).not.toHaveAttribute("capture");
  await user.upload(picker, new File(["mp4"], "privado.mp4", { type: "video/mp4" }));
  const preview = await screen.findByLabelText("Vista previa del video");
  Object.defineProperty(preview, "duration", { configurable: true, value: 2 });
  fireEvent.loadedMetadata(preview);
  const submit = () => user.click(screen.getByRole("button", { name: phone ? "Revisar envío" : "Enviar" }));
  await submit();
  expect(posted).toHaveLength(0);
  expect(upload).not.toHaveBeenCalled();
  await user.click(await screen.findByRole("button", { name: "Subir video" }));
  await screen.findByText("Video listo para enviar");
  await submit();
  if (phone) {
    await screen.findByText("Revisá el envío");
    expect(posted).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
  }
  await waitFor(() => expect(router.state.location.pathname).toBe("/org/soporte/" + received.id));
  expect(upload).toHaveBeenCalledOnce();
  expect(posted).toHaveLength(1);
  expect(posted[0].getAll("videoGrantId")).toEqual([grantId]);
  expect(posted[0].getAll("files[]")).toEqual([]);
  expect(posted[0].get("title")).toBe(received.title);
});

it("el alta de soporte es accesible con privacidad y capturas", async () => {
  const { container } = open();
  await title();
  expect(await axe(container)).toHaveNoViolations();
});

it("SP-01 conserva el borrador y la clave si no se confirmó el envío, sin duplicar el alta", async () => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const attempts: Array<{ key: string | null; data: FormData }> = [];
  server.use(http.post(api + "/requests", async ({ request }) => {
    attempts.push({ key: request.headers.get("Idempotency-Key"), data: await request.formData() });
    await wait;
    return attempts.length === 1 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(received, { status: 202 });
  }));
  const { user, router } = open();
  await fill();
  await user.click(screen.getByRole("checkbox", { name: "Privado" }));
  expect(screen.getByText(/quienes pueden ver los pedidos de todos/)).toBeVisible();
  expect(screen.getByText(/Solo podés borrarlo cuando esté cerrado y tengas permiso/)).toBeVisible();
  await user.dblClick(screen.getByRole("button", { name: "Enviar" }));
  release();
  await screen.findByRole("alert");
  expect(attempts).toHaveLength(1);
  expect(await title()).toHaveValue(received.title);
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/org/soporte/" + received.id));
  expect(attempts[0].key).toBeTruthy();
  expect(attempts[1].key).toBe(attempts[0].key);
  expect(Object.fromEntries(attempts[1].data)).toMatchObject({
    title: received.title, description: "Se cortó la carga", type: "Problem", visibility: "Private",
  });
});

it("SP-09 sin almacenamiento permite texto, en teléfono muestra la revisión antes de enviar", async () => {
  onTestFinished(asPhone());
  const send = vi.fn(() => HttpResponse.json(received, { status: 202 }));
  server.use(http.get(api + "/limits", () => HttpResponse.json({ ...limits, storageAvailable: false })),
    http.post(api + "/requests", send));
  const { user, router } = open(false, true);
  await fill();
  expect(screen.getByText(/Podés enviar el texto/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Adjuntar" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Revisar envío" }));
  expect(await screen.findByText("Revisá el envío")).toBeVisible();
  expect(screen.getByText("Compartido")).toBeVisible();
  expect(send).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/org/soporte/" + received.id));
});

it("SP-09 si cambian los topes en la revisión vuelve al campo sin enviar ni perder el borrador", async () => {
  onTestFinished(asPhone());
  const send = vi.fn(() => HttpResponse.json(received, { status: 202 }));
  server.use(http.post(api + "/requests", send));
  const { user, container, queryClient } = open(false, true);
  await fill();
  const file = new File(["a"], "pantalla.png", { type: "image/png" });
  await user.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, file);
  await user.click(screen.getByRole("button", { name: "Revisar envío" }));
  await screen.findByText("Revisá el envío");
  server.use(http.get(api + "/limits", () => HttpResponse.json({ ...limits, storageAvailable: false })));
  await act(async () => { await queryClient.invalidateQueries({ queryKey: helpdeskLimitsQueryKey }); });
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Quitalas para enviar el texto/);
  expect(await title()).toHaveValue(received.title);
  expect(send).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: /Quitar captura pantalla.png/ }));
  await user.click(screen.getByRole("button", { name: "Revisar envío" }));
  await user.click(await screen.findByRole("button", { name: "Enviar" }));
  await waitFor(() => expect(send).toHaveBeenCalledOnce());
});

it("SP-09 rechaza formato, tamaño, cantidad y repetida en el campo sin perder texto ni capturas válidas", async () => {
  const { user, container } = open();
  await fill();
  const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
  const png = (name: string) => new File([name], name, { type: "image/png" });
  const file = png("pantalla.png");
  await userEvent.setup({ applyAccept: false }).upload(input, new File(["a"], "a.webp", { type: "image/webp" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/PNG/);
  await user.upload(input, new File([new Uint8Array(1024 ** 2 + 1)], "a.png", { type: "image/png" }));
  expect(screen.getByRole("alert")).toHaveTextContent(/1 MB/);
  await user.upload(input, [file, png("dos.png"), png("tres.png")]);
  expect(screen.getByRole("alert")).toHaveTextContent(/2 capturas/);
  await user.upload(input, file);
  await user.upload(input, file);
  expect(screen.getByRole("alert")).toHaveTextContent(/Ya agregaste esta captura/);
  expect(screen.getByText(file.name)).toBeVisible();
  expect(await title()).toHaveValue(received.title);
  await user.click(screen.getByRole("button", { name: /Quitar.*pantalla.png/ }));
  expect(screen.queryByText(file.name)).not.toBeInTheDocument();
});

it.each([["cuenta", { ...me, id: "otro" }], ["organización", { ...me, activeTenantId: "otra" }]] as const)(
  "T23 descarta texto, adjunto y privacidad al cambiar de %s y no los recupera al volver", async (_, next) => {
    const { queryClient, user, container } = open();
    await fill();
    await user.click(screen.getByRole("checkbox", { name: "Privado" }));
    await user.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, new File(["a"], "privado.png", { type: "image/png" }));
    expect(screen.getByText("privado.png")).toBeVisible();
    for (const account of [next, me]) {
      await act(async () => { queryClient.setQueryData(currentUserQueryKey, account); });
      await waitFor(async () => expect(await title()).toHaveValue(""));
      expect(screen.getByRole("checkbox", { name: "Privado" })).not.toBeChecked();
      expect(screen.queryByText("privado.png")).not.toBeInTheDocument();
    }
  },
);

it.each([["permiso", { ...businessUser, features: me.features }], ["módulo", { ...me, features: [] }]] as const)(
  "retira el alta al perder el %s y no restaura el borrador al volver", async (_, denied) => {
    const { queryClient } = open(true);
    await fill();
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, denied); });
    await waitFor(() => expect(screen.queryByRole("textbox")).not.toBeInTheDocument());
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, me); });
    expect(await title()).toHaveValue("");
  },
);

it("SP-10 avisa la espera sin borrar el detalle ni reintentar automáticamente", async () => {
  const send = vi.fn(() => HttpResponse.json({
    code: "Helpdesk.Request.HourlyLimitReached", detail: "Alcanzaste el tope.", retryAfter: 60,
  }, { status: 429 }));
  server.use(http.post(api + "/requests", send));
  const { user } = open();
  await fill();
  const button = screen.getByRole("button", { name: "Enviar" });
  await user.click(button);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/Alcanzaste el tope.*\d:\d\d/));
  expect(button).toBeDisabled();
  expect(await title()).toHaveValue(received.title);
  expect(send).toHaveBeenCalledOnce();
});

it("T23 una respuesta que llega tras cambiar de organización no confirma el alta en la otra", async () => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const started = vi.fn();
  server.use(http.post(api + "/requests", async () => {
    started();
    await wait;
    return HttpResponse.json(received, { status: 202 });
  }));
  const { queryClient, user, onCreated } = open(true);
  await fill();
  await user.click(screen.getByRole("button", { name: "Enviar a soporte" }));
  await waitFor(() => expect(started).toHaveBeenCalledOnce());
  await act(async () => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
  await waitFor(async () => expect(await title()).toHaveValue(""));
  release();
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(onCreated).not.toHaveBeenCalled();
});

it("SP-09 en el panel revisa la captura sin abrir otro diálogo y libera la vista al quitarla", async () => {
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:captura-local");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  onTestFinished(() => { create.mockRestore(); revoke.mockRestore(); });
  const { container, user } = open(true);
  await title();
  const file = new File(["foto"], "pantalla.png", { type: "image/png" });
  await user.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, file);
  await user.click(screen.getByRole("button", { name: /pantalla.png/, expanded: false }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: file.name })).toHaveAttribute("src", "blob:captura-local");
  await user.click(screen.getByRole("button", { name: /Quitar.*pantalla.png/ }));
  expect(screen.queryByRole("img", { name: file.name })).not.toBeInTheDocument();
  expect(revoke).toHaveBeenCalledWith("blob:captura-local");
});

it("un rechazo del servidor se corrige en su campo y conserva los demás datos", async () => {
  const keys: (string | null)[] = [];
  server.use(http.post(api + "/requests", ({ request }) => {
    keys.push(request.headers.get("Idempotency-Key"));
    return keys.length === 1 ? HttpResponse.json({
      code: "Validation.Failed", errors: { title: ["Revisá el título."] },
    }, { status: 400 }) : HttpResponse.json(received, { status: 202 });
  }));
  const { user, onCreated } = open(true);
  await fill();
  const send = screen.getByRole("button", { name: "Enviar a soporte" });
  await user.click(send);
  expect(await screen.findByText("Revisá el título.")).toBeVisible();
  expect(await title()).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("Se cortó la carga");
  fireEvent.change(await title(), { target: { value: "No carga la página" } });
  await user.click(send);
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(received.id));
  expect(keys[0]).not.toBe(keys[1]);
});
