/** S4. Ningún resultado cruza el borrador, la sesión o el permiso que originó la consulta. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

const root = "/api/organization/helpdesk";
const search = root + "/requests/similar/search";
const match = { id: "00000000-0000-4000-8000-000000000084", number: "SOP-280",
  title: "No se guardan los cambios", status: "Received" };
const path = root + "/requests/" + match.id;
const me = { ...businessUser, features: ["helpdesk"], permissions: ["helpdesk.request"],
  effectivePermissions: { ...businessUser.effectivePermissions, organization: ["helpdesk.request"] } };
const detail = { request: { ...match, isPrivate: false }, description: "Falla al guardar",
  origin: "Web", version: 3, can: { join: true }, captures: [] };
const message = { id: match.id, fromSupport: true, text: "Lo estamos revisando", deliveryState: "Delivered",
  createdAtUtc: "2026-12-21T13:00:00Z" };
const change = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const button = (name: string) => screen.findByRole("button", { name });
const matches = () => HttpResponse.json({ items: [match] });
const requests = vi.fn();
const read = vi.fn();
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  requests.mockClear();
  read.mockClear();
  server.use(
    http.get(root + "/limits", () => HttpResponse.json({ requestsPerHour: 10, maxCaptures: 2,
      maxCaptureMegabytes: 1, captureTypes: ["image/png"], storageAvailable: true })),
    http.post(search, matches),
    http.get(path, () => { read(); return HttpResponse.json(detail); }),
    http.get(path + "/messages", () => HttpResponse.json({ items: [message], hasMore: false })),
    http.post(path + "/joins", async ({ request }) => {
      requests(await request.json(), request.headers.get("Idempotency-Key"));
      return HttpResponse.json(message, { status: 202 });
    }),
  );
});

async function start(width = 1440) {
  onTestFinished(atWidth(width));
  const result = renderRouteWithProviders("/org/soporte/nuevo", { as: "business-admin", me });
  const field = await screen.findByRole("textbox", { name: "Título" });
  change(screen.getByRole("textbox", { name: "¿Qué pasó?" }), "Descripción reservada");
  return { ...result, field, user: userEvent.setup() };
}

async function review(width = 1440) {
  const result = await start(width);
  change(result.field, "Guardar cambios");
  await result.user.click(await button(match.title));
  await screen.findByText(message.text);
  await result.user.click(await button("A mí también me pasa"));
  return result;
}

it("ignora respuestas invertidas y descarta al hacer privado, sin poner el título en URL ni enviar el detalle", async () => {
  const { field, user } = await start();
  const calls: unknown[] = [];
  let finish!: () => void;
  const delayed = new Promise<void>(resolve => { finish = resolve; });
  server.use(http.post(search, async ({ request }) => {
    calls.push([new URL(request.url).search, await request.json()]);
    if (calls.length === 1) {
      await delayed;
      return HttpResponse.json({ items: [{ ...match, title: "Resultado viejo" }] });
    }
    return matches();
  }));
  change(field, "  Exportar  ");
  await waitFor(() => expect(calls).toHaveLength(1));
  change(field, "Guardado");
  await button(match.title);
  await act(async () => { finish(); await delayed; });
  expect(screen.queryByText("Resultado viejo")).toBeNull();
  const privacy = screen.getByRole("checkbox", { name: "Privado" });
  await user.click(privacy);
  expect(screen.queryByText(match.title)).toBeNull();
  change(field, "Título privado");
  await user.click(privacy);
  change(field, "Guardar");
  await button(match.title);
  expect(calls).toEqual([["", { title: "Exportar" }], ["", { title: "Guardado" }], ["", { title: "Guardar" }]]);
});

it.each([390, 1440])("permite leer y volver a los mismos datos sin enviar nada a %i", async width => {
  const { user, field } = await review(width);
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(match.title)).toBeVisible();
  expect(within(dialog).getByText("Jira solo recibe un aviso de que alguien se sumó, sin identificarte. Si comentás, también recibe tu texto.")).toBeVisible();
  expect(within(dialog).getByText("Soporte y quienes tienen acceso al pedido en tu organización pueden leer el comentario. Evitá incluir datos personales.")).toBeVisible();
  expect(within(dialog).getByText("Tu identidad queda en la app. La descripción y las capturas quedan en tu borrador.")).toBeVisible();
  expect(await axe(dialog)).toHaveNoViolations();
  await user.click(await button("Volver al borrador"));
  expect(field).toHaveValue("Guardar cambios");
  await waitFor(() => expect(screen.getByRole("button", { name: match.title })).toHaveFocus());
  expect(screen.getByRole("textbox", { name: "¿Qué pasó?" })).toHaveValue("Descripción reservada");
  expect(requests).not.toHaveBeenCalled();
});

it.each([[390, true], [390, false], [1440, true], [1440, false]] as const)(
  "privacidad de adhesión a %i px, con comentario %s", async (width, withComment) => {
    const { user } = await review(width);
    const submit = await button("Sumarme");
    expect(requests).not.toHaveBeenCalled();
    expect(submit).toHaveAccessibleDescription(/Jira solo recibe un aviso de que alguien se sumó, sin identificarte\. Si comentás, también recibe tu texto/);
    expect(submit).toHaveAccessibleDescription(/Soporte y quienes tienen acceso al pedido en tu organización pueden leer el comentario/);
    expect(submit).toHaveAccessibleDescription(/Tu identidad queda en la app/);
    expect(submit).toHaveAccessibleDescription(/Evitá incluir datos personales/);
    expect(submit).toHaveAccessibleDescription(/descripción y las capturas quedan en tu borrador/);
    const comment = screen.getByRole("textbox", { name: "Comentario opcional" });
    change(comment, "  También falla al guardar.  ");
    if (!withComment) change(comment, "   ");
    expect(requests).not.toHaveBeenCalled();
    await user.click(submit);
    await screen.findByText("Te sumaste al pedido.");
    expect(requests).toHaveBeenCalledTimes(1);
    expect(requests.mock.calls[0][0]).toStrictEqual(!withComment
      ? { version: 3 } : { version: 3, text: "También falla al guardar." });
  },
);

it.each([[390, ""], [1440, "Me pasa al guardar."]] as const)(
  "la adhesión a %i px distingue el alta local de la entrega de su propio mensaje", async (width, note) => {
    const { user, queryClient } = await review(width);
    const mine = { ...message, id: "00000000-0000-4000-8000-000000000085", fromSupport: false,
      text: ["A mí también me pasa.", note].filter(Boolean).join("\n") };
    let state = "Pending";
    server.use(
      http.post(path + "/joins", () => {
        requests();
        return HttpResponse.json({ ...mine, deliveryState: "Pending" }, { status: 202 });
      }),
      http.get(path + "/messages", () => HttpResponse.json({ hasMore: false, items: [
        { ...message, fromSupport: false, text: mine.text }, { ...mine, deliveryState: state },
      ] })),
    );
    if (note) change(screen.getByRole("textbox", { name: "Comentario opcional" }), note);
    await user.click(await button("Sumarme"));
    await screen.findByText("Te sumaste al pedido.");
    await screen.findByText("Envío pendiente");
    expect(screen.queryByText("Adhesión entregada a Soporte.")).toBeNull();
    const refresh = () => invalidateLiveNotices(queryClient,
      { access: "business", tenantId: me.activeTenantId ?? null, userId: me.id }, "helpdesk");
    state = "Uncertain";
    await act(refresh);
    await screen.findByText("Todavía no sabemos si llegó tu respuesta.");
    expect(screen.queryByText("Adhesión entregada a Soporte.")).toBeNull();
    state = "Delivered";
    await act(refresh);
    await act(refresh);
    expect(await screen.findByText("Adhesión entregada a Soporte.")).toHaveAttribute("role", "status");
    expect(screen.queryByRole("button", { name: "Sumarme" })).toBeNull();
    expect(requests).toHaveBeenCalledTimes(1);
  },
);

it("una sola adhesión al confirmar dos veces, con versión, clave y comentario, seguida de relectura", async () => {
  const { user } = await review();
  change(screen.getByRole("textbox", { name: "Comentario opcional" }), "Me pasa en el celular");
  await user.dblClick(await button("Sumarme"));
  await screen.findByText("Te sumaste al pedido.");
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(requests).toHaveBeenCalledTimes(1);
  expect(requests).toHaveBeenCalledWith({ version: 3, text: "Me pasa en el celular" }, expect.any(String));
  expect(screen.queryByRole("button", { name: "Sumarme" })).toBeNull();
});

it("un cierre al confirmar obliga a releer sin reenviar y permite volver al borrador", async () => {
  const { user, field } = await review();
  server.use(http.post(path + "/joins", () => {
    requests();
    return HttpResponse.json({ code: "Helpdesk.Request.Closed" }, { status: 409 });
  }), http.get(path, () => HttpResponse.json({ ...detail, request: { ...match, isPrivate: false, status: "Resolved" } })));
  await user.click(await button("Sumarme"));
  await screen.findByText("El pedido ya no está abierto.");
  expect(screen.queryByRole("button", { name: "Sumarme" })).toBeNull();
  await user.click(await button("Volver al borrador"));
  expect(field).toHaveValue("Guardar cambios");
  expect(requests).toHaveBeenCalledTimes(1);
});

it.each([{ ...detail, can: { join: false } }, { ...detail, request: { ...match, isPrivate: true } }])(
  "no autoriza sumarse por tener el enlace si cambió la visibilidad o ya participa %#", async data => {
    server.use(http.get(path, () => HttpResponse.json(data)));
    const { field, user } = await start();
    change(field, "Guardar");
    await user.click(await button(match.title));
    if (data.request.isPrivate) {
      await screen.findByText("El pedido ya no está disponible.");
      expect(screen.queryByText(detail.description)).toBeNull();
    } else await screen.findByText(message.text);
    expect(screen.queryByRole("button", { name: "A mí también me pasa" })).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

it.each([
  { ...me, effectivePermissions: { ...me.effectivePermissions, organization: [] } },
  { ...me, activeTenantId: "otra-organizacion" },
  { ...me, features: [] },
])("retira conversación y confirmación ante cambio de permisos, organización o módulo %#", async next => {
  const { queryClient } = await review();
  act(() => { queryClient.setQueryData(currentUserQueryKey, next); });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(requests).not.toHaveBeenCalled();
});

it("espera a la última página de la conversación antes de permitir la adhesión", async () => {
  let count = 0;
  server.use(http.get(path + "/messages", () => HttpResponse.json(++count === 1
    ? { items: [message], hasMore: true, nextCursor: "siguiente" }
    : { items: [{ ...message, id: "dos", text: "Último mensaje" }], hasMore: false })));
  const { user, field } = await start();
  change(field, "Guardar");
  await user.click(await button(match.title));
  await screen.findByText(message.text);
  expect(await button("A mí también me pasa")).toBeDisabled();
  await user.click(await button("Cargar más"));
  await screen.findByText("Último mensaje");
  expect(await button("A mí también me pasa")).toBeEnabled();
  expect(requests).not.toHaveBeenCalled();
});

it("reintenta la misma adhesión sin comentario con la misma clave tras un error de red", async () => {
  const { user } = await review();
  const attempts: unknown[] = [];
  server.use(http.post(path + "/joins", async ({ request }) => {
    attempts.push([request.headers.get("Idempotency-Key"), await request.json()]);
    return attempts.length === 1 ? HttpResponse.error() : HttpResponse.json(message, { status: 202 });
  }));
  await user.click(await button("Sumarme"));
  await screen.findByRole("alert");
  await user.click(await button("Sumarme"));
  await screen.findByText("Te sumaste al pedido.");
  expect(attempts).toEqual([[expect.any(String), { version: 3 }], attempts[0]]);
});

it("si desaparece el acceso al confirmar, oculta el detalle y no ofrece reintento", async () => {
  const { user } = await review();
  server.use(http.post(path + "/joins", () => HttpResponse.json({}, { status: 404 })));
  await user.click(await button("Sumarme"));
  await screen.findByText("El pedido ya no está disponible.");
  expect(screen.queryByText(message.text)).toBeNull();
  expect(screen.queryByRole("button", { name: "Sumarme" })).toBeNull();
  await user.click(await button("Volver al borrador"));
  expect(screen.queryByText(match.title)).toBeNull();
  expect(screen.queryByText(match.number)).toBeNull();
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Título" })).toHaveFocus());
});

it("sin coincidencias o con un título corto conserva el alta y no ofrece pedidos cerrados", async () => {
  const calls = vi.fn();
  server.use(http.post(search, async ({ request }) => {
    calls(await request.json());
    return HttpResponse.json({ items: [{ ...match, status: "Resolved" }] });
  }));
  const { field, user } = await start();
  change(field, "ab");
  const privacy = screen.getByRole("checkbox", { name: "Privado" });
  await user.click(privacy);
  change(field, "oculto");
  await user.click(privacy);
  change(field, "Pérdida");
  await waitFor(() => expect(calls).toHaveBeenCalledWith({ title: "Pérdida" }));
  expect(calls).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(match.title)).toBeNull();
  expect(field).toHaveValue("Pérdida");
});
