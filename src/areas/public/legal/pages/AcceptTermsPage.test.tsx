import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { RouterProvider, createMemoryRouter } from "react-router";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { routes } from "@/app/routes";
import { listenForLegalAccepted } from "@/auth/legalAcceptedChannel";
import { resumeLegalTab } from "@/auth/resumeLegalTab";
import { createQueryClient } from "@/shared/api/queryClient";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { fixtureAuth } from "@/test/mocks/authContext";
import { consumerWithoutOrganizations, currentUsers } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { deliverPendingMessages, FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

beforeAll(async () => { await import("./AcceptTermsPage"); });
beforeEach(async () => { await configureI18n(referenceDataFixture().cultures); await changeCulture("es-AR"); });

it("al entrar directo permite reintentar si falla la sesión y solo ofrece aceptar cuando hay documentos", async () => {
  const user = userEvent.setup();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  server.use(http.get("/api/me", async () => {
    await pending;
    return new HttpResponse(null, { status: 500 });
  }));
  const client = createQueryClient({ queries: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: ["/aceptar-terminos"] });
  render(<AppProviders client={client} authContext={fixtureAuth("consumer-new-terms")}><RouterProvider router={router} /></AppProviders>);

  expect(await screen.findByRole("status", { name: /Cargando/ })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Aceptar y seguir" })).not.toBeInTheDocument();
  release();
  const retry = await screen.findByRole("button", { name: "Reintentar" });
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Aceptar y seguir" })).not.toBeInTheDocument();
  server.use(http.get("/api/me", () => HttpResponse.json(currentUsers["consumer-new-terms"])));
  await user.click(retry);
  expect(await screen.findByText(/versión 2/)).toBeVisible();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Aceptar y seguir" })).toBeEnabled();
});

it("bloquea versión nueva, exige casilla y acepta el documento exacto antes de volver", async () => {
  const user = userEvent.setup();
  let accepted: unknown;
  server.use(http.post("/api/legal/accept", async ({ request }) => {
    accepted = await request.json();
    expect(request.headers.get("Idempotency-Key")).toBeTruthy();
    server.use(http.get("/api/me", () => HttpResponse.json(consumerWithoutOrganizations)));
    return new HttpResponse(null, { status: 204 });
  }));
  const { router, container } = renderRouteWithProviders("/cuenta", { as: "consumer-new-terms" });
  expect(await screen.findByRole("heading", { name: "Actualizamos los términos" })).toBeVisible();
  expect(await axe(container)).toHaveNoViolations();
  expect(router.state.location.pathname).toBe("/aceptar-terminos");
  expect(screen.getByText(/versión 2/)).toBeVisible();
  // Como el tablero Aceptar-Terminos: el botón no se apaga; sin la casilla pide la aceptación debajo de ella.
  expect(screen.getByRole("button", { name: "Aceptar y seguir" })).toBeEnabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Aceptá los Términos y la Política de privacidad.");
  expect(screen.getByRole("checkbox").closest("label")?.nextElementSibling).toBe(alert);
  expect(accepted).toBeUndefined();
  expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole("checkbox"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
  await waitFor(() => expect(accepted).toEqual({ documents: [{ id: "terms-v2", version: 2 }] }));
  expect(await screen.findByRole("heading", { name: "Mi cuenta" })).toBeVisible();
});

it("V7E vuelve a pedir aceptación si cambian las versiones durante la lectura", async () => {
  const user = userEvent.setup();
  const { queryClient } = renderRouteWithProviders("/cuenta", { as: "consumer-new-terms" });
  await user.click(await screen.findByRole("checkbox"));
  expect(screen.getByRole("checkbox")).toBeChecked();
  act(() => {
    queryClient.setQueryData(currentUserQueryKey, { ...consumerWithoutOrganizations, pendingLegalDocuments: [
      { id: "terms-v3", kind: "Terms", version: 3 }, { id: "privacy-v2", kind: "Privacy", version: 2 },
    ] });
  });
  await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());
  expect(screen.getByRole("link", { name: /Términos y condiciones.*versión 3/i })).toHaveAttribute("href", "/terminos");
  expect(screen.getByRole("link", { name: /Política de privacidad.*versión 2/i })).toHaveAttribute("href", "/privacidad");
  await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Aceptá los Términos");
});

it("V7E conserva el aviso de conflicto al recibir la nueva versión por 409", async () => {
  const user = userEvent.setup();
  let writes = 0;
  server.use(http.post("/api/legal/accept", () => {
    writes++;
    server.use(http.get("/api/me", () => HttpResponse.json({
      ...consumerWithoutOrganizations, pendingLegalDocuments: [{ id: "terms-v3", kind: "Terms", version: 3 }],
    })));
    return HttpResponse.json({ code: "Legal.Document.VersionChanged", detail: "Hay una nueva versión." }, { status: 409 });
  }));
  renderRouteWithProviders("/cuenta", { as: "consumer-new-terms" });
  await user.click(await screen.findByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
  expect(await screen.findByText(/versión 3/)).toBeVisible();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("alert")).toHaveTextContent("Hay una nueva versión.");
  await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
  expect(await screen.findByText("Aceptá los Términos y la Política de privacidad.")).toBeVisible();
  expect(writes).toBe(1);
});

it("abierta desde otra pestaña con cambios sin guardar, avisa y se cierra al aceptar", async () => {
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
  const close = vi.spyOn(globalThis, "close").mockImplementation(() => {});
  const opener = { location: { origin: globalThis.location.origin, pathname: "/org/formularios/1/cargar" } };
  Object.defineProperty(globalThis, "opener", { value: opener, configurable: true });
  const announced: string[] = [];
  const stop = listenForLegalAccepted("consumer", (id) => announced.push(id));
  try {
    const user = userEvent.setup();
    server.use(http.post("/api/legal/accept", () => {
      server.use(http.get("/api/me", () => HttpResponse.json(consumerWithoutOrganizations)));
      return new HttpResponse(null, { status: 204 });
    }));
    renderRouteWithProviders("/aceptar-terminos?resume=1", { as: "consumer-new-terms" });
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
    expect(await screen.findByRole("heading", { name: "Listo, ya aceptaste los términos" })).toBeVisible();
    await deliverPendingMessages();
    expect(announced).toEqual([consumerWithoutOrganizations.id]);
    expect(close).toHaveBeenCalledOnce();
    expect(resumeLegalTab.isSet()).toBe(false);
  } finally {
    stop();
    resumeLegalTab.forget();
    Object.defineProperty(globalThis, "opener", { value: null, configurable: true });
    FakeBroadcastChannel.reset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});

it("si la pestaña que abrió ya estaba en aceptar términos o era de otro sitio, sigue a destino sin cerrarse", async () => {
  const close = vi.spyOn(globalThis, "close").mockImplementation(() => {});
  Object.defineProperty(globalThis, "opener", { value: { location: { origin: "https://otro.test", pathname: "/" } }, configurable: true });
  try {
    const user = userEvent.setup();
    server.use(http.post("/api/legal/accept", () => {
      server.use(http.get("/api/me", () => HttpResponse.json(consumerWithoutOrganizations)));
      return new HttpResponse(null, { status: 204 });
    }));
    const { router } = renderRouteWithProviders("/aceptar-terminos?resume=1", { as: "consumer-new-terms" });
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Aceptar y seguir" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(close).not.toHaveBeenCalled();
  } finally {
    resumeLegalTab.forget();
    Object.defineProperty(globalThis, "opener", { value: null, configurable: true });
    vi.restoreAllMocks();
  }
});
