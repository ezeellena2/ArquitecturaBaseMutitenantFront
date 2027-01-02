/** El borrador del alta vive con el acceso que lo abrió. Recorre las rutas reales de la app, sin proveedor. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { serverErrorAction } from "@/shared/api/serverErrorAction";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { helpdeskPath, newRequestPath } from "./paths";

const api = "/api/organization/helpdesk";
const proposalId = "11000000-0000-4000-8000-000000000001";
const person = "22000000-0000-4000-8000-000000000002";
const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  organizations: [...businessUser.organizations, { ...businessUser.organizations[0], id: "empresa-b", name: "Empresa B" }],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const title = () => screen.findByRole("textbox", { name: "Título" });
const button = (name: string) => screen.findByRole("button", { name });
const switchAccess = vi.fn();
vi.mock("@/tenancy/useSwitchAccess", () => ({
  useSwitchAccess: () => ({ switchAccess, isSwitching: false, hasError: false }),
}));

beforeAll(async () => {
  await Promise.all([import("./pages/NewRequestPage"), import("./pages/HelpdeskPage"), import("./components/ReportProblem")]);
});

function open(start = newRequestPath) {
  const posts: { key: string | null; body: FormData }[] = [];
  let answer: () => Promise<Response> | Response = () => HttpResponse.json({ id: "nuevo", title: "x", status: "Received" }, { status: 202 });
  server.use(
    http.get(api + "/limits", () => HttpResponse.json({ requestsPerHour: 10, maxCaptures: 2, maxCaptureMegabytes: 1,
      captureTypes: ["image/png"], storageAvailable: true })),
    http.get(api + "/own-requests", () => HttpResponse.json({ items: [], nextCursor: null, hasMore: false, totalCount: 0, totalCapped: false, unseen: 0 })),
    http.post(api + "/requests/similar/search", () => HttpResponse.json({ items: [] })),
    http.post(api + "/requests", async ({ request }) => {
      posts.push({ key: request.headers.get("Idempotency-Key"), body: await request.formData() });
      return answer();
    }),
  );
  const view = renderRouteWithProviders(start, { as: "business-admin", me });
  const go = (to: string | number) => act(async () => { await view.router.navigate(to as string); });
  return { ...view, posts, go, user: userEvent.setup(), respond: (next: typeof answer) => { answer = next; } };
}

async function write(text = "Texto reservado") {
  fireEvent.change(await title(), { target: { value: text } });
  fireEvent.change(screen.getByRole("textbox", { name: "¿Qué pasó?" }), { target: { value: "Detalle reservado" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Privado" }));
}

it("conserva texto, privacidad y captura al visitar otra pantalla, sin preguntar", async () => {
  const flow = open();
  await write();
  await flow.user.upload(document.querySelector<HTMLInputElement>("main input[type=file]")!, new File(["a"], "pantalla.png", { type: "image/png" }));
  await flow.go(helpdeskPath);
  expect(flow.router.state.location.pathname).toBe(helpdeskPath);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByDisplayValue("Texto reservado")).toBeNull();
  const leave = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(leave);
  expect(leave.defaultPrevented).toBe(true);
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("Texto reservado");
  expect(screen.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("Detalle reservado");
  expect(screen.getByRole("checkbox", { name: "Privado" })).toBeChecked();
  expect(screen.getByText("pantalla.png")).toBeVisible();
  expect(flow.posts).toHaveLength(0);
});

it.each([
  ["cuenta", { ...me, id: "otra-persona" }], ["organización", { ...me, activeTenantId: "empresa-b" }], ["módulo", { ...me, features: [] }],
] as const)("no hereda el borrador después de cambiar de %s, tampoco con Atrás", async (_, next) => {
  const flow = open(helpdeskPath);
  await flow.go(newRequestPath);
  await write();
  await flow.go(helpdeskPath);
  for (const account of [next, me]) await act(async () => {
    flow.queryClient.setQueryData(currentUserQueryKey, account);
    // El cliente avisa a la pantalla en el turno siguiente.
    await new Promise(resolve => { setTimeout(resolve); });
  });
  await flow.go(-1);
  expect(flow.router.state.location.pathname).toBe(newRequestPath);
  expect(await title()).toHaveValue("");
  expect(screen.getByRole("checkbox", { name: "Privado" })).not.toBeChecked();
});

it("cancelar pregunta y descarta. Seguir editando no pierde nada", async () => {
  const flow = open();
  await write();
  await flow.user.click(await button("Cancelar"));
  await flow.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Seguir editando" }));
  expect(await title()).toHaveValue("Texto reservado");
  await flow.user.click(await button("Cancelar"));
  await flow.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Salir sin guardar" }));
  await waitFor(() => expect(flow.router.state.location.pathname).toBe(helpdeskPath));
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("");
});

it("salir mientras se envía pregunta, conserva el borrador y repite con la misma clave", async () => {
  const flow = open();
  let lose!: () => void;
  const lost = new Promise<void>(resolve => { lose = resolve; });
  flow.respond(async () => { await lost; return HttpResponse.error(); });
  await write();
  await flow.user.click(await button("Enviar"));
  await waitFor(() => expect(flow.posts).toHaveLength(1));
  await flow.go(helpdeskPath);
  const dialog = await screen.findByRole("dialog", { name: "¿Salir antes de confirmar el envío?" });
  await flow.user.click(within(dialog).getByRole("button", { name: "Salir" }));
  await waitFor(() => expect(flow.router.state.location.pathname).toBe(helpdeskPath));
  lose();
  await waitFor(() => expect(flow.queryClient.isMutating()).toBe(0));
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("Texto reservado");
  flow.respond(() => HttpResponse.json({ id: "nuevo", title: "x", status: "Received" }, { status: 202 }));
  await flow.user.click(await button("Enviar"));
  await waitFor(() => expect(flow.router.state.location.pathname).toBe(helpdeskPath + "/nuevo"));
  await waitFor(() => expect(flow.posts).toHaveLength(2));
  expect(flow.posts[1].key).toBe(flow.posts[0].key);
  await flow.go(helpdeskPath);
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("");
});

it.each([false, true])("muestra y envía la pantalla de origen sin identificadores ni consulta, en celular %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const flow = open("/org/usuarios/" + person + "?buscar=dato-privado");
  await waitFor(() => expect(serverErrorAction(flow.queryClient, "listo")).toBeDefined());
  if (phone) await flow.go("/mas");
  await flow.go(helpdeskPath);
  await flow.go(newRequestPath);
  await write();
  if (phone) await flow.user.click(await button("Revisar envío"));
  const path = await screen.findByText("/org/usuarios/{id}");
  expect(path).toBeVisible();
  expect(screen.getByText("Pantalla")).toBeVisible();
  expect(document.body).not.toHaveTextContent(person);
  expect(document.body).not.toHaveTextContent("dato-privado");
  await flow.user.click(await button("Enviar"));
  await waitFor(() => expect(flow.posts).toHaveLength(1));
  const sent = Object.fromEntries(flow.posts[0].body);
  expect(sent.screenPath).toBe("/org/usuarios/{id}");
  expect(sent.screen).toBeTruthy();
  expect(JSON.stringify(sent)).not.toMatch(new RegExp(person + "|dato-privado"));
});

it("la pantalla de origen no pasa a otra cuenta y el borrador conserva la suya", async () => {
  const flow = open("/org/usuarios");
  await waitFor(() => expect(serverErrorAction(flow.queryClient, "listo")).toBeDefined());
  await flow.go(newRequestPath);
  await write();
  expect(screen.getByText("/org/usuarios")).toBeVisible();
  await flow.go("/cuenta");
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("Texto reservado");
  expect(screen.getByText("/org/usuarios")).toBeVisible();
  await act(async () => { flow.queryClient.setQueryData(currentUserQueryKey, { ...me, id: "otra-persona" }); });
  await waitFor(async () => expect(await title()).toHaveValue(""));
  expect(screen.queryByText("/org/usuarios")).toBeNull();
});

it("un reporte desde otra pantalla abre su propio pedido y no toca el borrador", async () => {
  const flow = open();
  await write();
  await flow.go(helpdeskPath);
  await waitFor(() => expect(serverErrorAction(flow.queryClient, "falla")).toBeDefined());
  act(() => serverErrorAction(flow.queryClient, "falla")!.onClick());
  const panel = await screen.findByRole("dialog", { name: "Reportar el problema" });
  expect(await within(panel).findByRole("textbox", { name: "Título" })).toHaveValue("");
  await flow.user.click(within(panel).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("textbox", { name: "Título" })).toBeNull());
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("Texto reservado");
});

it("una propuesta del Asistente se edita aparte y al cerrarla vuelve el borrador", async () => {
  server.use(http.get("/api/organization/assistant/proposals/" + proposalId, () => HttpResponse.json({
    id: proposalId, conversationId: "c1", action: "helpdesk.create", version: 2, kind: "action", state: "new", confirmIn: "screen",
    values: Object.entries({ type: "Problem", title: "Propuesto", description: "Del Asistente", visibility: "Shared", attachments: false })
      .map(([field, value]) => ({ field, value })),
  })));
  const flow = open();
  await write();
  await flow.go(newRequestPath + "?proposal=" + proposalId);
  await waitFor(async () => expect(await title()).toHaveValue("Propuesto"));
  expect(screen.queryByDisplayValue("Texto reservado")).toBeNull();
  await flow.go(newRequestPath);
  await waitFor(async () => expect(await title()).toHaveValue("Texto reservado"));
  expect(screen.queryByDisplayValue("Propuesto")).toBeNull();
});

it("si el pedido se crea mientras una propuesta tapa el borrador, no vuelve listo para enviarse otra vez", async () => {
  server.use(http.get("/api/organization/assistant/proposals/" + proposalId, () => HttpResponse.json({
    id: proposalId, conversationId: "c1", action: "helpdesk.create", version: 2, kind: "action", state: "new", confirmIn: "screen",
    values: Object.entries({ type: "Problem", title: "Propuesto", description: "Del Asistente", visibility: "Shared", attachments: false })
      .map(([field, value]) => ({ field, value })),
  })));
  const flow = open();
  await write();
  let finish!: (response: Response) => void;
  flow.respond(() => new Promise<Response>(resolve => { finish = resolve; }));
  await flow.user.click(await button("Enviar"));
  await waitFor(() => expect(flow.posts).toHaveLength(1));
  await flow.go(newRequestPath + "?proposal=" + proposalId);
  await waitFor(async () => expect(await title()).toHaveValue("Propuesto"));
  await act(async () => { finish(HttpResponse.json({ id: "nuevo", title: "x", status: "Received" }, { status: 202 })); });
  await flow.go(newRequestPath);
  await waitFor(async () => expect(await title()).toHaveValue(""));
  expect(flow.posts).toHaveLength(1);
});

it("cambiar de organización desde otra pantalla avisa que se descarta", async () => {
  switchAccess.mockClear();
  const flow = open();
  await write();
  await flow.go("/cuenta");
  (await button("Ana, Empresa A")).focus();
  await flow.user.keyboard("{Enter}");
  const pick = async () => flow.user.click(within(await screen.findByRole("menu")).getByRole("menuitemradio", { name: "Empresa B" }));
  await pick();
  const dialog = await screen.findByRole("dialog", { name: "¿Cambiar a Empresa B?" });
  expect(dialog).toHaveTextContent("Se descartará el borrador del pedido de Empresa A.");
  expect(switchAccess).not.toHaveBeenCalled();
  await flow.user.click(within(dialog).getByRole("button", { name: "Cambiar y descartar" }));
  expect(switchAccess).toHaveBeenCalledExactlyOnceWith({ access: "business", tenantId: "empresa-b" });
  await flow.go(newRequestPath);
  expect(await title()).toHaveValue("");
});
