/** B14. La bandeja propone una intervención solo a gestores y nunca repite la escritura al releer. */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { recentAuthenticationPath } from "@/shared/api/httpClient";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { platformOperator } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { platformRequestPath } from "../paths";

const id = "00000000-0000-4000-8000-000000000279";
const inbox = "/api/platform/helpdesk/requests";
const detail = inbox + "/" + id;
const intervention = detail + "/intervention";
const createdAtUtc = "2026-12-28T12:42:00Z";
const candidates = ["SOP-279", "SOP-281"].map(key => ({ key, createdAtUtc }));
const reason = "Revisé la entrega.";
const auth = "123456";
const me = (manage: boolean) => ({
  ...platformOperator, moduleCapabilities: [{ key: "helpdesk", available: true, canConfigure: false, canReadUsage: false }],
  effectivePermissions: { ...platformOperator.effectivePermissions,
    platform: manage ? ["platform.helpdesk.read", "platform.helpdesk.manage"] : ["platform.helpdesk.read"] },
});

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

function open(action: "Link" | "Resume", state = "Stopped", manage = true, denied = 0) {
  const read = vi.fn(), verify = vi.fn(), write = vi.fn(), opened = vi.fn();
  let done = false;
  server.use(
    http.get(inbox, () => HttpResponse.json({
      requests: { items: [], hasMore: false, totalCount: 0, totalCapped: false },
      openCount: 0, openCapped: false, pendingDeliveryCount: 0, pendingDeliveryCapped: false,
    })),
    http.get(detail, () => {
      opened();
      return HttpResponse.json({
        request: { id, title: "Informe semanal", type: "Problem", status: "InProgress", isPrivate: true,
          number: done ? "SOP-281" : null, createdAtUtc, statusChangedAtUtc: createdAtUtc },
        origin: "Web", description: "Falta una hoja.", organizationName: "Bosque", captures: [], can: { viewCaptures: false },
        deliveryState: done ? "Delivered" : state, jiraLink: done ? "https://jira.example.test/browse/SOP-281" : null,
      });
    }),
    http.get(intervention, () => {
      read();
      return denied ? new HttpResponse(null, { status: denied }) : HttpResponse.json({
        version: 7, action, candidates: action === "Link" ? candidates : [],
      });
    }),
    http.post(recentAuthenticationPath, async ({ request }) => {
      verify(await request.json(), request.headers.get("Idempotency-Key"));
      return HttpResponse.json({ confirmedAtUtc: createdAtUtc });
    }),
    http.put(intervention, async ({ request }) => {
      write(await request.json());
      done = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { queryClient } = renderRouteWithProviders(platformRequestPath(id), { as: "platform-operator", me: me(manage) });
  return { read, verify, write, opened, queryClient };
}
const button = (name: string) => screen.getByRole("button", { name });
const enter = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it.each([1440, 390])("B14 · elige el vínculo de la oferta aun en Frenado y relee sin duplicar a %i", async width => {
  onTestFinished(atWidth(width));
  const { verify, write, opened } = open("Link");
  const radios = await screen.findAllByRole("radio");
  expect(radios).toHaveLength(2);
  for (const radio of radios) expect(radio).not.toBeChecked();
  enter(/Motivo/, reason);
  expect(button("Revisar vínculo")).toBeDisabled();
  fireEvent.click(screen.getByRole("radio", { name: /SOP-281/ }));
  fireEvent.click(button("Revisar vínculo"));
  expect(screen.getByText(/Bosque · Informe semanal/)).toBeVisible();
  expect(screen.getByText(reason)).toBeVisible();
  expect(screen.getByText(/SOP-281/)).toBeVisible();
  enter(/Código de verificación/, "123");
  expect(button("Confirmar y vincular")).toBeDisabled();
  enter(/Código de verificación/, auth);
  const confirm = button("Confirmar y vincular");
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(await screen.findByRole("link", { name: "Abrir SOP-281" })).toBeVisible();
  expect(screen.getByText("#cliente")).toBeVisible();
  expect(verify).toHaveBeenCalledExactlyOnceWith({ method: "authenticator", code: auth }, expect.any(String));
  expect(write).toHaveBeenCalledExactlyOnceWith({ version: 7, action: "Link", key: "SOP-281", reason });
  expect(opened).toHaveBeenCalledTimes(2);
});

it("B14 · no ofrece intervenir un incidente con el mismo identificador que un pedido", async () => {
  const incidents = "/api/platform/helpdesk/incidents";
  const incident = { id, reference: "S-279", organizationId: null, organizationName: null,
    occurredAtUtc: createdAtUtc, status: "Received", occurrences: 1 };
  const read = vi.fn(), write = vi.fn();
  server.use(
    http.get(incidents, () => HttpResponse.json({ items: [incident], hasMore: false, nextCursor: null })),
    http.get(incidents + "/" + id, () => HttpResponse.json({
      incident, diagnosis: { category: "Application", eventId: 279, exceptionType: "TimeoutException" },
    })),
    http.get(intervention, () => {
      read();
      return HttpResponse.json({ action: "Link", candidates, version: 7 });
    }),
    http.put(intervention, () => { write(); return new HttpResponse(null, { status: 204 }); }),
  );
  const { queryClient } = renderRouteWithProviders(platformRequestPath(id) + "?view=incidents", {
    as: "platform-operator", me: me(true),
  });
  expect(await screen.findByText("TimeoutException")).toBeVisible();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.queryByLabelText(/Motivo/)).toBeNull();
  expect(screen.queryByRole("radio")).toBeNull();
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
});

async function reviewResume() {
  const review = await screen.findByRole("button", { name: "Revisar envío" });
  expect(screen.queryByRole("radio")).toBeNull();
  enter(/Motivo/, "   ");
  expect(review).toBeDisabled();
  enter(/Motivo/, " " + reason + " ");
  fireEvent.click(review);
  enter(/Código de verificación/, auth);
  return button("Confirmar y reanudar");
}

it("B14 · reanuda únicamente tras verificar, con motivo y sin clave de Jira", async () => {
  const { verify, write } = open("Resume");
  fireEvent.click(await reviewResume());
  await waitFor(() => expect(write).toHaveBeenCalledExactlyOnceWith({ action: "Resume", version: 7, key: null, reason }));
  expect(verify.mock.invocationCallOrder[0]).toBeLessThan(write.mock.invocationCallOrder[0]);
});

it("B14 · cancelar la revisión descarta el código sin verificar ni intervenir", async () => {
  const { verify, write } = open("Resume");
  await reviewResume();
  fireEvent.click(button("Cancelar"));
  expect(screen.queryByLabelText(/Código de verificación/)).toBeNull();
  expect(verify).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
});

it.each([[false, 0], [true, 409], [true, 404], [true, 403]] as const)(
  "B14 · sin gestión o sin oferta vigente no da acceso a coincidencias (%s, %i)", async (manage, status) => {
    const { read, queryClient } = open("Link", "Uncertain", manage, status);
    await screen.findByText("Todavía no se confirmó si llegó a Jira.");
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(read).toHaveBeenCalledTimes(manage ? 1 : 0);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByLabelText(/Motivo/)).toBeNull();
  },
);

it("B14 · un segundo factor rechazado no llega al PUT ni conserva el código", async () => {
  const { write } = open("Resume");
  server.use(http.post(recentAuthenticationPath, () => HttpResponse.json({
    code: "Auth.TwoFactor.Invalid", detail: "Revisá el código.",
  }, { status: 400 })));
  fireEvent.click(await reviewResume());
  await waitFor(() => expect(screen.getByLabelText(/Código de verificación/)).toHaveValue(""));
  expect(screen.getByText(reason)).toBeVisible();
  expect(write).not.toHaveBeenCalled();
});

it("B14 · si se retira la gestión mientras se verifica no continúa el envío", async () => {
  const { queryClient, write } = open("Resume");
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const started = vi.fn();
  server.use(http.post(recentAuthenticationPath, async () => {
    started();
    await pending;
    return HttpResponse.json({ confirmedAtUtc: createdAtUtc });
  }));
  fireEvent.click(await reviewResume());
  await waitFor(() => expect(started).toHaveBeenCalledOnce());
  await act(async () => { queryClient.setQueryData(currentUserQueryKey, me(false)); });
  await act(async () => { release(); await pending; });
  await waitFor(() => expect(screen.queryByText(reason)).toBeNull());
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(write).not.toHaveBeenCalled();
});

it("B14 · si se pierde el resultado no reenvía ni confirma el cambio", async () => {
  open("Resume");
  const send = vi.fn(() => HttpResponse.error());
  server.use(http.put(intervention, send));
  fireEvent.click(await reviewResume());
  expect(await screen.findByText(/No pudimos confirmar el resultado/)).toBeVisible();
  expect(screen.queryByLabelText(/Código de verificación/)).toBeNull();
  expect(send).toHaveBeenCalledOnce();
});

it("B14 · al retirarse el acceso en el PUT ya no muestra el motivo ni permite insistir", async () => {
  open("Resume");
  server.use(http.put(intervention, () => new HttpResponse(null, { status: 403 })));
  fireEvent.click(await reviewResume());
  expect(await screen.findByText(/Ya no podés intervenir/)).toBeVisible();
  expect(screen.queryByText(reason)).toBeNull();
  expect(screen.queryByLabelText(/Código de verificación/)).toBeNull();
});

it.each([409, 503])("B14 · ante %i vuelve a leer y deja decidir sin repetir la intervención", async status => {
  const unchanged = status === 503;
  const { opened, read, verify } = open(unchanged ? "Link" : "Resume");
  const send = vi.fn(() => new HttpResponse(null, { status }));
  server.use(http.put(intervention, send));
  if (unchanged) {
    fireEvent.click(await screen.findByRole("radio", { name: /SOP-281/ }));
    enter(/Motivo/, reason);
    fireEvent.click(button("Revisar vínculo"));
    enter(/Código de verificación/, auth);
    fireEvent.click(button("Confirmar y vincular"));
  } else {
    fireEvent.click(await reviewResume());
  }
  expect(await screen.findByText(unchanged ? /No pudimos confirmar el resultado/ : /Cambió la entrega/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Confirmar y/ })).toBeNull();
  expect(screen.getByText(reason)).toBeVisible();
  if (!unchanged) server.use(http.get(intervention, () => HttpResponse.json({ version: 8, action: "Link", candidates })));
  fireEvent.click(button("Volver a leer"));
  await waitFor(() => expect(opened).toHaveBeenCalledTimes(2));
  if (unchanged) await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole("button", { name: "Revisar vínculo" })).toBeDisabled();
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: /SOP-279/ }));
  enter(/Motivo/, reason);
  fireEvent.click(button("Revisar vínculo"));
  expect(screen.getByLabelText(/Código de verificación/)).toHaveValue("");
  expect(button("Confirmar y vincular")).toBeDisabled();
  expect(verify).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledOnce();
});
