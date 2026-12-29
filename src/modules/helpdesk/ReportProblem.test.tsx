import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, onTestFinished } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { ModuleErrorHost } from "@/layouts/components/ModuleErrorHost";
import { businessUser } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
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

function setup(allowed = true, dialog = false) {
  const router = createMemoryRouter([{ path: "*", element: <>
    <input aria-label="Trabajo en curso" />
    {dialog && <div role="dialog" aria-label="Otra tarea" />}
    <OpenRequest />
    <ModuleErrorHost />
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

beforeEach(() => server.use(http.get("/api/organization/helpdesk/limits", () => HttpResponse.json(limits))));
afterEach(() => dismissToast());

it.each([false, true])("abre sobre el trabajo y vuelve sin perder valores ni foco, teléfono %s", async phone => {
  if (phone) onTestFinished(asPhone());
  const { fail, user, router } = setup();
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
  const { user, fail } = setup();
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
