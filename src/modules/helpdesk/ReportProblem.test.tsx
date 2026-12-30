import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { serverErrorAction } from "@/shared/api/serverErrorAction";
import { ModuleErrorHost } from "@/layouts/components/ModuleErrorHost";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { emulatedScreen } from "@/test/utils/printMedia";
import { renderRouteWithProviders, renderWithProviders } from "@/test/utils/renderWithProviders";
import { useHelpdesk } from "@/shared/hooks/useHelpdesk";
import { dismissToast } from "@/shared/ui/sonner";

const me = { ...businessUser, features: ["helpdesk"], effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const traceId = "00-aabbccddeeff00112233445566778899-0011223344556677-01";
const report = "Reportar el problema";
const limits = { requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1, captureTypes: ["image/jpeg"], storageAvailable: true };

const newRequest = "Nuevo";
function OpenRequest() {
  const { openRequest } = useHelpdesk();
  return <button onClick={openRequest}>{newRequest}</button>;
}

function setup(allowed = true, dialog = false, phone = false) {
  const router = createMemoryRouter([{ path: "*", element: <>
    <input aria-label="Trabajo en curso" />
    {dialog && <div role="dialog" aria-label="Otra tarea" />}
    <OpenRequest />
    <AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>
      <ModuleErrorHost />
    </AppChromeProvider>
  </> }], { initialEntries: ["/org/usuarios?buscar=dato-privado"] });
  const { queryClient } = renderWithProviders(<RouterProvider router={router} />, { as: "business-admin", me: allowed ? me : businessUser });
  const fail = async (status = 500) => {
    await waitFor(() => expect(queryClient.getQueryData(currentUserQueryKey)).toBeDefined());
    await act(async () => {
      await queryClient.fetchQuery({ queryKey: ["example", status], queryFn: async () => {
        throw new ApiError(status, { code: "General.Unexpected", traceId });
      } }).catch(() => undefined);
    });
  };
  return { queryClient, fail, router, user: userEvent.setup() };
}

beforeEach(() => server.use(
  http.get("/api/organization/helpdesk/limits", () => HttpResponse.json(limits)),
  http.post("/api/organization/helpdesk/requests/similar/search", () => HttpResponse.json({ items: [] })),
));
afterEach(() => dismissToast());

const profiles = [
  { session: "otra organización", next: { ...me, activeTenantId: "empresa-b" } },
  { session: "otra cuenta", next: { ...me, id: "otra-persona" } },
  { session: "otro acceso", next: { ...me, access: "consumer" as const, activeTenantId: "1d03ba58-6b9c-45be-bf4f-93564da6ca72" } },
  { session: "una sesión nueva de la misma persona", next: { ...me } },
  { session: "la misma sesión", next: me },
];
const reports = profiles.flatMap(profile => ["lectura", "escritura"].map(operation => ({ ...profile, operation })));

it.each(reports)("Reportar una $operation tardía en $session", async ({ operation, next }) => {
  const { queryClient, rerender } = renderWithProviders(<ModuleErrorHost />, { as: "business-admin", me });
  await waitFor(() => expect(serverErrorAction(queryClient, undefined)?.label).toBe(report));
  const error = new ApiError(500, { code: "General.Unexpected", traceId });
  let release!: (reason: ApiError) => void;
  const hold = vi.fn(() => new Promise<never>((_, reject) => { release = reject; }));
  let pending: Promise<unknown>;
  if (operation === "lectura") {
    // clear() cancela las lecturas en caché. «Reintentar» también funciona después del
    // vencimiento individual: ese pedido ya no está en la caché cuando cambia el perfil.
    const queryKey = ["ejemplo"];
    const offline = ApiError.network();
    const read = vi.fn(() => hold()).mockRejectedValueOnce(offline);
    const first = queryClient.fetchQuery({ queryKey, queryFn: read, gcTime: 0, retry: false });
    const query = queryClient.getQueryCache().find({ queryKey });
    if (!query) throw new Error("Falta la consulta inicial.");
    await act(async () => { await expect(first).rejects.toBe(offline); });
    await waitFor(() => expect(queryClient.getQueryState(queryKey)).toBeUndefined());
    const retry = vi.spyOn(query, "fetch");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Reintentar" }));
    const attempt = retry.mock.results[0];
    if (attempt?.type !== "return") throw new Error("No empezó la segunda lectura.");
    pending = attempt.value.catch((failure: unknown) => failure);
  } else {
    const mutation = queryClient.getMutationCache().build(queryClient, { mutationFn: hold });
    pending = mutation.execute(undefined).catch((failure: unknown) => failure);
  }
  await waitFor(() => expect(hold).toHaveBeenCalledOnce());
  const show = vi.spyOn(toast, "error");
  onTestFinished(() => { show.mockRestore(); });
  if (next !== me) {
    queryClient.clear();
    queryClient.setQueryData(currentUserQueryKey, next);
    rerender(<ModuleErrorHost key="destino" />);
    expect(serverErrorAction(queryClient, undefined)?.label).toBe(next.access === "business" ? report : undefined);
  }
  await act(async () => {
    release(error);
    expect(await pending).toBe(error);
  });
  if (next !== me) expect(show).not.toHaveBeenCalled();
  else {
    expect(await screen.findByRole("button", { name: "Copiar código" })).toBeVisible();
    expect(await screen.findByRole("button", { name: report })).toBeVisible();
  }
});

it.each(reports)("un clic en Reportar una $operation con aviso visible en $session", async ({ operation, next }) => {
  const { queryClient, user } = setup();
  await waitFor(() => expect(serverErrorAction(queryClient, undefined)?.label).toBe(report));
  const error = new ApiError(500, { code: "General.Unexpected", traceId });
  const fail = () => Promise.reject(error);
  const queryKey = ["ejemplo"];
  await act(async () => {
    const request = operation === "lectura"
      ? queryClient.fetchQuery({ queryKey, queryFn: fail, gcTime: 0 })
      : queryClient.getMutationCache().build(queryClient, { mutationFn: fail, gcTime: 0 }).execute(undefined);
    await expect(request).rejects.toBe(error);
  });
  const button = await screen.findByRole("button", { name: report });
  await waitFor(() => {
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(queryClient.getQueryState(queryKey)).toBeUndefined();
  });
  if (next !== me) {
    queryClient.clear();
    queryClient.setQueryData(currentUserQueryKey, next);
  }
  await user.click(button);
  if (next !== me) {
    expect(screen.queryByRole("dialog", { name: report })).toBeNull();
    // Comprobar el descarte también si la misma cuenta y organización volvieron antes del clic.
    if (next.id === me.id && next.activeTenantId === me.activeTenantId) {
      expect(serverErrorAction(queryClient, undefined)?.label).toBe(report);
    }
  } else {
    expect(await screen.findByRole("dialog", { name: report })).toBeVisible();
  }
});

it.each([false, true])("abre sobre el trabajo y vuelve sin perder valores ni foco, teléfono %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const { fail, user, router } = setup(true, false, phone);
  const work = screen.getByLabelText("Trabajo en curso");
  await user.type(work, "Pendiente");
  await fail();
  expect(await screen.findByRole("button", { name: "Copiar código" })).toBeVisible();
  await user.click(await screen.findByRole("button", { name: report }));
  const panel = await screen.findByRole("dialog", { name: report });
  expect(await within(panel).findByRole("textbox", { name: "Título" })).toHaveValue("");
  expect(panel).not.toHaveTextContent("dato-privado");
  expect(panel).not.toHaveTextContent(traceId);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog", { name: report })).toBeNull());
  expect(work).toHaveValue("Pendiente");
  expect(work).toHaveFocus();
  expect(router.state.location.pathname).toBe("/org/usuarios");
});

it.each([[false, false], [true, true]])("sin acceso o con otro diálogo conserva solo la copia (%s, %s)", async (allowed, dialog) => {
  const { fail } = setup(allowed, dialog);
  await fail();
  expect(await screen.findByRole("button", { name: "Copiar código" })).toBeVisible();
  expect(screen.queryByRole("button", { name: report })).toBeNull();
});

it("un error de validación no ofrece crear otro pedido", async () => {
  const { fail } = setup();
  await fail(400);
  expect(screen.queryByRole("button", { name: report })).toBeNull();
});

it("al revocar el acceso se descarta el informe pendiente", async () => {
  const { fail, user, queryClient } = setup();
  await fail();
  await user.click(await screen.findByRole("button", { name: report }));
  const panel = await screen.findByRole("dialog", { name: report });
  await user.type(await within(panel).findByRole("textbox", { name: "Título" }), "Privado");
  act(() => { queryClient.setQueryData(currentUserQueryKey, businessUser); });
  await waitFor(() => expect(screen.queryByDisplayValue("Privado")).toBeNull());
});

async function reportDraft(width: number) {
  const viewport = emulatedScreen(width);
  onTestFinished(() => { vi.unstubAllGlobals(); });
  const user = userEvent.setup();
  const send = vi.fn(() => HttpResponse.json({}, { status: 500 }));
  server.use(
    http.get("/api/organization/helpdesk/own-requests", () => HttpResponse.json({
      items: [], nextCursor: null, hasMore: false, totalCount: 0, totalCapped: false,
    })),
    http.post("/api/organization/helpdesk/requests", send),
  );
  const { queryClient } = renderRouteWithProviders("/org/soporte", {
    as: "business-admin", me: { ...me, permissions: ["helpdesk.request"] },
  });
  const open = async () => {
    const action = await waitFor(() => {
      const offer = serverErrorAction(queryClient, traceId);
      if (!offer) throw new Error("Falta la acción de reportar.");
      return offer;
    });
    act(() => action.onClick());
    const dialog = await screen.findByRole("dialog", { name: report });
    await within(dialog).findByRole("textbox", { name: "Título" });
    return dialog;
  };
  const dialog = await open();
  const panel = within(dialog);
  await user.type(panel.getByRole("textbox", { name: "Título" }), "Mi borrador");
  await user.type(panel.getByRole("textbox", { name: "¿Qué pasó?" }), "Falla de prueba");
  await user.click(panel.getByRole("checkbox", { name: "Privado" }));
  await user.upload(dialog.querySelector<HTMLInputElement>("input[type=file]")!,
    new File(["imagen"], "privado.jpg", { type: "image/jpeg" }));
  expect(panel.getByText("privado.jpg")).toBeVisible();
  return { viewport, queryClient, open, send };
}

it.each([
  { width: 1440, paper: 718 },
  { width: 390, paper: 1000 },
])("conserva el borrador y la captura al imprimir y volver desde $width px", async ({ width, paper }) => {
  const { viewport, send } = await reportDraft(width);
  const original = screen.getByRole("dialog", { name: report });
  viewport.print(paper);
  expect(screen.getByRole("dialog", { name: report })).toBe(original);
  expect(within(original).getByRole("button", { name: width === 390 ? "Revisar envío" : "Enviar a soporte" })).toBeVisible();
  viewport.endPrint();
  expect(screen.getByRole("dialog", { name: report })).toBe(original);
  expect(within(original).getByRole("textbox", { name: "Título" })).toHaveValue("Mi borrador");
  expect(within(original).getByText("privado.jpg")).toBeVisible();
  expect(send).not.toHaveBeenCalled();
});

it.each([1440, 390])("conserva el borrador y la captura al cambiar el ancho desde %i px y volver", async width => {
  const { viewport, send } = await reportDraft(width);
  for (const next of [width === 390 ? 1440 : 390, width]) {
    viewport.resize(next);
    const panel = within(await screen.findByRole("dialog", { name: report }));
    expect(await panel.findByRole("textbox", { name: "Título" })).toHaveValue("Mi borrador");
    expect(panel.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("Falla de prueba");
    expect(panel.getByRole("checkbox", { name: "Privado" })).toBeChecked();
    expect(panel.getByText("privado.jpg")).toBeVisible();
    expect(panel.getByRole("button", { name: next === 390 ? "Revisar envío" : "Enviar a soporte" })).toBeVisible();
  }
  expect(send).not.toHaveBeenCalled();
});

it.each([{ id: "otra-persona" }, { activeTenantId: "empresa-b" }])(
  "descarta el borrador y la captura al cambiar de identidad (%j)", async change => {
    const { queryClient, open, send } = await reportDraft(1440);
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, { ...me, ...change }); });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: report })).toBeNull());
    const panel = within(await open());
    expect(panel.getByRole("textbox", { name: "Título" })).toHaveValue("");
    expect(panel.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("");
    expect(panel.getByRole("checkbox", { name: "Privado" })).not.toBeChecked();
    expect(panel.queryByText("privado.jpg")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  },
);

it("sin módulo el acceso desde otra pantalla no abre ningún pedido", async () => {
  const { user, queryClient } = setup(false);
  await waitFor(() => expect(queryClient.getQueryData(currentUserQueryKey)).toBeDefined());
  await user.click(screen.getByRole("button", { name: newRequest }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("abre sin falla por pedido explícito, sin adjuntar código ni enviar", async () => {
  const { user, queryClient } = setup();
  await waitFor(() => expect(queryClient.getQueryData(currentUserQueryKey)).toBeDefined());
  await user.click(await screen.findByRole("button", { name: newRequest }));
  const dialog = await screen.findByRole("dialog", { name: "Nuevo pedido" });
  expect(await within(dialog).findByText("Tipo")).toBeVisible();
  expect(within(dialog).queryByText(/código/i)).toBeNull();
});

it.each([false, true])("SP-12 enviar conserva el trabajo y solo adjunta los datos públicos de la pantalla, teléfono %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const payloads: FormData[] = [];
  server.use(http.post("/api/organization/helpdesk/requests", async ({ request }) => {
    payloads.push(await request.formData());
    return HttpResponse.json({ id: "11000000-0000-4000-8000-000000000001", title: "Ayuda", status: "Received" }, { status: 202 });
  }));
  const { user, fail } = setup(true, false, phone);
  const work = screen.getByLabelText("Trabajo en curso");
  await user.type(work, "Pendiente");
  await fail();
  await user.click(await screen.findByRole("button", { name: report }));
  const panel = await screen.findByRole("dialog", { name: report });
  await user.type(await within(panel).findByRole("textbox", { name: "Título" }), "Ayuda");
  await user.type(within(panel).getByRole("textbox", { name: "¿Qué pasó?" }), "No se pudo guardar");
  if (phone) await user.click(within(panel).getByRole("button", { name: "Revisar envío" }));
  expect(payloads).toHaveLength(0);
  await user.click(within(panel).getByRole("button", { name: "Enviar a soporte" }));
  await waitFor(() => expect(panel).not.toBeInTheDocument());
  expect(payloads).toHaveLength(1);
  const [sent] = payloads;
  const body = Object.fromEntries(sent.entries());
  expect(body).toMatchObject({ lastTraceId: traceId, screenPath: "/org/usuarios" });
  expect(JSON.stringify(body)).not.toMatch(/dato-privado|Pendiente|General.Unexpected/);
  expect(work).toHaveValue("Pendiente");
  expect(work).toHaveFocus();
});
