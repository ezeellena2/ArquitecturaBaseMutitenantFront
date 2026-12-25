import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { currentUsers } from "@/test/mocks/currentUsers";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import type { RoleResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone, cardData } from "@/test/utils/phone";

const owner: RoleResponse = {
  id: "role-owner",
  name: "Dueño",
  description: "Tiene todos los permisos de la organización.",
  scope: "Organization",
  companyId: null,
  isSystemRole: true,
  grantable: true,
  userCount: 1,
  permissions: ["roles.read", "roles.manage"],
  version: 1,
  createdAtUtc: "2026-09-27T12:00:00Z",
};

const companyAdmin: RoleResponse = {
  ...owner,
  id: "role-company-admin",
  name: "Administrador",
  description: "Administra los miembros de cada empresa.",
  scope: "AnyCompany",
  permissions: ["company.members.read", "company.members.manage"],
};

const companyReader: RoleResponse = {
  ...owner,
  id: "role-company-reader",
  name: "Solo lectura",
  description: "Ve los miembros de la empresa.",
  scope: "SpecificCompany",
  companyId: "company-1",
  companyName: "Delta S.A.",
  isSystemRole: false,
  userCount: 0,
  permissions: ["company.members.read"],
};

const companies = { items: [
  { id: "company-1", name: "Delta S.A.", taxId: null, timeZoneId: "America/Argentina/Buenos_Aires", status: "Active", memberCount: 1, version: 1, createdAtUtc: "2026-09-27T12:00:00Z" },
  { id: "company-2", name: "Delta Sur S.R.L.", taxId: null, timeZoneId: "America/Argentina/Buenos_Aires", status: "Active", memberCount: 1, version: 1, createdAtUtc: "2026-09-27T12:00:00Z" },
], page: 1, pageSize: 100, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false };

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
  server.use(http.get("/api/roles/filter-counts", ({ request }) => {
    const search = new URL(request.url).searchParams.get("search")?.toLowerCase();
    const matches = [owner, companyAdmin, companyReader].filter((role) => !search || `${role.name} ${role.description}`.toLowerCase().includes(search));
    return HttpResponse.json({ matching: { all: matches.length, organization: matches.filter((role) => role.scope === "Organization").length, company: matches.filter((role) => role.scope !== "Organization").length },
      total: { all: 3, organization: 1, company: 2 }, anyCompany: matches.filter((role) => role.scope === "AnyCompany").length, companies: { "company-1": matches.filter((role) => role.scope === "AnyCompany" || role.companyId === "company-1").length } });
  }));
});

describe("RolesPage", () => {
  // Límite de 10 s: escribe la búsqueda con user-event y espera la consulta, que sale después de la pausa del buscador; con toda la suite tarda cerca de 5 s.
  it("lista roles del backend y lleva búsqueda y «Vale en» a la URL y a la consulta", async () => {
    const user = userEvent.setup();
    const requests: URL[] = [];
    server.use(http.get("/api/companies/paged", () => HttpResponse.json(companies)), http.get("/api/roles/paged", ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      const companyId = url.searchParams.get("companyId");
      const items = url.searchParams.get("scope") === "Organization" ? [owner]
        : companyId === "company-1" ? [companyAdmin, companyReader] : companyId ? [companyAdmin] : [owner, companyAdmin, companyReader];
      return HttpResponse.json({
        items,
        page: 1,
        pageSize: 10,
        totalCount: items.length,
        totalPages: 1,
        hasPrevious: false,
        hasNext: false,
      });
    }));

    const { router, container } = renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { level: 1, name: "Roles y permisos" })).toBeVisible();
    expect(await screen.findByRole("button", { name: "Dueño" })).toHaveAttribute("data-detail-id", "role-owner");
    expect(screen.getByRole("link", { name: "Crear rol" })).toHaveAttribute("href", "/org/roles/nuevo");
    expect(screen.getByRole("columnheader", { name: "Rol" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Vale en" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Dueño" })).toHaveAccessibleDescription("Toda la organización · De sistema");
    const system = screen.getByRole("button", { name: "Dueño" });
    const custom = screen.getByRole("button", { name: "Solo lectura" });
    expect(system.querySelector("svg.lucide-lock-keyhole")).toHaveAttribute("aria-hidden", "true");
    expect(custom.querySelector("svg.lucide-shield-check")).toHaveAttribute("aria-hidden", "true");
    for (const header of ["Tipo", "Usuarios", "Permisos", "Descripción"]) {
      expect(screen.queryByRole("columnheader", { name: header })).not.toBeInTheDocument();
    }
    expect(screen.getByRole("search").parentElement).toHaveClass("overflow-hidden");
    // «Vale en» de un rol de una empresa es el nombre de la empresa.
    expect(await screen.findByRole("cell", { name: "Delta S.A." })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();

    await user.type(screen.getByRole("searchbox", { name: "Buscar por nombre o descripción" }), "Solo lectura");
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("search")).toBe("Solo lectura"), { timeout: 3_000 });
    expect(router.state.location.search).toContain("search=Solo+lectura");

    // Tablero Roles: «Todos», «Toda la organización» y cada empresa por nombre; sin «Cada empresa».
    await user.click(screen.getByRole("button", { name: /Vale en: todos/ }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent?.replace(/\d+$/, ""))).toEqual(["Todos", "Toda la organización", "Delta S.A.", "Delta Sur S.R.L."]);
    await user.click(screen.getByRole("option", { name: /Delta S\.A\./ }));
    await waitFor(() => expect(requests.at(-1)?.searchParams.get("companyId")).toBe("company-1"));
    expect(requests.at(-1)?.searchParams.get("scope")).toBeNull();
    expect(router.state.location.search).toContain("vale=company-1");
  }, 10_000);

  it("el ⋮ de un rol propio lleva «Editar» e «Dar de baja»; el de uno de sistema, «Ver permisos»", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/roles/paged", () => HttpResponse.json({ items: [owner, companyReader], page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false })),
    );
    renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });

    (await screen.findByRole("button", { name: "Acciones para Solo lectura" })).focus();
    await user.keyboard("{Enter}");
    const own = await screen.findByRole("menu");
    expect(within(own).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Ver detalle", "Editar", "Dar de baja"]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    screen.getByRole("button", { name: "Acciones para Dueño" }).focus();
    await user.keyboard("{Enter}");
    const system = await screen.findByRole("menu");
    expect(within(system).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Ver detalle", "Ver permisos"]);
  });

  // R10 y 211: con usuarios, «Dar de baja» va apagado y el clic o el toque abren su motivo sobre la opción, sin correrla, en
  // la compu y en el teléfono; Escape cierra primero el motivo y después el menú. Sin usuarios, abre «¿Dar de baja el rol …?».
  it.each([["la compu", false], ["el teléfono", true]] as const)("en %s, «Dar de baja» va apagado con su motivo si el rol tiene usuarios", async (_, phone) => {
    const user = userEvent.setup();
    const inUse = { ...companyReader, id: "role-in-use", name: "Auditor", userCount: 1 };
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/roles/paged", () => HttpResponse.json({ items: [inUse, companyReader], page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false })),
    );
    const restore = phone ? asPhone() : () => {};
    try {
      renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });
      const open = async (name: string) => { const trigger = await screen.findByRole("button", { name }); trigger.focus(); await user.keyboard("{Enter}"); };

      await open("Acciones para Auditor");
      const blocked = await screen.findByRole("menuitem", { name: "Dar de baja" });
      expect(blocked).toHaveAttribute("aria-disabled", "true");
      expect(blocked).toHaveAccessibleDescription("Lo tiene 1 usuario. Quitáselo primero.");
      await user.click(blocked);
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Lo tiene 1 usuario. Quitáselo primero.");
      expect(screen.getByRole("menuitem", { name: "Dar de baja" })).toBeVisible();
      expect(screen.queryByRole("dialog", { name: /¿Dar de baja el rol/ })).not.toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menuitem", { name: "Dar de baja" })).not.toBeInTheDocument());

      await open("Acciones para Solo lectura");
      const free = await screen.findByRole("menuitem", { name: "Dar de baja" });
      expect(free).not.toHaveAttribute("aria-disabled");
      await user.click(free);
      const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Solo lectura?" });
      expect(confirm).toHaveTextContent("Deja de aparecer para asignar. Nadie lo tiene, así que no le cambia nada a ningún usuario.");
    } finally { restore(); }
  });

  // R21: el plural usa el número y la cifra pasa por el formato de la cultura, en el resumen y en la fila del teléfono.
  it.each([["es-AR", "business-e6-admin", "1.000 roles · 1.000 de la organización · 0 de empresas", "1.000", "1.200"],
    ["en-US", "business-e6-admin-english", "1,000 roles · 1,000 organization · 0 companies", "1,000", "1,200"]] as const)(
    "con %s, las cifras de cuatro dígitos llevan separador de miles", async (culture, as, summary, users, permissions) => {
      await changeCulture(culture);
      const crowded = { ...owner, userCount: 1_000, permissions: Array.from({ length: 1_200 }, (_, index) => `roles.p${index}`) };
      server.use(
        http.get("/api/companies/paged", () => HttpResponse.json(companies)),
        http.get("/api/roles/filter-counts", () => HttpResponse.json({ matching: { all: 1_000, organization: 1_000, company: 0 },
          total: { all: 1_000, organization: 1_000, company: 0 }, anyCompany: 0, companies: {} })),
        http.get("/api/roles/paged", () => HttpResponse.json({ items: [crowded], page: 1, pageSize: 10, totalCount: 1_000, totalPages: 100, hasPrevious: false, hasNext: true })),
      );
      server.use(http.get("/api/roles/role-owner", () => HttpResponse.json(crowded)));
      const desktop = renderRouteWithProviders("/org/roles", { as });
      expect(await screen.findByText(summary)).toBeVisible();
      desktop.unmount();
      const restore = asPhone();
      try {
        renderRouteWithProviders("/org/roles", { as });
        await userEvent.setup().click(await screen.findByRole("button", { name: owner.name }));
        const dialog = await screen.findByRole("dialog");
        expect(await within(dialog).findByText(users)).toBeVisible();
        expect(within(dialog).getByText(permissions)).toBeVisible();
        expect(within(dialog).getByText(culture === "es-AR" ? "Usuarios" : "Users")).toBeVisible();
        expect(within(dialog).getByText(culture === "es-AR" ? "Permisos" : "Permissions")).toBeVisible();
      } finally { restore(); }
    });

  // B6: si se inactiva el único rol de la última página, la lista vuelve a la anterior en vez de quedar vacía.
  it("al inactivar el único rol de la última página, vuelve a la anterior", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 10 }, (_item, index) => ({ ...companyReader, id: `role-${index + 1}`, name: `Rol ${String(index + 1).padStart(2, "0")}` }));
    const last = { ...companyReader, id: "role-last", name: "Último rol" };
    let removed = false;
    server.use(
      http.get("/api/roles/paged", ({ request }) => {
        const all = removed ? firstPage : [...firstPage, last];
        const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
        const items = all.slice((page - 1) * 10, page * 10);
        return HttpResponse.json({ items, page, pageSize: 10, totalCount: all.length, totalPages: Math.ceil(all.length / 10), hasPrevious: page > 1, hasNext: page * 10 < all.length });
      }),
      http.delete("/api/roles/role-last", () => { removed = true; return new HttpResponse(null, { status: 204 }); }),
    );
    const { router } = renderRouteWithProviders("/org/roles?page=2", { as: "business-role-manager" });

    (await screen.findByRole("button", { name: "Acciones para Último rol" })).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Último rol?" });
    await user.click(within(confirm).getByRole("button", { name: "Dar de baja" }));

    expect(await screen.findByRole("button", { name: "Rol 01" })).toBeVisible();
    await waitFor(() => expect(router.state.location.search).toBe(""));
  });

  // Tablero Roles: sin coincidencias, el resumen sigue contando todos los roles, la tabla conserva sus encabezados con el
  // aviso y «Limpiar filtros» debajo, y el pie dice «Página 1 de 1».
  it("con filtros y sin resultados: «Ningún rol coincide con los filtros» y «Limpiar filtros»", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/roles/paged", ({ request }) => {
        const url = new URL(request.url);
        const scope = url.searchParams.get("scope");
        const items = url.searchParams.get("search") ? []
          : scope === "Organization" ? [owner] : scope === "Company" ? [companyAdmin, companyReader] : [owner, companyAdmin, companyReader];
        return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: items.length > 0 ? 1 : 0, hasPrevious: false, hasNext: false });
      }),
    );
    const { router, container } = renderRouteWithProviders("/org/roles?search=zzz", { as: "business-e6-admin" });
    expect(await screen.findByText("Ningún rol coincide con los filtros")).toBeVisible();
    expect(await screen.findByText("3 roles · 1 de la organización · 2 de empresas")).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Vale en" })).toBeVisible();
    expect(screen.getByText("Página 1 de 1")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await waitFor(() => expect(router.state.location.search).not.toContain("search="));
  });

  it("no consulta roles ni muestra la administración sin roles.read", async () => {
    let roleRequests = 0;
    server.use(http.get("/api/roles/paged", () => { roleRequests++; return HttpResponse.json({ items: [] }); }));

    renderRouteWithProviders("/org/roles", { as: "business-no-permissions" });

    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Roles y permisos" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Administración" })).not.toBeInTheDocument();
    expect(roleRequests).toBe(0);
  });

  it("recupera el foco en la fila vecina tras un 404 y una recarga lenta en el teléfono", async () => {
    const restore = asPhone();
    const user = userEvent.setup();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let removed = false;
    try {
      server.use(
        http.get("/api/companies/paged", () => HttpResponse.json(companies)),
        http.get("/api/roles/paged", async () => {
          if (removed) await pending;
          const items = removed ? [owner, companyAdmin] : [owner, companyReader, companyAdmin];
          return HttpResponse.json({ items, page: 1, pageSize: 10, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });
        }),
        http.get(`/api/roles/${companyReader.id}`, () => {
          removed = true;
          return HttpResponse.json({ status: 404, code: "Roles.Role.NotFound" }, { status: 404 });
        }),
      );
      renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });
      const row = await screen.findByRole("button", { name: "Solo lectura" });
      await user.click(row);
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(row.closest("ul")).toHaveAttribute("inert");
      });
      release();
      await waitFor(() => expect(row).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole("button", { name: "Administrador" })).toHaveFocus());
    } finally {
      release();
      restore();
    }
  });

  it("en el teléfono, sin poder crear y con la lectura caída, no queda una banda vacía", async () => {
    const restore = asPhone();
    try {
      server.use(http.get("/api/roles/paged", () => HttpResponse.json({ code: "General.Unexpected" }, { status: 500 })),
        http.get("/api/roles/filter-counts", () => HttpResponse.json({ code: "General.Unexpected" }, { status: 500 })));
      const { container } = renderRouteWithProviders("/org/roles", { as: "business-admin" });
      expect(await screen.findByRole("button", { name: "Reintentar" })).toBeVisible();
      await waitFor(() => expect(container.querySelector("[data-slot=page-cover]")).toBeNull());
    } finally { restore(); }
  });

  it("en el teléfono el alcance acompaña al nombre y la banda conserva el alta", async () => {
    const restore = asPhone();
    try {
      server.use(
        http.get("/api/companies/paged", () => HttpResponse.json(companies)),
        http.get("/api/roles/paged", () => HttpResponse.json({ items: [owner, companyReader], page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false })),
      );
      const { container } = renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });

      const row = await screen.findByRole("button", { name: "Dueño" });
      expect(row).toHaveAttribute("aria-haspopup", "dialog");
      expect(row.closest("li")).toHaveTextContent("Toda la organización");
      expect(row).toHaveAccessibleDescription("Toda la organización · De sistema");
      expect((await screen.findByRole("button", { name: "Solo lectura" })).closest("li")).toHaveTextContent("Delta S.A.");
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Crear rol" })).not.toHaveClass("fixed");
      expect(screen.getByRole("link", { name: "Crear rol" })).toHaveAttribute("href", "/org/roles/nuevo");
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });
});

// Confirmar-Propuesta y su M- (ADR 0068 §9): la lista con `?proposal=<id>` de una baja que propone el asistente.
describe("RolesPage con una propuesta del asistente", () => {
  const proposalPath = "/api/organization/assistant/proposals/p-1";
  const wholesale: RoleResponse = { ...companyReader, id: "role-wholesale", name: "Ventas mayoristas", scope: "Organization", companyId: null, companyName: null, userCount: 0, version: 3 };

  function proposalApi(current: RoleResponse, overrides: Record<string, unknown> = {}) {
    const writes = { deleted: [] as unknown[], applied: [] as unknown[] };
    const read = { id: "p-1", conversationId: "c-1", kind: "action", action: "roles.remove", version: 1, state: "new", values: [],
      target: { id: current.id, label: current.name, version: 3 }, baseVersion: 3, ...overrides };
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/roles/paged", () => HttpResponse.json({ items: [owner, current], page: 1, pageSize: 10, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get(`/api/roles/${current.id}`, () => HttpResponse.json(current)),
      http.delete(`/api/roles/${current.id}`, async ({ request }) => { writes.deleted.push(await request.json()); return new HttpResponse(null, { status: 204 }); }),
      http.get(proposalPath, () => HttpResponse.json(read)),
      http.post(`${proposalPath}/applied`, async ({ request }) => { writes.applied.push(await request.json()); return HttpResponse.json({ ...read, state: "applied" }); }),
    );
    return writes;
  }

  it("dar de baja abre la confirmación desde la tarjeta y, al confirmar, da de baja con la versión leída y marca la propuesta aplicada", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(wholesale);
    const { router } = renderRouteWithProviders("/org/roles?proposal=p-1", { as: "business-role-manager" });

    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Ventas mayoristas?" });
    expect(within(confirm).getByText("Propuesta del asistente")).toBeInTheDocument();
    expect(confirm).toHaveTextContent("Deja de aparecer para asignar. Nadie lo tiene, así que no le cambia nada a ningún usuario.");
    expect(cardData(confirm)).toEqual([["Organización", "Empresa A"], ["Rol", "Ventas mayoristas"]]);
    expect(within(confirm).getByRole("status")).toHaveTextContent(/^Deja de aparecer para asignar\./);
    expect(await axe(confirm)).toHaveNoViolations();
    await user.click(within(confirm).getByRole("button", { name: "Dar de baja" }));

    await waitFor(() => expect(writes.deleted).toEqual([{ version: 3 }]));
    await waitFor(() => expect(writes.applied).toEqual([{}]));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /¿Dar de baja el rol/ })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
  });

  it("si alguien tiene el rol, la confirmación lo dice y «Dar de baja» queda apagado con su motivo", async () => {
    const user = userEvent.setup();
    const writes = proposalApi({ ...wholesale, userCount: 2 });
    renderRouteWithProviders("/org/roles?proposal=p-1", { as: "business-role-manager" });

    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Ventas mayoristas?" });
    expect(within(confirm).getByText("Lo tienen 2 usuarios. Quitáselo primero.", { selector: "[data-slot=dialog-description]" })).toBeVisible();
    expect(confirm).not.toHaveTextContent("Nadie lo tiene");
    const remove = within(confirm).getByRole("button", { name: "Dar de baja" });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(remove).toHaveAccessibleDescription("Lo tienen 2 usuarios. Quitáselo primero.");
    await user.click(remove);

    expect(writes.deleted).toEqual([]);
    expect(screen.getByRole("dialog", { name: "¿Dar de baja el rol Ventas mayoristas?" })).toBeVisible();
  });

  it("«Volver al Asistente» sale de la confirmación sin dar de baja", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(wholesale);
    const { router } = renderRouteWithProviders("/org/roles?proposal=p-1", { as: "business-role-manager" });

    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Ventas mayoristas?" });
    await user.click(within(confirm).getByRole("link", { name: "Volver al Asistente" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org"));
    expect(writes.deleted).toEqual([]);
  });

  it("cerrar la confirmación no da de baja y deja la lista de siempre", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(wholesale);
    const { router } = renderRouteWithProviders("/org/roles?proposal=p-1", { as: "business-role-manager" });

    const confirm = await screen.findByRole("dialog", { name: "¿Dar de baja el rol Ventas mayoristas?" });
    await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: /¿Dar de baja el rol/ })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
    expect(writes.deleted).toEqual([]);
    expect(writes.applied).toEqual([]);
  });

  it("una propuesta que ya no está disponible no abre la confirmación", async () => {
    const writes = proposalApi(wholesale, { state: "unavailable", unavailableReason: "target" });
    renderRouteWithProviders("/org/roles?proposal=p-1", { as: "business-role-manager" });

    await screen.findByRole("button", { name: "Ventas mayoristas" });
    expect(screen.queryByRole("dialog", { name: /¿Dar de baja el rol/ })).not.toBeInTheDocument();
    expect(writes.deleted).toEqual([]);
  });
});

// Dos registros con el mismo rótulo, identificados por su alcance.
it("V7C consulta el rol homónimo de la empresa elegida sin abrir el editor", async () => {
  const user = userEvent.setup();
  const other = { ...companyReader, id: "other", companyId: "company-2", companyName: "Sucursal Sur", description: "Consulta del Sur" };
  server.use(
    http.get("/api/roles/paged", () => HttpResponse.json({ items: [companyReader, other], page: 1, pageSize: 10, totalCount: 2, totalPages: 1 })),
    http.get("/api/roles/other", () => HttpResponse.json({ ...other, description: "Descripción actualizada" })),
  );
  const { router } = renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });
  const trigger = await screen.findByRole("button", { name: /Acciones para Solo lectura.*Sucursal Sur/ });
  trigger.focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Ver detalle" }));
  const detail = await screen.findByRole("dialog", { name: "Detalle del rol" });
  expect(await within(detail).findByText("Descripción actualizada")).toBeVisible();
  expect(within(detail).getByText("Sucursal Sur")).toBeVisible();
  expect(router.state.location.pathname).toBe("/org/roles");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});

it("V7C vigencia al perder gestión de roles con la baja abierta", async () => {
  const user = userEvent.setup();
  server.use(http.get("/api/roles/paged", () => HttpResponse.json({ items: [companyReader], page: 1, pageSize: 10, totalCount: 1, totalPages: 1 })));
  const { queryClient } = renderRouteWithProviders("/org/roles", { as: "business-e6-admin" });
  (await screen.findByRole("button", { name: "Acciones para Solo lectura" })).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: "Dar de baja" }));
  expect(within(await screen.findByRole("dialog", { name: /¿Dar de baja/ })).queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
  act(() => { queryClient.setQueryData(currentUserQueryKey, { ...currentUsers["business-e6-admin"],
    effectivePermissions: { organization: ["roles.read"], companies: {}, platform: [] } }); });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Solo lectura" })).toBeVisible();
});
