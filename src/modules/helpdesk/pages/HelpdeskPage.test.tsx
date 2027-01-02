// La lista y el panel vuelven a pedir la información con la sesión que está mirando.
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { axe } from "vitest-axe";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { invalidateLiveNotices } from "@/shared/api/liveNotices";
import type { MeResponse } from "@/shared/api/types";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { atWidth } from "@/test/utils/phone";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import type { HelpdeskRequestDetailResponse, HelpdeskRequestListItemResponse } from "../api/types";

const base = "/api/organization/helpdesk";
const path = "/org/soporte";
const id = "00000000-0000-4000-8000-000000000084";
const fileId = "00000000-0000-4000-8000-000000000017";
const row: HelpdeskRequestListItemResponse = {
  id, unseen: false, number: "SOP-284", title: "No puedo guardar el formulario", type: "Problem", status: "Received",
  isPrivate: true, statusChangedAtUtc: "2026-12-10T13:30:00Z", createdAtUtc: "2026-12-10T13:30:00Z",
};
const detail: HelpdeskRequestDetailResponse = {
  request: row, origin: "Web", description: "La pantalla quedó en blanco.", screen: "Formularios",
  captures: [{ fileId, position: 0, isVideo: false }], can: { viewCaptures: true },
};
const member = (...organization: string[]): MeResponse => ({
  ...businessUser, features: ["helpdesk"], permissions: organization,
  effectivePermissions: { ...businessUser.effectivePermissions, organization },
});
const mine = member("helpdesk.request");
const reader = member("helpdesk.request", "helpdesk.readall");
const old = { ...row, id: "00000000-0000-4000-8000-000000000001", number: "SOP-1",
  title: "Cambio de dirección", createdAtUtc: "2024-01-01T00:00:00Z" };
const page = (...items: HelpdeskRequestListItemResponse[]) => HttpResponse.json({
  items, nextCursor: null, hasMore: false, totalCount: items.length, totalCapped: false, unseen: 0,
});
const render = (suffix = "", me = mine) => renderRouteWithProviders(path + suffix, { as: "business-admin", me });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("Pedidos de soporte", () => {
  it.each([true, false])("S3 · distingue video de captura y respeta viewCaptures %s", async allowed => {
    vi.stubGlobal("MediaSource", class extends EventTarget {});
    onTestFinished(() => { vi.unstubAllGlobals(); });
    const authorize = vi.fn(() => new HttpResponse(null, { status: 403 }));
    const url = base + "/requests/" + id;
    server.use(
      http.get(base + "/own-requests", () => page(row)),
      http.get(url, () => HttpResponse.json({ ...detail, can: { viewCaptures: allowed },
        captures: [{ fileId, position: 0, isVideo: true }] })),
      http.post(url + "/captures/" + fileId + "/playback", authorize),
    );
    render("/" + id);
    await screen.findByText(detail.description);
    expect(screen.queryByRole("button", { name: /Ver captura/ })).toBeNull();
    expect(authorize).not.toHaveBeenCalled();
    const play = { name: "Reproducir video" };
    if (allowed) {
      await userEvent.click(await screen.findByRole("button", play));
      await waitFor(() => expect(authorize).toHaveBeenCalledOnce());
      await waitFor(() => expect(screen.queryByRole("button", play)).toBeNull());
    } else expect(screen.queryByRole("button", play)).toBeNull();
  });

  it("distingue los avisos de las capturas al actualizar la ficha abierta", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => { warn.mockRestore(); });
    server.use(
      http.get(base + "/own-requests", () => page(row)),
      http.get(base + "/requests/" + id, () => HttpResponse.json({ ...detail, version: 1 })),
    );
    render("/" + id);
    await screen.findByText(detail.description);
    expect(await screen.findAllByRole("button", { name: "Ver captura 1" })).toHaveLength(1);
    expect(warn.mock.calls.filter(([message]) => String(message).includes("same key"))).toEqual([]);
  });

  it("abre con teclado, vuelve a la fila y conserva la búsqueda, el estado y el orden sin pedir página", async () => {
    const user = userEvent.setup();
    const reads: URL[] = [];
    server.use(
      http.get(base + "/own-requests", ({ request }) => { reads.push(new URL(request.url)); return page(row); }),
      http.get(base + "/requests/" + id, () => HttpResponse.json(detail)),
    );
    const { router, container } = render("?search=guardar&status=Open&sort=title");
    const open = await screen.findByRole("button", { name: /No puedo guardar el formulario/ });
    expect(reads[0].searchParams.get("search")).toBe("guardar");
    expect(reads[0].searchParams.get("status")).toBe("Open");
    expect(Object.fromEntries(reads[0].searchParams)).toEqual({ search: "guardar", status: "Open", sort: "title", limit: "10" });
    expect(screen.queryByRole("button", { name: "De todos" })).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    open.focus();
    await user.keyboard("{Enter}");
    const panel = await screen.findByRole("dialog", { name: "Detalle del pedido" });
    await within(panel).findByText(detail.description);
    expect(router.state.location.pathname).toBe(path + "/" + id);
    expect(within(panel).getByText("Privado")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: /No puedo guardar el formulario/ })).toHaveFocus());
    expect(router.state.location.pathname).toBe(path);
    expect(router.state.location.search).toBe("?search=guardar&status=Open&sort=title");
  });

  it.each([["", null], ["?sort=-createdAt", null], ["?sort=inventado", null], ["?sort=-number", "-number"]])(
    "solo manda un orden conocido y distinto del de siempre %s", async (search, expected) => {
      const sorts: (string | null)[] = [];
      server.use(http.get(base + "/own-requests", ({ request }) => { sorts.push(new URL(request.url).searchParams.get("sort")); return page(row); }));
      render(search);
      await screen.findByRole("button", { name: /No puedo guardar el formulario/ });
      expect(sorts).toEqual([expected]);
    });

  it("ordena desde el encabezado y desde «Ordenar por», y vuelve a la primera tanda", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    server.use(http.get(base + "/own-requests", ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push((params.get("sort") ?? "") + "|" + (params.get("after") ?? ""));
      return HttpResponse.json({ items: params.has("after") ? [old] : [row], hasMore: !params.has("after"),
        nextCursor: params.has("after") ? null : "otra", totalCount: 2, totalCapped: false, unseen: 0 });
    }));
    const { router } = render();
    await user.click(await screen.findByRole("button", { name: "Ver más" }));
    await screen.findByRole("button", { name: /Cambio de dirección/ });
    await user.click(screen.getByRole("button", { name: /^Asunto/ }));
    await waitFor(() => expect(calls.at(-1)).toBe("title|"));
    expect(new URLSearchParams(router.state.location.search).get("sort")).toBe("title");
    await waitFor(() => expect(screen.queryByRole("button", { name: /Cambio de dirección/ })).toBeNull());
    await user.click(screen.getByRole("button", { name: /Ordenar por/ }));
    await user.click(screen.getByRole("button", { name: /^Columna/ }));
    const options = await screen.findByRole("listbox", { name: "Columna" });
    expect(within(options).getAllByRole("option").map(item => item.textContent)).toEqual(["Asunto", "Estado", "Fecha", "Tipo", "Número"]);
  });

  const third = { ...row, id: "00000000-0000-4000-8000-000000000003", number: "SOP-3", title: "Tercer pedido" };
  function threeRequests() {
    const calls: (string | null)[] = [];
    server.use(
      http.get(base + "/own-requests", ({ request }) => {
        const after = new URL(request.url).searchParams.get("after");
        calls.push(after);
        return HttpResponse.json({ items: after ? [third] : [row, old], hasMore: !after, nextCursor: after ? null : "otra",
          totalCount: 3, totalCapped: false, unseen: 0 });
      }),
      ...[row, old, third].map(item => http.get(base + "/requests/" + item.id, () => HttpResponse.json({
        ...detail, captures: [], request: item, description: "Detalle de " + item.title }))),
    );
    return calls;
  }

  it("recorre los pedidos con las flechas y el teclado, y en el borde trae la tanda siguiente", async () => {
    const user = userEvent.setup();
    const calls = threeRequests();
    const { router } = render("/" + id + "?status=Open");
    const panel = await screen.findByRole("dialog", { name: "Detalle del pedido" });
    await screen.findByText("Detalle de " + row.title);
    expect(await within(panel).findByText("1 de 3")).toBeVisible();
    const previous = within(panel).getByRole("button", { name: "Pedido anterior" });
    const next = within(panel).getByRole("button", { name: "Pedido siguiente" });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    await user.click(next);
    await screen.findByText("Detalle de " + old.title);
    expect(screen.queryByText("Detalle de " + row.title)).toBeNull();
    expect(next).toHaveFocus();
    expect(calls).toEqual([null]);
    await user.keyboard("{ArrowDown}");
    await screen.findByText("Detalle de " + third.title);
    expect(calls).toEqual([null, "otra"]);
    expect(router.state.location.pathname).toBe(path + "/" + third.id);
    expect(router.state.location.search).toBe("?status=Open");
    expect(within(panel).getByText("3 de 3")).toBeVisible();
    expect(next).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{ArrowUp}");
    await screen.findByText("Detalle de " + old.title);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: /Cambio de dirección/ })).toHaveFocus());
  });

  it("una tanda que llega después de cerrar no vuelve a abrir el panel", async () => {
    const user = userEvent.setup();
    threeRequests();
    let release!: () => void;
    const wait = new Promise<void>(resolve => { release = resolve; });
    const { router } = render("/" + old.id);
    await screen.findByText("Detalle de " + old.title);
    await screen.findByText("2 de 3");
    server.use(http.get(base + "/own-requests", async () => {
      await wait;
      return HttpResponse.json({ items: [third], hasMore: false, nextCursor: null, totalCount: 3, totalCapped: false, unseen: 0 });
    }));
    await user.click(screen.getByRole("button", { name: "Pedido siguiente" }));
    await user.keyboard("{Escape}");
    await act(async () => { release(); await wait; });
    await screen.findByRole("button", { name: /Tercer pedido/ });
    expect(router.state.location.pathname).toBe(path);
  });

  it("en el celular recorre desde la ficha y no ofrece flechas si el pedido no está en la lista", async () => {
    const restore = atWidth(390);
    onTestFinished(restore);
    threeRequests();
    server.use(http.get(base + "/requests/" + fileId, () => HttpResponse.json({ ...detail, captures: [], request: { ...row, id: fileId } })));
    const { router } = render("/" + id);
    await screen.findByText("1 de 3");
    await userEvent.click(screen.getByRole("button", { name: "Pedido siguiente" }));
    await screen.findByText("Detalle de " + old.title);
    await act(async () => { await router.navigate(path + "/" + fileId); });
    await screen.findByText(detail.description);
    expect(screen.queryByRole("button", { name: "Pedido siguiente" })).toBeNull();
  });

  it.each([
    ["?status=Received,Resolved", { statuses: ["Received", "Resolved"] }],
    ["?status=Resolved", { status: ["Resolved"] }],
    ["?status=Received,InProgress", { status: ["Open"] }],
    ["?status=inventado", {}],
  ])("consulta los estados de la dirección %s", async (search, expected) => {
    const reads: URLSearchParams[] = [];
    server.use(http.get(base + "/own-requests", ({ request }) => { reads.push(new URL(request.url).searchParams); return page(row); }));
    render(search);
    await screen.findByRole("button", { name: /No puedo guardar el formulario/ });
    expect(Object.fromEntries(["status", "statuses"].flatMap(key => reads[0].has(key) ? [[key, reads[0].getAll(key)]] : []))).toEqual(expected);
  });

  it("elige dos estados desde la lista, los conserva en la dirección y los limpia", async () => {
    const user = userEvent.setup();
    const reads: string[][] = [];
    server.use(http.get(base + "/own-requests", ({ request }) => { reads.push(new URL(request.url).searchParams.getAll("statuses")); return page(row); }));
    const { router } = render("");
    await user.click(await screen.findByRole("button", { name: /Todos los estados/ }));
    await user.click(await screen.findByRole("option", { name: "Recibido" }));
    await user.click(screen.getByRole("option", { name: "Resuelto" }));
    await waitFor(() => expect(reads.at(-1)).toEqual(["Received", "Resolved"]));
    expect(new URLSearchParams(router.state.location.search).get("status")).toBe("Received,Resolved");
    await user.click(screen.getByRole("button", { name: "Limpiar estados" }));
    await waitFor(() => expect(new URLSearchParams(router.state.location.search).has("status")).toBe(false));
  });

  it.each([
    { route: "own-requests", width: 390, total: 1000, label: "1.000 pedidos" },
    { route: "requests", width: 1440, total: 1001, label: "Más de 1.000 pedidos" },
  ])("muestra el total de $total y continúa por cursor en $route sin repetir pedidos", async ({ route, width, total, label }) => {
    const restore = atWidth(width);
    try {
      const calls: URLSearchParams[] = [];
      const cursor = "opaco/+&=";
      server.use(http.get(base + "/" + route, ({ request }) => {
        const params = new URL(request.url).searchParams;
        calls.push(params);
        const more = !params.has("after");
        return HttpResponse.json({ items: more ? [row] : [row, old], hasMore: more, nextCursor: more ? cursor : null,
          totalCount: Math.min(total, 1000), totalCapped: total > 1000 });
      }));
      const { router } = render("?status=Open" + (route === "requests" ? "&scope=all" : ""), reader);
      await screen.findByText(label);
      const first = await screen.findByRole("button", { name: /No puedo guardar/ });
      await userEvent.setup().click(screen.getByRole("button", { name: "Ver más" }));
      const last = await screen.findByRole("button", { name: /Cambio de dirección/ });
      expect(first.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getAllByRole("button", { name: /No puedo guardar/ })).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
      expect(calls.map(params => Object.fromEntries(params))).toEqual([
        { status: "Open", limit: "10" }, { status: "Open", limit: "10", after: cursor },
      ]);
      expect(router.state.location.search).not.toContain("after");
    } finally { restore(); }
  });

  it("busca por número en todo el historial y abre un pedido que no estaba en la primera tanda", async () => {
    const user = userEvent.setup();
    const searches: URLSearchParams[] = [];
    server.use(
      http.get(base + "/own-requests", ({ request }) => {
        const params = new URL(request.url).searchParams;
        searches.push(params);
        if (params.has("search")) return page(old);
        return HttpResponse.json({ items: [row], nextCursor: "otra", hasMore: true, totalCount: 1000, totalCapped: true });
      }),
      http.get(base + "/requests/" + old.id, () => HttpResponse.json({ ...detail, request: old })),
    );
    const { router } = render("?type=Problem");
    await screen.findByText(row.title);
    await user.type(screen.getByRole("searchbox", { name: "Buscar por título, descripción o número" }), "SOP-1");
    expect(screen.queryByText(row.title)).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
    await user.click(await screen.findByRole("button", { name: /Cambio de dirección/ }));
    await screen.findByText(detail.description);
    expect(router.state.location.pathname).toBe(path + "/" + old.id);
    expect(Object.fromEntries(searches.at(-1)!)).toEqual({ type: "Problem", search: "SOP-1", limit: "10" });
  });

  it("vuelve a consultar al quitar un filtro y no muestra el resultado anterior mientras espera", async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let visits = 0;
    server.use(http.get(base + "/own-requests", async ({ request }) => {
      if (new URL(request.url).searchParams.has("type")) return page(old);
      if (++visits === 1) return page(row);
      await pending;
      return page();
    }));
    const { router, queryClient } = render();
    queryClient.setQueryDefaults(["helpdesk", "organization", "list"], { staleTime: 30_000 });
    await screen.findByText(row.title);
    await act(() => router.navigate(path + "?type=Problem"));
    await screen.findByText(old.title);
    try {
      await act(() => router.navigate(path));
      await waitFor(() => expect(visits).toBe(2));
      expect(screen.queryByText(row.title)).toBeNull();
      expect(screen.queryByText(old.title)).toBeNull();
    } finally { release(); }
    await screen.findByText("Todavía no tenés pedidos");
  });

  it("al revocar la lectura total retira la fila privada, la descripción y el acceso a la captura", async () => {
    const user = userEvent.setup();
    const loadCapture = vi.fn(() => new HttpResponse(null, { status: 404 }));
    let allowed = true;
    server.use(
      http.get(base + "/own-requests", () => page()),
      http.get(base + "/requests", () => page({ ...row, requestedBy: "Lucía Fernández" })),
      http.get(base + "/requests/" + id, () => allowed ? HttpResponse.json(detail)
        : HttpResponse.json({ code: "Helpdesk.Request.NotFound" }, { status: 404 })),
      http.get(base + "/requests/" + id + "/captures/" + fileId, loadCapture),
    );
    const { queryClient } = render("", reader);
    const scopes = within(await screen.findByRole("group", { name: "Qué pedidos ver" }));
    expect(scopes.getByRole("button", { name: "Míos", pressed: true })).toBeVisible();
    await user.click(scopes.getByRole("button", { name: "De todos", pressed: false }));
    await screen.findByText("Lucía Fernández");
    expect(screen.getByRole("button", { name: "De todos", pressed: true })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /No puedo guardar el formulario/ }));
    await screen.findByText(detail.description);
    await screen.findByRole("button", { name: /captura 1/i });
    expect(loadCapture).not.toHaveBeenCalled();
    allowed = false;
    act(() => { queryClient.setQueryData(currentUserQueryKey, mine); });
    await waitFor(() => expect(screen.queryByText(detail.description)).toBeNull());
    expect(screen.queryByRole("button", { name: /captura 1/i })).toBeNull();
    expect(screen.queryByText("Lucía Fernández")).toBeNull();
    expect(screen.queryByText(row.title)).toBeNull();
    expect(screen.queryByRole("button", { name: "De todos" })).toBeNull();
    await screen.findByText("Todavía no tenés pedidos");
  });

  it("al cambiar de cuenta durante Ver más retira las filas, el total y el cursor de la cuenta anterior", async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const calls: (string | null)[] = [];
    server.use(http.get(base + "/own-requests", async ({ request }) => {
      const after = new URL(request.url).searchParams.get("after");
      calls.push(after);
      if (after) {
        await pending;
        return page(old);
      }
      return calls.length === 1
        ? HttpResponse.json({ items: [row], hasMore: true, nextCursor: "privado", totalCount: 18, totalCapped: false })
        : page();
    }));
    const { queryClient } = render();
    try {
      await userEvent.setup().click(await screen.findByRole("button", { name: "Ver más" }));
      await waitFor(() => expect(calls).toEqual([null, "privado"]));
      act(() => { queryClient.setQueryData(currentUserQueryKey, { ...mine, id: "otra-cuenta" }); });
      await screen.findByText("Todavía no tenés pedidos");
      expect(calls).toEqual([null, "privado", null]);
    } finally { release(); }
    await waitFor(() => expect(queryClient.isFetching({ queryKey: ["helpdesk"] })).toBe(0));
    expect(screen.queryByText(row.title)).toBeNull();
    expect(screen.queryByText(old.title)).toBeNull();
    expect(screen.queryByText("18 pedidos")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver más" })).toBeNull();
  });

  it.each([false, true])("SP-13 la respuesta tardía de la ficha solo se muestra a la cuenta que la pidió (cambia %s)", async change => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let started = 0;
    let returned = false;
    server.use(
      http.get(base + "/own-requests", () => page()),
      http.get(base + "/requests/" + id, async () => {
        if (++started > 1) return HttpResponse.json(
          { code: "Helpdesk.Request.NotFound", detail: "No encontramos el pedido." }, { status: 404 },
        );
        await pending;
        returned = true;
        return HttpResponse.json(detail);
      }),
    );
    const { queryClient } = render("/" + id);
    try {
      await waitFor(() => expect(started).toBe(1));
      if (change) {
        act(() => { queryClient.setQueryData(currentUserQueryKey, { ...mine, id: "otra-cuenta" }); });
        await screen.findByText("No encontramos el pedido.");
      }
    } finally { release(); }
    await waitFor(() => expect(returned).toBe(true));
    await waitFor(() => expect(queryClient.isFetching({ queryKey: ["helpdesk"] })).toBe(0));
    expect(started).toBe(change ? 2 : 1);
    if (change) {
      expect(screen.queryByText(row.title)).toBeNull();
      expect(screen.queryByText(detail.description)).toBeNull();
      expect(screen.queryByRole("button", { name: "Ver captura 1" })).toBeNull();
      expect(screen.getByText("No encontramos el pedido.")).toBeVisible();
    } else {
      expect(await screen.findByText(detail.description)).toBeVisible();
      expect(screen.getByRole("button", { name: "Ver captura 1" })).toBeVisible();
    }
  });

  it("SP-03 al cambiar de organización descarta la captura abierta y vuelve a autorizar el enlace", async () => {
    const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:captura");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    try {
      let authorized = true;
      const capture = vi.fn(() => new HttpResponse("imagen", { headers: { "Content-Type": "image/png" } }));
      const load = vi.fn(() => authorized ? HttpResponse.json(detail)
        : HttpResponse.json({ code: "Helpdesk.Request.NotFound", detail: "No encontramos el pedido." }, { status: 404 }));
      server.use(
        http.get(base + "/own-requests", () => authorized ? page(row) : page()),
        http.get(base + "/requests/" + id, load),
        http.get(base + "/requests/" + id + "/captures/" + fileId, capture),
      );
      const { queryClient } = render("/" + id);
      const open = await screen.findByRole("button", { name: "Ver captura 1" });
      expect(capture).not.toHaveBeenCalled();
      await userEvent.setup().click(open);
      await waitFor(() => expect(screen.getByRole("img", { name: "Captura 1" })).toHaveAttribute("src", "blob:captura"));
      authorized = false;
      act(() => { queryClient.setQueryData(currentUserQueryKey, {
        ...mine, activeTenantId: "empresa-b",
        organizations: [{ ...businessUser.organizations[0], id: "empresa-b", name: "Bosque" }],
      }); });
      await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:captura"));
      expect(screen.queryByText(detail.description)).toBeNull();
      expect(screen.queryByRole("img", { name: "Captura 1" })).toBeNull();
      await screen.findByText("No encontramos el pedido.");
      expect(capture).toHaveBeenCalledTimes(1);
    } finally {
      create.mockRestore();
      revoke.mockRestore();
    }
  });

  it("con solo lectura total ignora valores inválidos en el enlace y no ofrece crear ni busca usuarios", async () => {
    const urls: URL[] = [];
    const forbidden = vi.fn(() => page());
    server.use(
      http.get("/api/users/paged", forbidden),
      http.get(base + "/own-requests", forbidden),
      http.get(base + "/requests", ({ request }) => { urls.push(new URL(request.url)); return page(); }),
    );
    render("?from=ayer&to=2026-12-10T13:30:00Z&type=Otro&requestedByUserId=" + id, member("helpdesk.readall"));
    await screen.findByText("No encontramos pedidos");
    expect(urls[0].searchParams.get("createdToUtc")).toBe("2026-12-10T13:30:00Z");
    for (const field of ["createdFromUtc", "requestedByUserId", "type"]) expect(urls[0].searchParams.has(field)).toBe(false);
    expect(screen.queryByRole("link", { name: "Nuevo pedido" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Míos" })).toBeNull();
    expect(forbidden).not.toHaveBeenCalled();
  });

  it.each([320, 390])("el enlace directo en %i abre una página sin la lista y respeta can", async (width) => {
    const restore = atWidth(width);
    try {
      server.use(
        http.get(base + "/own-requests", () => page()),
        http.get(base + "/requests/" + id, () => HttpResponse.json({ ...detail, can: { viewCaptures: false } })),
      );
      render("/" + id);
      await screen.findByText(detail.description);
      expect(screen.queryByRole("dialog", { name: "Detalle del pedido" })).toBeNull();
      expect(screen.queryByRole("button", { name: /captura 1/i })).toBeNull();
      expect(screen.queryByRole("link", { name: "Nuevo pedido" })).toBeNull();
      await userEvent.setup().click(screen.getByRole("link", { name: "Volver a pedidos" }));
      await screen.findByText("Todavía no tenés pedidos");
      expect(screen.getByText(/desde que volviste a entrar/)).toBeInTheDocument();
    } finally { restore(); }
  });

  it("el aviso en vivo relee la lista y el detalle y no restaura lo anterior al recibir 403 y 404", async () => {
    let state: "Received" | "Resolved" | null = "Received";
    server.use(
      http.get(base + "/own-requests", () => state ? page({ ...row, status: state })
        : HttpResponse.json({ code: "Access.Forbidden" }, { status: 403 })),
      http.get(base + "/requests/" + id, () => state ? HttpResponse.json({ ...detail, request: { ...row, status: state } })
        : HttpResponse.json({ code: "Helpdesk.Request.NotFound" }, { status: 404 })),
    );
    const { queryClient } = render("/" + id);
    const refresh = () => act(async () => {
      await invalidateLiveNotices(queryClient, { access: "business", tenantId: mine.activeTenantId ?? null, userId: mine.id }, "helpdesk");
    });
    await screen.findByText(detail.description);
    await waitFor(() => expect(screen.getAllByText("Recibido")).toHaveLength(2));
    state = "Resolved";
    await refresh();
    await waitFor(() => expect(screen.getAllByText("Resuelto")).toHaveLength(2));
    state = null;
    await refresh();
    await waitFor(() => expect(screen.queryByText(detail.description)).toBeNull());
    expect(screen.queryByText(row.title)).toBeNull();
    expect(screen.queryByText("Resuelto")).toBeNull();
  });
});
