import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { AssistantProposalResponse } from "@/shared/api/types";
import { useAssistantActionAdapter, useAssistantProposalQuery } from "@/shared/assistant-actions";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { NewRequestPage } from "./pages/NewRequestPage";
import { newRequestPath } from "./paths";

const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const id = "11000000-0000-4000-8000-000000000001";
const proposalPath = "/api/organization/assistant/proposals/" + id;
const api = "/api/organization/helpdesk";
const fields = { type: "Problem", title: "Planilla", description: "No abre la tabla", visibility: "Shared", attachments: false };
const submit = "Enviar a soporte";

// Consume el mismo puerto que la tarjeta de Asistente sin importar el otro módulo.
function Review({ phone }: { phone: boolean }) {
  const { data } = useAssistantProposalQuery(id);
  const Component = useAssistantActionAdapter("helpdesk.create", 2)?.Review;
  if (!Component) return <div role="alert">{"Sin adaptador"}</div>;
  if (!data || data.state !== "new") return <p>{data?.state}</p>;
  return <Suspense><Component phone={phone} proposal={data} render={(body, footer) => <>{body}{footer}</>} /></Suspense>;
}

function open(values: Record<string, unknown> = {}, extra: Partial<AssistantProposalResponse> = {}, phone = false, lost = false) {
  if (phone) onTestFinished(asPhone());
  const proposal: AssistantProposalResponse = {
    id, conversationId: "c1", action: "helpdesk.create", version: 2, kind: "action", state: "new", confirmIn: "chat",
    values: Object.entries({ ...fields, ...values }).map(([field, value]) => ({ field, value })), ...extra,
  };
  const posts: { key: string | null; body: FormData }[] = [];
  const attempt = vi.fn(() => HttpResponse.json({ idempotencyKey: "same" }));
  const applied = vi.fn(() => HttpResponse.json({}));
  server.use(
    http.get(proposalPath, () => HttpResponse.json(proposal)),
    http.post(proposalPath + "/attempts", attempt),
    http.post(proposalPath + "/applied", applied),
    http.get(api + "/limits", () => HttpResponse.json({ requestsPerHour: 5, maxCaptures: 2, maxCaptureMegabytes: 1,
      captureTypes: ["image/jpeg"], storageAvailable: true })),
    http.post(api + "/requests/similar/search", () => HttpResponse.json({ items: [] })),
    http.post(api + "/requests", async ({ request }) => {
      posts.push({ key: request.headers.get("Idempotency-Key"), body: await request.formData() });
      proposal.state = "applied";
      return lost ? HttpResponse.error() : HttpResponse.json({ id: "new", title: fields.title, status: "Received" }, { status: 202 });
    }),
  );
  const router = createMemoryRouter([
    { path: "/", element: <Review phone={phone} /> },
    { path: newRequestPath, element: <NewRequestPage /> },
    { path: "/org/soporte/:id", element: <span>{"Ficha"}</span> },
  ]);
  const rendered = renderWithProviders(
    <AppChromeProvider value={{ phone, parent: null, subtitle: null, hideBottomNav: () => {} }}>
      <RouterProvider router={router} />
    </AppChromeProvider>, { as: "business-admin", me });
  return { ...rendered, router, proposal, attempt, applied, posts };
}

it.each([false, true])("SP-14 · solo el botón guarda una vez con recibo aunque se pierda la respuesta %s", async lost => {
  const { attempt, applied, posts } = open({}, {}, lost, lost);
  const button = await screen.findByRole("button", { name: submit });
  expect(screen.getByText("Compartido")).toBeVisible();
  expect(screen.getByText(fields.description)).toBeVisible();
  expect(attempt).not.toHaveBeenCalled();
  fireEvent.click(button);
  fireEvent.click(button);
  expect(await screen.findByText("applied")).toBeVisible();
  expect(attempt).toHaveBeenCalledTimes(1);
  expect(posts).toHaveLength(1);
  expect(posts[0].key).toBe("same");
  expect(Object.fromEntries(posts[0].body.entries())).toEqual({
    type: fields.type, title: fields.title, description: fields.description, visibility: fields.visibility,
  });
  expect(applied).not.toHaveBeenCalled();
});

it.each([
  { visibility: "Private" }, { attachments: true }, { description: "x".repeat(201) }, {},
])("SP-14 · abre la página sin enviar y mantiene la privacidad %j", async values => {
  const effect = "Ya hay un pedido abierto.";
  const { attempt, posts, router } = open(values, Object.keys(values).length ? {} : { confirmIn: "screen", effect });
  const link = await screen.findByRole("link", { name: "Abrir en la pantalla" });
  if (!Object.keys(values).length) expect(screen.getByText(effect)).toBeVisible();
  expect(screen.queryByRole("button", { name: submit })).toBeNull();
  fireEvent.click(link);
  expect(await screen.findByRole("textbox", { name: "Título" })).toHaveValue(fields.title);
  expect(router.state.location.search).toBe("?proposal=" + id);
  expect(screen.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue(values.description ?? fields.description);
  expect(screen.getByRole("checkbox", { name: "Privado" }).getAttribute("aria-checked")).toBe(String(values.visibility === "Private"));
  expect(attempt).not.toHaveBeenCalled();
  expect(posts).toHaveLength(0);
});

it("SP-14 · el permiso general no alcanza y descarta el texto al perder el permiso de alta", async () => {
  const { attempt, queryClient } = open();
  expect(await screen.findByRole("button", { name: submit })).toBeVisible();
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, effectivePermissions: { ...me.effectivePermissions, organization: ["helpdesk.readall"] } }); });
  await waitFor(() => expect(screen.queryByText(fields.description)).toBeNull());
  expect(screen.queryByRole("button", { name: submit })).toBeNull();
  expect(attempt).not.toHaveBeenCalled();
});

it("SP-14 recuperación · la respuesta incierta ofrece revisar y nunca un segundo envío", async () => {
  const { attempt } = open();
  const interrupted = vi.fn(() => HttpResponse.error());
  server.use(http.post(api + "/requests", interrupted));
  fireEvent.click(await screen.findByRole("button", { name: submit }));
  expect(await screen.findByRole("link", { name: /Envío sin confirmar/ })).toHaveAttribute("href", "/org/soporte");
  expect(screen.queryByRole("button", { name: submit })).toBeNull();
  expect(interrupted).toHaveBeenCalledTimes(1);
  expect(attempt).toHaveBeenCalledTimes(1);
});

it("SP-14 recuperación · un cambio de organización durante el intento impide el envío", async () => {
  const { queryClient, posts } = open();
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const started = vi.fn(async () => {
    await waiting;
    return HttpResponse.json({ idempotencyKey: "anterior" });
  });
  server.use(http.post(proposalPath + "/attempts", started));
  fireEvent.click(await screen.findByRole("button", { name: submit }));
  await waitFor(() => expect(started).toHaveBeenCalledOnce());
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...me, activeTenantId: "otra" }); });
  release();
  await waitFor(() => expect(screen.queryByText(fields.description)).toBeNull());
  expect(posts).toHaveLength(0);
});

it("SP-14 · al corregir desde la página usa la misma propuesta y la privacidad elegida", async () => {
  const { attempt, applied, posts } = open();
  fireEvent.click(await screen.findByRole("link", { name: "Cambiar algo" }));
  const title = await screen.findByRole("textbox", { name: "Título" });
  fireEvent.change(title, { target: { value: "Versión corregida" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Privado" }));
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0].key).toBe("same");
  expect(posts[0].body.get("title")).toBe("Versión corregida");
  expect(posts[0].body.get("visibility")).toBe("Private");
  expect(attempt).toHaveBeenCalledOnce();
  expect(applied).not.toHaveBeenCalled();
});

it("SP-14 · una propuesta reemplazada entre la lectura y el clic no guarda", async () => {
  const { attempt, posts, proposal } = open();
  const button = await screen.findByRole("button", { name: submit });
  proposal.state = "replaced";
  fireEvent.click(button);
  expect(await screen.findByText("replaced")).toBeVisible();
  expect(attempt).not.toHaveBeenCalled();
  expect(posts).toHaveLength(0);
});
