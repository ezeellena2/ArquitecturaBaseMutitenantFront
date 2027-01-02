import { pagedOptions } from "@/test/mocks/pagedOptions";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { businessE6Admin, businessWithoutPermissions } from "@/test/mocks/currentUsers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone } from "@/test/utils/phone";
import { rateLimited, waitForManualRetry } from "@/test/utils/retryAfter";

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

// Como las demás pruebas de menús de la app: el desplegable se abre con el teclado (foco y Enter).
async function openMenu(user: ReturnType<typeof userEvent.setup>, name: string) {
  screen.getByRole("button", { name }).focus();
  await user.keyboard("{Enter}");
}

describe("AuditPage", () => {
  it.each([["PlatformOperator", "Plataforma"], ["System", "Sistema"], ["Integration", "Integración"]])(
    "D12 el enlace con actor %s mantiene visible el filtro incluso sin movimientos", async (kind, label) => {
      server.use(http.get("/api/organization/audit", () => HttpResponse.json({ items: [], hasMore: false })));
      renderRouteWithProviders("/org/auditoria?actorKind=" + kind, { as: "business-e6-admin" });
      await screen.findByText("Nada coincide con los filtros");
      expect(screen.getByRole("button", { name: label })).toBeVisible();
    },
  );

  it("dice por dónde llegó un cambio, lo filtra y lo conserva en el enlace", async () => {
    const user = userEvent.setup();
    const asked: (string | null)[] = [];
    const row = { occurredAtUtc: "2026-10-02T12:00:00Z", actorKind: "User", actorText: "Persona", actorId: "ana",
      actorDisplayName: "Ana Gómez", actorEmail: "ana@example.com", whereText: "Grupo Delta", changes: [] };
    server.use(
      http.get("/api/organization/audit", ({ request }) => {
        const channel = new URL(request.url).searchParams.get("channel");
        asked.push(channel);
        const phone = { ...row, id: "phone", actionText: "Invitó a Bruno", channel: "WhatsApp", channelText: "por WhatsApp" };
        return HttpResponse.json({ items: channel ? [phone] : [phone, { ...row, id: "app", actionText: "Invitó a Carla" }], hasMore: false });
      }),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
    );
    const { router } = renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
    await screen.findByText("Invitó a Carla");
    expect(screen.getByText("Ana Gómez, por WhatsApp")).toBeVisible();
    // Lo hecho en la pantalla no lleva canal.
    expect(screen.getByText("Ana Gómez")).toBeVisible();

    // Es el cuarto filtro: va adentro de «Filtros».
    await user.click(screen.getByRole("button", { name: "Filtros" }));
    await user.click(await screen.findByRole("button", { name: /^Por dónde/ }));
    expect(await screen.findByRole("option", { name: "MCP" })).toBeVisible();
    await user.click(screen.getByRole("option", { name: "WhatsApp" }));
    await waitFor(() => expect(screen.queryByText("Invitó a Carla")).not.toBeInTheDocument());
    expect(asked.at(-1)).toBe("WhatsApp");
    expect(router.state.location.search).toContain("channel=WhatsApp");
    await user.keyboard("{Escape}");
    await user.click(screen.getByText("Invitó a Bruno"));
    expect(within(await screen.findByRole("dialog")).getByText("Ana Gómez, por WhatsApp · ana@example.com")).toBeVisible();
  });

  it("D12 al cambiar de organización no conserva el detalle, las filas ni los actores de la anterior", async () => {
    const user = userEvent.setup();
    let first = true;
    const actor = { actorId: "person", actorKind: "User", displayName: "Ana Privada", actorText: "Persona" };
    server.use(
      http.get("/api/organization/audit", () => HttpResponse.json({ items: first ? [{
        ...actor, id: "a", actionText: "Cambio privado", occurredAtUtc: "2026-10-02T12:00:00Z",
        actorDisplayName: actor.displayName, whereText: "Empresa A", changes: [],
      }] : [], hasMore: false })),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions(first ? [actor] : []))),
    );
    const { queryClient } = renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
    await screen.findByText("Cambio privado");
    await openMenu(user, "Quién: todos");
    await screen.findByRole("option", { name: "Ana Privada" });
    await user.keyboard("{Escape}");
    await user.click(screen.getByText("Cambio privado"));
    await screen.findByRole("dialog");
    first = false;
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, { ...businessE6Admin, activeTenantId: "empresa-b",
      organizations: [{ ...businessE6Admin.organizations[0], id: "empresa-b", name: "Empresa B" }] }); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByText("Cambio privado")).not.toBeInTheDocument();
    await screen.findByText("No hay movimientos para mostrar");
    await openMenu(user, "Quién: todos");
    await screen.findByRole("option", { name: "Todas las personas" });
    expect(screen.queryByText("Ana Privada")).not.toBeInTheDocument();
  });

  it("D12 perder el permiso retira el detalle y recuperarlo no lo vuelve a abrir", async () => {
    server.use(http.get("/api/organization/audit", () => HttpResponse.json({ items: [{
      id: "a", actionText: "Aprobó la organización", occurredAtUtc: "2026-10-02T12:00:00Z",
      actorKind: "PlatformOperator", actorText: "Plataforma", whereText: "Empresa A", changes: [],
    }], hasMore: false })));
    const { queryClient } = renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
    await userEvent.setup().click(await screen.findByText("Aprobó la organización"));
    await screen.findByRole("dialog");
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, businessWithoutPermissions); });
    await screen.findByText("No tenés permiso.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Aprobó la organización")).not.toBeInTheDocument();
    await act(async () => { queryClient.setQueryData(currentUserQueryKey, businessE6Admin); });
    await screen.findByText("Aprobó la organización");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("D12 reserva la identidad de Plataforma y cierra el movimiento al cambiar de filtro", async () => {
    const user = userEvent.setup();
    server.use(http.get("/api/organization/audit", () => HttpResponse.json({ items: [{
      id: "approval", actionText: "Aprobó la organización", occurredAtUtc: "2026-10-02T12:00:00Z", whereText: "Grupo Delta",
      actorKind: "PlatformOperator", actorText: "Plataforma", actorDisplayName: "Operadora interna", actorEmail: "operadora@example.test",
      changes: [{ field: "Estado", oldValue: "Pendiente", newValue: "Activa" }],
    }], hasMore: false })));
    const { router } = renderRouteWithProviders("/org/auditoria?category=organization&actorKind=PlatformOperator", { as: "business-e6-admin" });
    expect(await screen.findByRole("button", { name: "Plataforma" })).toBeVisible();
    const trigger = await screen.findByRole("button", { name: /Aprobó la organización/ });
    expect(screen.queryByText("Operadora interna")).not.toBeInTheDocument();
    await user.click(trigger);
    const detail = await screen.findByRole("dialog");
    expect(detail).toHaveTextContent("QuiénPlataforma");
    expect(detail).not.toHaveTextContent(/Operadora interna|operadora@example/);
    expect(detail).toHaveTextContent("Pendiente → Activa");
    await router.navigate("/org/auditoria?category=roles");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("identifica a la integración en la fila, el detalle y el filtro de auditoría", async () => {
    const requests: URLSearchParams[] = [];
    const actor = { actorId: "credential-1", actorKind: "Integration", actorText: "Integración BI de ventas", displayName: "BI de ventas" };
    server.use(http.get("/api/organization/audit", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items: [{ ...actor, id: "action-1", action: "RoleCreated", actionText: "Creó un rol",
        occurredAtUtc: "2026-12-09T15:00:00Z", whereText: "Organización", actorDisplayName: actor.displayName, changes: [] }], hasMore: false });
    }), http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([actor]))));
    const user = userEvent.setup();
    renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
    expect(await screen.findByText("Integración BI de ventas")).toBeVisible();
    await openMenu(user, "Quién: todos");
    await user.click(await screen.findByRole("option", { name: "Integración BI de ventas" }));
    await waitFor(() => expect(requests.at(-1)?.get("actorId")).toBe(actor.actorId));
    await user.click(screen.getByRole("button", { name: "Ver el detalle de Creó un rol" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Integración BI de ventas");
  });

  it("busca y elige la persona 101 sin cambiar la búsqueda del historial", async () => {
    const requests: URL[] = [];
    const person = { actorId: "actor-101", actorKind: "User", actorText: "Persona", displayName: "Persona 101" };
    server.use(http.get("/api/organization/audit", () => HttpResponse.json({ items: [], hasMore: false })),
      http.get("/api/organization/audit/actors/paged", ({ request }) => {
        const url = new URL(request.url); requests.push(url);
        return HttpResponse.json(url.searchParams.get("search") === "101" ? pagedOptions([person])
          : { ...pagedOptions(Array.from({ length: 10 }, (_, index) => ({ ...person, actorId: `actor-${index + 1}`, displayName: `Persona ${index + 1}` }))), totalCount: 101, totalPages: 11, hasNext: true });
      }));
    const user = userEvent.setup();
    const { router } = renderRouteWithProviders("/org/auditoria?search=historial", { as: "business-e6-admin" });
    await screen.findByText("Nada coincide con los filtros");
    await openMenu(user, "Quién: todos");
    await screen.findByRole("option", { name: "Persona 1" });
    const input = screen.getByRole("combobox", { name: "Buscar en Quién" });
    act(() => input.focus());
    vi.useFakeTimers();
    fireEvent.change(input, { target: { value: "101" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    vi.useRealTimers();
    await user.click(await screen.findByRole("option", { name: "Persona 101" }));
    expect(router.state.location.search).toContain("actorId=actor-101");
    expect(router.state.location.search).toContain("search=historial");
    expect(requests.at(-1)?.searchParams.get("auditSearch")).toBe("historial");
    expect(requests.at(-1)?.searchParams.get("pageSize")).toBe("10");
  });

  it("con filtros y sin resultados: «Nada coincide con los filtros» y «Limpiar filtros»", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/organization/audit", () => HttpResponse.json({ items: [], nextCursor: null, hasMore: false })),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
    );
    const { router } = renderRouteWithProviders("/org/auditoria?category=roles", { as: "business-e6-admin" });
    expect(await screen.findByText("Nada coincide con los filtros")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await waitFor(() => expect(router.state.location.search).not.toContain("category="));
  });


  it("consulta el cursor, muestra el movimiento y abre sus cambios", async () => {
    const requestUrls: URL[] = [];
    server.use(
      http.get("/api/organization/audit", ({ request }) => {
        requestUrls.push(new URL(request.url));
        return HttpResponse.json({ items: [{
          id: "audit-1", occurredAtUtc: "2026-10-02T12:00:00Z", action: "MemberEnabled",
          actionText: "Cambió los roles de Tomás Acosta", entityType: "Member", entityText: "Usuario",
          affectedDisplayName: "Tomás Acosta", whereText: "Delta S.A.",
          actorKind: "User", actorText: "Persona", actorId: "actor-1", actorDisplayName: "Lucía", actorEmail: "lucia@example.com",
          // Como lo arma el back (tanda 4g) y lo muestra el tablero Auditoria-Org (v107): por nombre, sin ids.
          changes: [{ field: "Roles en la empresa", oldValue: "Sin roles", newValue: "Solo lectura" }],
        }], nextCursor: null, hasMore: false });
      }),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([
        { actorId: "actor-1", actorKind: "User", actorText: "Persona", displayName: "Lucía" },
      ]))),
    );

    const { container } = renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });

    expect(await screen.findByText("Cambió los roles de Tomás Acosta")).toBeVisible();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Movimiento", "Dónde", "Quién", "Fecha y hora"]);
    expect(screen.getByText("Lucía")).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "Buscar en la auditoría" })).toBeVisible();
    // Tableros de listas (.pagina, compacto): 14 entre la caja de los filtros y la tabla.
    expect(screen.getByRole("search").parentElement).toHaveClass("md:gap-3.5");
    expect(screen.getByRole("button", { name: "Tema: todos" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Quién: todos" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Ver el detalle de Cambió los roles de Tomás Acosta" })).toHaveAttribute("aria-haspopup", "dialog");
    expect(await axe(container)).toHaveNoViolations();
    expect(requestUrls[0]?.searchParams.get("period")).toBe("30");
    expect(requestUrls[0]?.searchParams.get("limit")).toBe("10");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ver el detalle de Cambió los roles de Tomás Acosta" }));
    // Detalle: Quién (nombre · correo), Dónde, «antes → después» y «Cerrar»; fecha y hora en ambos anchos.
    const detail = await screen.findByRole("dialog", { name: "Cambió los roles de Tomás Acosta" });
    // «Criterio · Diálogos»: uno de los dos anchos de la pieza, el normal de 560 (Auditoria-Org).
    expect(detail).toHaveClass("md:max-w-140");
    expect(detail).not.toHaveClass("md:max-w-160");
    expect(detail).toHaveTextContent("02/10/2026, 09:00");
    expect(detail).toHaveTextContent("QuiénLucía · lucia@example.com");
    expect(detail).toHaveTextContent("DóndeDelta S.A.");
    expect(detail).toHaveTextContent("Roles en la empresaSin roles → Solo lectura");
    expect(within(detail).getByText("Sin roles")).toHaveClass("line-through");
    await user.click(within(detail).getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([false, true])("un 429 en la segunda tanda impide adelantarla (teléfono: %s)", async (phone) => {
    const restore = phone ? asPhone() : undefined;
    const user = userEvent.setup();
    const next = phone ? "Cargar más" : "Página siguiente";
    const cursors: (string | null)[] = [];
    const event = { occurredAtUtc: "2026-10-02T12:00:00Z", actorKind: "System", actorText: "Sistema", changes: [] };
    server.use(http.get("/api/organization/audit", ({ request }) => {
      const after = new URL(request.url).searchParams.get("after");
      cursors.push(after);
      if (cursors.length === 2) return rateLimited();
      return HttpResponse.json(after === "cursor-1"
        ? { items: [{ ...event, id: "b", actionText: "Creó un rol" }], hasMore: false }
        : { items: [{ ...event, id: "a", actionText: "Modificó un rol" }], nextCursor: "cursor-1", hasMore: true });
    }));
    try {
      renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
      const more = await screen.findByRole("button", { name: next });
      const retry = await waitForManualRetry(async () => {
        await user.click(more);
        await screen.findByRole("button", { name: /Reintentá en/ });
        expect(screen.queryByRole("button", { name: next })).not.toBeInTheDocument();
      });
      expect(cursors).toEqual([null, "cursor-1"]);
      await user.click(retry);
      await user.click(await screen.findByRole("button", { name: next }));
      expect(await screen.findByText("Creó un rol")).toBeVisible();
      expect(screen.queryAllByText("Modificó un rol")).toHaveLength(phone ? 1 : 0);
      expect(cursors).toEqual([null, "cursor-1", null, "cursor-1"]);
    } finally { restore?.(); }
  });

  // Por cursor (paginado-y-listados.md, `useCursorList`): la primera página va sin cursor; «Siguiente» pide la otra
  // con el cursor opaco del back y con los mismos filtros, y la muestra en su lugar, sin total.
  it("«Siguiente» pide la otra página con el cursor y «Anterior» no vuelve a pedir", async () => {
    const user = userEvent.setup();
    const requests: URLSearchParams[] = [];
    const entry = (id: string, actionText: string) => ({
      id, occurredAtUtc: "2026-10-02T12:00:00Z", action: "MemberEnabled", actionText, entityType: "Member", entityText: "Usuario",
      affectedDisplayName: "Tomás Acosta", whereText: "Delta S.A.", actorKind: "User", actorText: "Persona", actorId: "actor-1",
      actorDisplayName: "Lucía", actorEmail: "lucia@example.com", changes: [],
    });
    server.use(
      http.get("/api/organization/audit", ({ request }) => {
        const params = new URL(request.url).searchParams;
        requests.push(params);
        return HttpResponse.json(params.get("after") === "cursor-1"
          ? { items: [entry("audit-2", "Deshabilitó a Tomás Acosta")], nextCursor: null, hasMore: false }
          : { items: [entry("audit-1", "Habilitó a Tomás Acosta")], nextCursor: "cursor-1", hasMore: true });
      }),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
    );
    renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });

    expect(await screen.findByText("Habilitó a Tomás Acosta")).toBeVisible();
    expect(requests[0]?.has("after")).toBe(false);
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));

    expect(await screen.findByText("Deshabilitó a Tomás Acosta")).toBeVisible();
    expect(screen.queryByText("Habilitó a Tomás Acosta")).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: /Deshabilitó a Tomás Acosta/ });
    await user.click(trigger);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(requests).toHaveLength(2);
    expect(requests.at(-1)?.get("after")).toBe("cursor-1");
    expect(requests.at(-1)?.get("period")).toBe("30");
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Página anterior" }));
    expect(await screen.findByText("Habilitó a Tomás Acosta")).toBeVisible();
    expect(requests).toHaveLength(2);
  });

  // El historial es la consulta principal (`meta.blocksView`, errores.md): un 403 reemplaza la pantalla por «No tenés
  // permiso», como en las demás listas.
  it("un 403 del historial muestra la pantalla sin permiso", async () => {
    server.use(
      http.get("/api/organization/audit", () => HttpResponse.json({ code: "Authorization.Forbidden", detail: "No tenés permiso." }, { status: 403 })),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
    );
    renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });

    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Auditoría" })).toBeVisible();
  });

  // Tablero Auditoria-Org: «Quién» ofrece las personas, «Sistema» y «Plataforma», en el orden del back (decisión 77).
  // Una persona se filtra por su id; el sistema y la plataforma, que no tienen, por su tipo (`actorKind`, decisión 76).
  it("«Quién» ofrece las personas, «Sistema» y «Plataforma», y filtra a cada uno por lo suyo", async () => {
    const user = userEvent.setup();
    const requests: URLSearchParams[] = [];
    server.use(
      http.get("/api/organization/audit", ({ request }) => {
        requests.push(new URL(request.url).searchParams);
        return HttpResponse.json({ items: [], nextCursor: null, hasMore: false });
      }),
      http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([
        { actorId: "user-carolina", actorKind: "User", actorText: "Persona", displayName: "Carolina Vega" },
        { actorId: "user-lucia", actorKind: "User", actorText: "Persona", displayName: "Lucía Fernández" },
        { actorId: null, actorKind: "System", actorText: "Sistema", displayName: null },
        { actorId: null, actorKind: "PlatformOperator", actorText: "Plataforma", displayName: null },
      ]))),
    );
    const { router } = renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
    expect(await screen.findByText("No hay movimientos para mostrar")).toBeVisible();

    await openMenu(user, "Quién: todos");
    await waitFor(() => expect(screen.getAllByRole("option").map((option) => option.textContent))
      .toEqual(["Todas las personas", "Carolina Vega", "Lucía Fernández", "Sistema", "Plataforma"]));
    await user.click(screen.getByRole("option", { name: "Sistema" }));
    await waitFor(() => expect(requests.at(-1)?.get("actorKind")).toBe("System"));
    expect(requests.at(-1)?.has("actorId")).toBe(false);
    expect(router.state.location.search).toContain("actorKind=System");

    await openMenu(user, "Sistema");
    await user.click(await screen.findByRole("option", { name: "Lucía Fernández" }));
    await waitFor(() => expect(requests.at(-1)?.get("actorId")).toBe("user-lucia"));
    expect(requests.at(-1)?.has("actorKind")).toBe(false);

    await openMenu(user, "Lucía Fernández");
    await user.click(await screen.findByRole("option", { name: "Plataforma" }));
    await waitFor(() => expect(requests.at(-1)?.get("actorKind")).toBe("PlatformOperator"));
    expect(requests.at(-1)?.has("actorId")).toBe(false);

    await openMenu(user, "Plataforma");
    await user.click(await screen.findByRole("option", { name: "Todas las personas" }));
    await waitFor(() => expect(router.state.location.search).not.toContain("actorKind"));
    expect(requests.at(-1)?.has("actorKind")).toBe(false);
    expect(requests.at(-1)?.has("actorId")).toBe(false);
  });

  it("en el teléfono, ambos movimientos muestran la fecha completa", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-03T15:00:00Z"));
    const restore = asPhone();
    try {
      const entry = { action: "MemberEnabled", entityType: "Member", entityText: "Usuario", affectedDisplayName: "Tomás Acosta", whereText: "Delta S.A.",
        actorKind: "User", actorText: "Persona", actorId: "actor-1", actorDisplayName: "Lucía", actorEmail: "lucia@example.com", changes: [] };
      server.use(
        http.get("/api/organization/audit", () => HttpResponse.json({ items: [
          { ...entry, id: "audit-1", occurredAtUtc: "2026-10-02T12:00:00Z", actionText: "Habilitó a Tomás Acosta" },
          { ...entry, id: "audit-2", occurredAtUtc: "2025-12-30T12:00:00Z", actionText: "Deshabilitó a Tomás Acosta" },
        ], nextCursor: null, hasMore: false })),
        http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
      );
      renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });

      const thisYear = (await screen.findByText("Habilitó a Tomás Acosta")).closest("li")!;
      // formatos.md (base de la 12): la fecha va completa, con su año, también la del año en curso.
      expect(within(thisYear).getByText("02/10/2026, 09:00")).toHaveAttribute("datetime", "2026-10-02T12:00:00Z");
      const lastYear = screen.getByText("Deshabilitó a Tomás Acosta").closest("li")!;
      expect(within(lastYear).getByText("30/12/2025, 09:00")).toBeInTheDocument();
      // Lienzo v99 (Criterio · Decisiones): debajo del título va el camino, «Administración», y no el período del filtro.
      expect(screen.getByText("Administración", { selector: "[data-slot='app-bar'] span" })).toBeInTheDocument();
      expect(screen.queryByText("Últimos 30 días", { selector: "[data-slot='app-bar'] span" })).not.toBeInTheDocument();
    } finally {
      restore();
      vi.useRealTimers();
    }
  });

  // Tablero M-Auditoria-Org (v108, «Detalle de un cambio»): en el teléfono, cada dato va debajo de su nombre, con una línea
  // entre ellos: la fecha y la hora completas, quién (con el correo en su propia línea, sin cortarlo a mitad de palabra),
  // dónde y cada cambio «antes → después»; abajo, «Cerrar».
  it("en el teléfono, el detalle de un cambio lleva cada dato debajo de su nombre y el correo en su línea", async () => {
    const restore = asPhone();
    try {
      server.use(
        http.get("/api/organization/audit", () => HttpResponse.json({ items: [{
          id: "audit-1", occurredAtUtc: "2026-09-27T13:42:00Z", action: "MemberRolesChanged",
          actionText: "Cambió los roles de Tomás Acosta", entityType: "Member", entityText: "Usuario",
          affectedDisplayName: "Tomás Acosta", whereText: "Delta S.A.",
          actorKind: "User", actorText: "Persona", actorId: "actor-1", actorDisplayName: "Lucía Fernández", actorEmail: "lucia.fernandez@delta.ejemplo.com",
          changes: [{ field: "Roles en la empresa", oldValue: "Sin roles", newValue: "Solo lectura" }],
        }], nextCursor: null, hasMore: false })),
        http.get("/api/organization/audit/actors/paged", () => HttpResponse.json(pagedOptions([]))),
      );
      renderRouteWithProviders("/org/auditoria", { as: "business-e6-admin" });
      const user = userEvent.setup();
      await user.click(await screen.findByText("Cambió los roles de Tomás Acosta"));

      const detail = await screen.findByRole("dialog", { name: "Cambió los roles de Tomás Acosta" });
      expect(detail).toHaveClass("bottom-0", "rounded-t-[1.25rem]");
      const terms = within(detail).getAllByRole("term");
      const values = within(detail).getAllByRole("definition");
      expect(terms.map((term) => term.textContent)).toEqual(["Fecha y hora", "Quién", "Dónde", "Roles en la empresa"]);
      expect(values[0]).toHaveTextContent("27/09/2026, 10:42");
      expect(within(values[1]).getByText("Lucía Fernández")).toBeVisible();
      expect(within(values[1]).getByText("lucia.fernandez@delta.ejemplo.com")).toHaveClass("block", "break-words");
      expect(values[1]).not.toHaveTextContent("·");
      expect(values[2]).toHaveTextContent("Delta S.A.");
      expect(values[3]).toHaveTextContent("Sin roles → Solo lectura");
      expect(within(values[3]).getByText("Sin roles")).toHaveClass("line-through");
      // Decisión 291: también en el teléfono va la pieza común `DetailGrid` (2fr/3fr) con la columna izquierda tintada.
      expect(terms[1].closest("dl")).toHaveClass("grid-cols-[minmax(min-content,2fr)_3fr]");
      expect(terms[1]).toHaveClass("border-t", "bg-[var(--fila-alterna)]");
      expect(values[1]).toHaveClass("border-t");
      expect(within(detail).getAllByRole("button", { name: "Cerrar" }).at(-1)).toBeVisible();
    } finally {
      restore();
    }
  });
});
