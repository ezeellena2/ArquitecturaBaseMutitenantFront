import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import type { RoleResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { asPhone } from "@/test/utils/phone";
import { currentUsers } from "@/test/mocks/currentUsers";

const role: RoleResponse = {
  id: "role-custom",
  name: "Solo lectura",
  description: "Ve los miembros. No cambia nada.",
  scope: "Organization",
  companyId: null,
  isSystemRole: false,
  grantable: true,
  userCount: 0,
  permissions: ["roles.read"],
  version: 4,
  createdAtUtc: "2026-09-27T12:00:00Z",
};

const permissionGroups = [
  { area: "roles", name: "Roles", permissions: [
    { code: "roles.read", name: "Ver roles", description: "Los roles y sus permisos.", includes: [], grantable: true },
    { code: "roles.manage", name: "Administrar roles", description: "Crear, editar e inactivar roles.", includes: [], grantable: true },
  ] },
  { area: "company", name: "Miembros de empresa", permissions: [
    { code: "company.members.read", name: "Ver miembros", description: "Miembros.", includes: [], grantable: true },
    { code: "company.members.manage", name: "Administrar miembros", description: "Administrar miembros.", includes: [], grantable: true },
  ] },
];

const companies = { items: [
  { id: "company-1", name: "Delta S.A.", taxId: null, timeZoneId: "America/Argentina/Buenos_Aires", status: "Active", memberCount: 1, version: 1, createdAtUtc: "2026-09-27T12:00:00Z" },
  { id: "company-2", name: "Delta Sur S.R.L.", taxId: null, timeZoneId: "America/Argentina/Buenos_Aires", status: "Active", memberCount: 1, version: 1, createdAtUtc: "2026-09-27T12:00:00Z" },
], page: 1, pageSize: 100, totalCount: 2, totalPages: 1, hasPrevious: false, hasNext: false };

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("RoleEditorPage", () => {
  it("V7C revisión conserva la empresa y filtros al crear un rol durante carga y error", async () => {
    onTestFinished(asPhone());
    const user = userEvent.setup();
    let release!: () => void;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", () => HttpResponse.json("role-new", { status: 201 })),
      http.get("/api/roles/role-new", async () => { await wait; return HttpResponse.json({}, { status: 500 }); }),
    );
    const me = currentUsers["business-e6-admin"];
    const path = "/org/empresas/company-1";
    const search = "?tab=roles&roles.search=Solo";
    const state = { listOrigin: { account: me.id, organization: me.activeTenantId, access: me.access, path, search, id: "" } };
    const { router } = renderRouteWithProviders("/org/roles/nuevo?scope=SpecificCompany&companyId=company-1", { as: "business-e6-admin", state });
    const back = () => screen.queryByRole("link", { name: "Volver a la empresa" });
    await user.type(await screen.findByRole("textbox", { name: "Nombre" }), "Administración Delta");
    expect(back()).toHaveAttribute("href", path + search);
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Miembros de empresa" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver miembros" }));
    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/roles/role-new"));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Nombre" })).not.toBeInTheDocument());
    expect(back()).toHaveAttribute("href", path + search);
    release();
    await screen.findByRole("button", { name: "Reintentar" });
    expect(back()).toHaveAttribute("href", path + search);
  });

  it("permite administrar integraciones desde un rol de la organización", async () => {
    const user = userEvent.setup();
    server.use(http.get("/api/roles/role-custom", () => HttpResponse.json({ ...role, permissions: ["integrations.manage"] })),
      http.get("/api/permissions", () => HttpResponse.json([...permissionGroups, {
        area: "integrations", name: "Integraciones", permissions: [{
          code: "integrations.manage", name: "Administrar integraciones", description: "Crear y rotar credenciales.", includes: [], grantable: true,
        }],
      }])));
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
    const area = await screen.findByRole("button", { name: "Abrir o cerrar Integraciones" });
    if (area.getAttribute("aria-expanded") === "false") await user.click(area);
    expect(screen.getByRole("checkbox", { name: "Administrar integraciones" })).toBeChecked();
  });

  // Límite de 10 s: escribe el nombre y la descripción con user-event y marca permisos; con toda la suite tarda unos 4 s.
  it("crea un rol organizacional con una escritura idempotente y los permisos elegidos", async () => {
    const user = userEvent.setup();
    let createBody: unknown;
    const created = { ...role, id: "role-created", name: "Operaciones", description: "Consulta los roles." };
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", async ({ request }) => {
        createBody = await request.json();
        expect(request.headers.get("Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/i);
        return HttpResponse.json(created.id, { status: 201 });
      }),
      http.get("/api/roles/role-created", () => HttpResponse.json(created)),
    );

    const { container } = renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    expect(name).toHaveAttribute("maxlength", "60");
    expect(await axe(container)).toHaveNoViolations();
    await user.type(name, "Operaciones");
    await user.type(screen.getByRole("textbox", { name: "Descripción" }), "Consulta los roles.");
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Roles" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver roles" }));
    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);

    expect(createBody).toMatchObject({ name: "Operaciones", scope: "Organization", companyId: null, permissions: ["roles.read"] });
    expect(await screen.findByRole("heading", { name: "Operaciones" })).toBeVisible();
  }, 10_000);

  // R05 (datos-y-api): si la respuesta se pierde, repetir lo mismo conserva la clave y corregir un dato es otra operación
  // con otra clave; el aviso es el del intento que salió bien.
  it("crear rol: respuesta perdida, reintento idéntico con la misma clave y corrección con otra", async () => {
    const user = userEvent.setup();
    const sent: Array<{ key: string | null; name: unknown }> = [];
    const created = { ...role, id: "role-created", name: "Operaciones Sur" };
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", async ({ request }) => {
        const body = await request.json() as { name?: unknown };
        sent.push({ key: request.headers.get("Idempotency-Key"), name: body.name });
        return sent.length < 3 ? HttpResponse.error() : HttpResponse.json(created.id, { status: 201 });
      }),
      http.get("/api/roles/role-created", () => HttpResponse.json(created)),
    );
    renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.type(name, "Operaciones");
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Roles" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver roles" }));
    const create = () => user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);
    await create();
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Crear rol" })[0]).toBeEnabled());
    await create();
    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Crear rol" })[0]).toBeEnabled());
    await user.type(name, " Sur");
    await create();

    expect(await screen.findByText("Creamos el rol Operaciones Sur.")).toBeVisible();
    expect(sent.map((call) => call.name)).toEqual(["Operaciones", "Operaciones", "Operaciones Sur"]);
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[2].key).not.toBe(sent[0].key);
  }, 10_000);

  // B2: el back guarda la respuesta de cada clave; con la misma clave y otro cuerpo daría 422 hasta recargar.
  // Límite de 10 s: escribe con user-event y guarda dos veces; con toda la suite tarda unos 2,6 s.
  it("después de un nombre repetido, corregirlo y crear de nuevo manda otra clave y crea el rol", async () => {
    const user = userEvent.setup();
    const sent: Array<{ key: string | null; name: unknown }> = [];
    const created = { ...role, id: "role-created", name: "Operaciones Sur" };
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", async ({ request }) => {
        const body = await request.json() as { name?: unknown };
        sent.push({ key: request.headers.get("Idempotency-Key"), name: body.name });
        return sent.length === 1
          ? HttpResponse.json({ code: "Roles.Role.AlreadyExists", detail: "Ya existe un rol con ese nombre." }, { status: 409 })
          : HttpResponse.json(created.id, { status: 201 });
      }),
      http.get("/api/roles/role-created", () => HttpResponse.json(created)),
    );

    renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.type(name, "Operaciones");
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Roles" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver roles" }));
    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);

    // Tablero Rol: el nombre repetido se dice debajo del nombre, con el texto del back, y no en la franja de arriba.
    expect(await screen.findByText("Ya existe un rol con ese nombre.")).toBeVisible();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Ya existe un rol con ese nombre.");
    expect(screen.getAllByText("Ya existe un rol con ese nombre.")).toHaveLength(1);
    await user.type(name, " Sur");
    expect(screen.queryByText("Ya existe un rol con ese nombre.")).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);

    expect(await screen.findByRole("heading", { name: "Operaciones Sur" })).toBeVisible();
    expect(sent.map((request) => request.name)).toEqual(["Operaciones", "Operaciones Sur"]);
    expect(sent[0]?.key).toMatch(/^[0-9a-f-]{36}$/i);
    expect(sent[1]?.key).toMatch(/^[0-9a-f-]{36}$/i);
    expect(sent[1]?.key).not.toBe(sent[0]?.key);
  }, 10_000);

  // Límite de 10 s: escribe con user-event y elige la empresa en el desplegable; con toda la suite tarda unos 2 s.
  it("«Vale en» ofrece toda la organización o cada empresa por nombre, y crea el rol de la empresa elegida", async () => {
    const user = userEvent.setup();
    let createBody: unknown;
    const created: RoleResponse = { ...role, id: "role-company", name: "Administración Delta", scope: "SpecificCompany", companyId: "company-2", permissions: ["company.members.read"] };
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", async ({ request }) => {
        createBody = await request.json();
        return HttpResponse.json(created.id, { status: 201 });
      }),
      http.get("/api/roles/role-company", () => HttpResponse.json(created)),
    );

    renderRouteWithProviders("/org/roles/nuevo?scope=SpecificCompany&companyId=company-1", { as: "business-e6-admin" });
    await user.type(await screen.findByRole("textbox", { name: "Nombre" }), "Administración Delta");
    // Desde una empresa llega elegida; sin un campo «Empresa» aparte.
    const valeEn = screen.getByRole("button", { name: /^Vale en / });
    await waitFor(() => expect(valeEn).toHaveTextContent("Delta S.A."));
    expect(screen.queryByRole("button", { name: /^Empresa( |$)/ })).not.toBeInTheDocument();
    valeEn.focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map((option) => option.textContent))
      .toEqual(["Toda la organizaciónPermisos sobre usuarios, roles, empresas y configuración.", "Delta S.A.", "Delta Sur S.R.L."]);
    await user.click(screen.getByRole("option", { name: "Delta Sur S.R.L." }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Miembros de empresa" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver miembros" }));
    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);

    await waitFor(() => expect(createBody).toMatchObject({ name: "Administración Delta", scope: "SpecificCompany", companyId: "company-2", permissions: ["company.members.read"] }));
  }, 10_000);

  it("un rol de una empresa dice «Vale en» con el nombre de la empresa", async () => {
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-company", () => HttpResponse.json({ ...role, id: "role-company", scope: "SpecificCompany", companyId: "company-1", userCount: 4, permissions: ["company.members.read"] })),
    );
    const { container } = renderRouteWithProviders("/org/roles/role-company", { as: "business-e6-admin" });

    const heading = await screen.findByRole("heading", { level: 1, name: "Solo lectura" });
    await waitFor(() => expect(heading.parentElement).toHaveTextContent("Vale en Delta S.A. · 4 usuarios lo tienen"));
    expect(screen.queryByText("Una empresa específica")).not.toBeInTheDocument();
    expect(screen.queryByText("Empresa")).not.toBeInTheDocument();
    // Tableros Rol y M-Rol (A11): «Delta S.A. ⌄» es el mismo desplegable, apagado, con fondo y texto grises.
    const scope = screen.getByRole("button", { name: /^Vale en / });
    expect(scope).toBeDisabled();
    expect(scope).toHaveTextContent("Delta S.A.");
    expect(scope).toHaveClass("disabled:bg-[var(--s2)]");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("390: «Vale en» de un rol que ya existe es el desplegable apagado, no un texto suelto", async () => {
    const restore = asPhone();
    try {
      server.use(
        http.get("/api/companies/paged", () => HttpResponse.json(companies)),
        http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
        http.get("/api/roles/role-company", () => HttpResponse.json({ ...role, id: "role-company", scope: "SpecificCompany", companyId: "company-1", userCount: 4, permissions: ["company.members.read"] })),
      );
      const { container } = renderRouteWithProviders("/org/roles/role-company", { as: "business-e6-admin" });
      const scope = await screen.findByRole("button", { name: /^Vale en / });
      expect(scope).toBeDisabled();
      await waitFor(() => expect(scope).toHaveTextContent("Delta S.A."));
      expect(await axe(container)).toHaveNoViolations();
    } finally { restore(); }
  });

  it("manda la versión y conserva el borrador ante un 409 hasta que la persona vea lo nuevo", async () => {
    const user = userEvent.setup();
    let reads = 0;
    let updateBody: unknown;
    server.use(
      http.get("/api/roles/role-custom", () => {
        reads++;
        return HttpResponse.json(reads === 1 ? role : { ...role, name: "Nombre actualizado", version: 5 });
      }),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.put("/api/roles/role-custom", async ({ request }) => {
        updateBody = await request.json();
        return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este rol." }, { status: 409 });
      }),
    );

    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Nombre del borrador");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(name).toHaveValue("Nombre del borrador");
    expect(updateBody).toMatchObject({ name: "Nombre del borrador", version: 4 });

    await user.click(screen.getByRole("button", { name: "Ver lo nuevo" }));
    await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(name).toHaveValue("Nombre actualizado"));
    expect(reads).toBe(2);
  });

  // B7 + D2 (plan de la consolidación; back 600405a): un rol con personas asignadas no cambia dónde vale. El editor no lo
  // ofrece («Vale en» es solo lectura al editar y el guardado manda el mismo alcance); si el back responde el 409
  // `Roles.Role.ScopeChangeHasUsers`, la franja lo dice con el texto del back y lo escrito queda.
  it("con personas asignadas, el 409 de cambiar dónde vale sale en la franja con el texto del back", async () => {
    const user = userEvent.setup();
    let updateBody: unknown;
    const assigned = { ...role, userCount: 4 };
    server.use(
      http.get("/api/roles/role-custom", () => HttpResponse.json(assigned)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.put("/api/roles/role-custom", async ({ request }) => {
        updateBody = await request.json();
        return HttpResponse.json({ status: 409, code: "Roles.Role.ScopeChangeHasUsers",
          detail: "El rol tiene usuarios asignados. Reasignalos antes de cambiar dónde vale.", userCount: 4 }, { status: 409 });
      }),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    // A11 (Criterio · Formularios): el mismo campo, deshabilitado.
    expect(screen.getByRole("button", { name: /^Vale en / })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^Vale en / })).toHaveTextContent("Toda la organización");
    await user.clear(name);
    await user.type(name, "Solo lectura de la organización");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("El rol tiene usuarios asignados. Reasignalos antes de cambiar dónde vale.")).toBeVisible();
    expect(updateBody).toMatchObject({ scope: "Organization", companyId: null, version: 4 });
    expect(name).toHaveValue("Solo lectura de la organización");
  });

  // concurrencia.md (E7): la relectura de fondo (volver a la pestaña) trae lo que cambió otra persona, pero el formulario
  // sigue con lo que la persona empezó a editar; el guardado manda la versión de eso y el back responde 409 en vez de
  // pisar el cambio de la otra persona.
  it("una relectura de fondo no cambia la versión que manda el guardado: sale el 409 y no pisa lo de la otra persona", async () => {
    const user = userEvent.setup();
    let current = role;
    const sent: Array<{ version: number }> = [];
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(current)),
      http.put("/api/roles/role-custom", async ({ request }) => {
        const body = await request.json() as { version: number };
        sent.push(body);
        return body.version === current.version ? HttpResponse.json({ version: current.version + 1 })
          : HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este rol." }, { status: 409 });
      }),
    );
    const { queryClient } = renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
    const name = await screen.findByRole("textbox", { name: "Nombre" });

    current = { ...role, description: "Lo cambió otra persona.", version: 5 };
    await act(() => queryClient.invalidateQueries({ queryKey: ["roles"] }));
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue("Ve los miembros. No cambia nada.");
    await user.clear(name);
    await user.type(name, "Nombre del borrador");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(sent).toEqual([expect.objectContaining({ name: "Nombre del borrador", version: 4 })]);
  });

  // P2 (E9, tableros Rol y M-Rol «Guardar: demasiados pedidos»): el aviso arriba del formulario, lo escrito queda y «Guardar»
  // cuenta hasta poder tocarse a mano; no se manda solo ni se avisa dos veces.
  it("al llegar a un límite, el aviso va arriba, el botón cuenta y después se guarda a mano", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
      http.put("/api/roles/role-custom", async ({ request }) => { sent.push(await request.json()); return sent.length === 1 ? HttpResponse.json({ code: "Security.RateLimit.Exceeded", detail: "texto del back", retryAfter: 1 }, { status: 429, headers: { "Retry-After": "1" } }) : HttpResponse.json({ version: role.version + 1 }); }),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name); await user.type(name, "Nombre nuevo");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("Hiciste muchos pedidos seguidos. Esperá un momento.")).toBeVisible();
    expect(screen.queryByText("texto del back")).not.toBeInTheDocument();
    const waiting = screen.getAllByRole("button", { name: "Reintentá en 0:01" })[0];
    expect(waiting).toBeDisabled();
    expect(name).toHaveValue("Nombre nuevo");
    // Un solo aviso: el del lugar de la acción, sin el de abajo.
    expect(screen.queryByText("Hiciste muchos pedidos seguidos. Probá de nuevo en unos segundos.")).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(sent).toHaveLength(1);
    const save = await screen.findAllByRole("button", { name: "Guardar cambios" }, { timeout: 3000 });
    expect(save[0]).toBeEnabled();
    await user.click(save[0]);
    expect(await screen.findByText("Guardamos el rol Nombre nuevo.")).toBeVisible();
    expect(sent).toHaveLength(2);
  }, 10_000);

  // P2 en el teléfono (M-Rol «Guardar: demasiados pedidos»): la banda va abajo, sobre los botones fijos.
  it("390: el aviso del límite va pegado a «Descartar cambios / Reintentá en …»", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      server.use(
        http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
        http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
        http.put("/api/roles/role-custom", () => HttpResponse.json({ code: "Security.RateLimit.Exceeded", retryAfter: 41 }, { status: 429, headers: { "Retry-After": "41" } })),
      );
      renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
      const name = await screen.findByRole("textbox", { name: "Nombre" });
      await user.clear(name); await user.type(name, "Nombre nuevo");
      await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
      const notice = await screen.findByText("Hiciste muchos pedidos seguidos. Esperá un momento.");
      expect(notice.closest("[data-slot=fixed-actions-notice]")).not.toBeNull();
      expect(screen.getByRole("button", { name: /^Reintentá en 0:4\d$/u })).toBeDisabled();
    } finally { restore(); }
  });

  // concurrencia.md (E7): después de guardar, la base es la versión que respondió el guardado. Si otra persona guardó
  // justo después, la relectura trae su cambio con otra versión: no pasa a ser la base, el próximo guardado da 409 y la
  // persona elige con «Ver lo nuevo».
  it("después de guardar, el próximo guardado manda la versión que respondió el guardado, no la de la relectura", async () => {
    const user = userEvent.setup();
    let current = role;
    const sent: Array<{ version: number }> = [];
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(current)),
      http.put("/api/roles/role-custom", async ({ request }) => {
        const body = await request.json() as { name: string; version: number };
        sent.push(body);
        if (body.version !== current.version) {
          return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este rol." }, { status: 409 });
        }
        // Otra persona guarda justo después: la relectura ya trae su cambio, con otra versión.
        current = { ...role, name: body.name, description: "Lo cambió otra persona.", version: current.version + 2 };
        return HttpResponse.json({ version: role.version + 1 });
      }),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Nombre guardado");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);
    expect(await screen.findByText("Guardamos el rol Nombre guardado.")).toBeVisible();

    await user.type(name, " otra vez");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ver lo nuevo" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue("Ve los miembros. No cambia nada.");
    expect(sent.map((body) => body.version)).toEqual([4, 5]);
  });

  // B12 (Criterio · Avisos): si se corta la red al guardar, un solo aviso dice qué pasó y «Reintentar» vuelve a
  // guardar lo mismo; la franja del formulario no repite el error.
  it("si se corta la red al guardar, avisa «No pudimos conectarnos» con «Reintentar»", async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    server.use(
      http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.put("/api/roles/role-custom", async ({ request }) => {
        bodies.push(await request.json());
        return bodies.length === 1 ? HttpResponse.error() : HttpResponse.json({ version: 5 });
      }),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Solo consulta");
    await user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]);

    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Guardamos el rol Solo consulta.")).toBeVisible();
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it("muestra los roles de sistema en solo lectura", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/roles/role-owner", () => HttpResponse.json({ ...role, id: "role-owner", name: "Dueño", isSystemRole: true, permissions: ["roles.read", "roles.manage", "company.members.read", "company.members.manage"] })),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
    );

    renderRouteWithProviders("/org/roles/role-owner", { as: "business-role-manager" });

    expect(await screen.findByRole("heading", { name: "Dueño" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Nombre" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    // A11 (Rol, «Ver el rol Dueño»): nombre y descripción en el mismo campo que al editar, apagado.
    expect(screen.getByRole("group", { name: "Nombre" })).toHaveTextContent("Dueño");
    expect(screen.getByRole("group", { name: "Nombre" }).querySelector("[data-slot=read-only-field]")).toHaveClass("bg-[var(--s2)]");
    expect(screen.getByRole("group", { name: "Descripción" }).querySelector("[data-slot=read-only-field]")).toHaveClass("min-h-21");
    expect(screen.getByRole("heading", { level: 1, name: "Dueño" })).toHaveAccessibleDescription("Es el rol del sistema con todos los permisos de la organización: no se cambia.");
    // 260 (Rol-Base2, «Ver el rol Dueño»): se lee con tildes, sin casillas y con sus áreas cerradas; cada una se abre para leer.
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir o cerrar Roles" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Ver roles")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Abrir o cerrar Roles" }));
    expect(screen.getByText("Ver roles")).toBeVisible();
    expect(screen.getAllByRole("img", { name: "Tiene este permiso" })).toHaveLength(2);
    expect(screen.queryByText("Los roles y sus permisos.")).not.toBeInTheDocument();
    expect(screen.queryByText("Ver miembros")).not.toBeInTheDocument();
  });

  it("oculta la creación si solo tiene permiso para leer roles", async () => {
    renderRouteWithProviders("/org/roles/nuevo", { as: "business-admin" });

    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Roles y permisos" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Roles y permisos" })).toHaveAttribute("href", "/org/roles");
  });

  // «Criterio · Avisos» (Pantalla de error): si el rol no carga, no se puede mostrar nada; «Reintentar» lo vuelve a pedir.
  // errores.md: un 404 en una ficha (también un id de otra organización) es «No encontramos esta página», como Error-Org.
  it("si el rol no existe, dice que no encontramos la página y lleva al inicio", async () => {
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(
        { status: 404, code: "Roles.Role.NotFound", title: "No encontrado", detail: "No encontramos ese rol." }, { status: 404 })),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("si el rol no carga, dice que no se pudo abrir y «Reintentar» lo vuelve a pedir", async () => {
    const user = userEvent.setup();
    let fail = true;
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => fail
        ? HttpResponse.json({ status: 500, title: "Error", traceId: "00-abc-01" }, { status: 500 })
        : HttpResponse.json(role)),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("textbox", { name: "Nombre" })).toHaveValue("Solo lectura");
  });

  // Lienzo v87: al editar, «Descartar cambios» vuelve a lo guardado sin salir de la pantalla, como en la ficha de un
  // usuario; al crear, «Cancelar» vuelve a la lista.
  it("al editar, «Descartar cambios» vuelve a lo guardado sin salir", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    await user.type(name, "Otro nombre");
    expect(screen.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Solo lectura");
    expect(screen.getByRole("heading", { level: 1, name: "Solo lectura" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });

  // Tablero Rol-Base2 (260 y 269): en la compu, la tabla «Permiso» sola, sin cuentas; el editor siembra con lo que el rol
  // permite (un rol viejo sin «Ver roles» abre con él, sin cambios sin guardar), lo incluido va marcado y apagado con su
  // motivo, y lo que quien edita no puede dar, apagado con el suyo.
  it("V7C-fidelidad en la compu los permisos van en áreas plegables, con lo incluido y lo que no podés dar apagados con su motivo", async () => {
    const user = userEvent.setup();
    let body: unknown;
    const groups = [
      { area: "roles", name: "Roles", permissions: [
        { code: "roles.read", name: "Ver roles", description: "Los roles y sus permisos.", includes: [], grantable: true },
        { code: "roles.manage", name: "Administrar roles", description: "Crear, editar e inactivar roles.", includes: ["roles.read"], grantable: true },
      ] },
      { area: "settings", name: "Configuración", permissions: [
        { code: "settings.read", name: "Ver la configuración", description: "Consultarla.", includes: [], grantable: true },
        { code: "settings.manage", name: "Cambiar la configuración", description: "Editarla.", includes: ["settings.read"], grantable: false },
      ] },
    ];
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(groups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json({ ...role, permissions: ["roles.manage"] })),
      http.put("/api/roles/role-custom", async ({ request }) => { body = await request.json(); return HttpResponse.json({ version: 5 }); }),
    );
    renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const table = await screen.findByRole("table", { name: "Permisos" });
    expect(within(table).getByRole("columnheader", { name: "Permiso" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "Permisos" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Permisos" })).toContainElement(table);
    expect(screen.getByRole("button", { name: "Abrir o cerrar Roles" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Abrir o cerrar Configuración" })).toHaveAttribute("aria-expanded", "false");
    const read = screen.getByRole("checkbox", { name: "Ver roles" });
    expect(read).toBeChecked();
    expect(read).toHaveAttribute("aria-disabled", "true");
    expect(read).toHaveAccessibleDescription("Los roles y sus permisos. Lo incluye «Administrar roles».");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(screen.queryByText(/de 2/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Abrir o cerrar Configuración" }));
    expect(screen.getByRole("checkbox", { name: "Cambiar la configuración" })).toHaveAccessibleDescription("Editarla. No tenés este permiso.");
    expect(screen.getByRole("checkbox", { name: "Todos los permisos de Configuración" })).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("checkbox", { name: "Ver la configuración" }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    // Guarda lo que el rol permite: lo pedido más lo incluido.
    await waitFor(() => expect(body).toMatchObject({ permissions: ["roles.manage", "roles.read", "settings.read"], version: 4 }));
  });

  // Tablero Rol (v87 y v96): al crear, «Cancelar»; «Vale en» sin asterisco y «Descripción» a todo el ancho de la caja.
  it("al crear, la acción de salida es «Cancelar», «Vale en» no lleva asterisco y la descripción ocupa las dos columnas", async () => {
    server.use(http.get("/api/permissions", () => HttpResponse.json(permissionGroups)));
    renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    expect(await screen.findByRole("button", { name: "Cancelar" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Descartar cambios" })).not.toBeInTheDocument();
    const valeEn = screen.getByRole("button", { name: /^Vale en / });
    expect(valeEn).not.toHaveAttribute("aria-required");
    expect(document.querySelector(`label[for="${valeEn.id}"]`)).toHaveTextContent(/^Vale en$/);
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveAttribute("aria-required", "true");
    expect(screen.getByRole("textbox", { name: "Descripción" }).closest("[data-slot='role-description']")).toHaveClass("lg:col-span-2");
    // Tableros Rol (.o-vacio) y M-Rol (.ap-sin-vale): sin «Vale en», los permisos dicen qué falta, en gris claro de 13 y,
    // en el teléfono, de 14,5.
    expect(screen.getByText("Elegí dónde vale el rol para ver sus permisos.")).toHaveClass("text-[0.8125rem]", "text-[var(--t3)]", "max-md:text-[0.90625rem]", "max-md:text-[var(--t2)]");
    // Tablero Rol: la caja de «Descripción» crece con el texto y no tiene el tirador para cambiarle el tamaño.
    const description = screen.getByRole("textbox", { name: "Descripción" });
    expect(description).toHaveClass("resize-none");
    expect(description).not.toHaveClass("resize-y");
  });

  it("V7C-fidelidad en el teléfono el alcance va en la portada, con datos y permisos en tarjetas y botones fijos abajo", async () => {
    const restore = asPhone();
    try {
      server.use(
        http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
        http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
      );
      const { container } = renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

      await screen.findByRole("textbox", { name: "Nombre" });
      // Tablero M-Rol («Criterio · Formularios», A11): «Vale en» es el mismo desplegable, apagado.
      expect(screen.getByRole("button", { name: /^Vale en / })).toBeDisabled();
      expect(screen.getByRole("button", { name: /^Vale en / })).toHaveTextContent("Toda la organización");
      expect(await axe(container)).toHaveNoViolations();
      expect(screen.getByRole("heading", { level: 1, name: "Solo lectura" })).toBeVisible();
      const scope = screen.getByText("Vale en toda la organización · 0 usuarios lo tienen");
      expect(scope.closest('[data-slot="page-cover"]')).toBeVisible();
      expect(screen.getByRole("heading", { name: "Datos del rol" })).not.toHaveClass("sr-only");
      expect(screen.getByRole("region", { name: "Datos del rol" })).toContainElement(screen.getByRole("textbox", { name: "Nombre" }));
      expect(screen.getByRole("heading", { level: 2, name: "Permisos" })).toBeVisible();
      expect(within(screen.getByRole("table", { name: "Permisos" })).getByRole("columnheader", { name: "Permiso" })).toBeVisible();
      expect(screen.queryByText("1 de 2 elegidos")).not.toBeInTheDocument();
      const fixed = screen.getByRole("button", { name: "Guardar cambios" }).parentElement!;
      expect(fixed).toHaveAttribute("data-slot", "fixed-actions");
      expect(screen.getAllByRole("button", { name: "Descartar cambios" })).toHaveLength(1);
    } finally {
      restore();
    }
  });

  // «Criterio · Botones»: un botón no se apaga porque falta algo. Al tocarlo, cada dato que falta lo dice debajo, no se
  // manda nada, y el error se va al completarlo.
  // Límite de 10 s: escribe con user-event y corre axe; con toda la suite tarda unos 3 s.
  it("«Crear rol» no se apaga: sin datos, cada campo dice qué falta y no manda nada", async () => {
    const user = userEvent.setup();
    let posts = 0;
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.post("/api/roles", () => { posts++; return HttpResponse.json("role-x", { status: 201 }); }),
    );
    const { container } = renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    const create = (await screen.findAllByRole("button", { name: "Crear rol" }))[0];
    expect(create).toBeEnabled();
    await user.click(create);

    const name = screen.getByRole("textbox", { name: "Nombre" });
    expect(await screen.findByText("Escribí el nombre del rol.")).toBeVisible();
    expect(name).toHaveAccessibleDescription("Escribí el nombre del rol.");
    expect(screen.getByRole("button", { name: /^Vale en / })).toHaveAccessibleDescription("Elegí dónde vale el rol.");
    expect(screen.getByText("Elegí al menos un permiso.")).toBeVisible();
    // Tablero Rol (.w-cartel.o-prob, con 12 y 16 de margen): en la compu, el error de los permisos va en el cartel de
    // problema, de 44 con el ícono de 18.
    const permissionsError = screen.getByText("Elegí al menos un permiso.").closest("[role=alert]");
    expect(permissionsError).toHaveClass("min-h-11", "rounded-[0.625rem]", "mx-4", "my-3");
    expect(permissionsError?.querySelector("svg")).toHaveClass("size-4.5");
    expect(posts).toBe(0);
    expect(await axe(container)).toHaveNoViolations();

    await user.type(name, "Operaciones");
    expect(screen.queryByText("Escribí el nombre del rol.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));
    expect(screen.queryByText("Elegí dónde vale el rol.")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("checkbox", { name: "Todos los permisos de Roles" }));
    expect(screen.queryByText("Elegí al menos un permiso.")).not.toBeInTheDocument();
  }, 10_000);

  // Enmienda de las ADR 0012 y 0034: «Cada empresa» queda para la API; el editor no crea esos roles, aunque lo pida la URL.
  it("no ofrece «Cada empresa», aunque la URL lo pida", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
    );
    renderRouteWithProviders("/org/roles/nuevo?scope=AnyCompany", { as: "business-e6-admin" });

    const valeEn = await screen.findByRole("button", { name: /^Vale en / });
    expect(valeEn).toHaveTextContent("Elegí dónde vale");
    expect(screen.getByText("Elegí dónde vale el rol para ver sus permisos.")).toBeVisible();
    // accesibilidad.md: los desplegables se abren con el teclado. Las empresas pueden llegar después de abrirlo.
    valeEn.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("option", { name: "Delta S.A." }, { timeout: 3_000 });
    expect(screen.queryByRole("option", { name: /Cada empresa/ })).not.toBeInTheDocument();
  });

  // Tableros Rol y Avisos: la banda nunca dice «Cambios sin guardar» (base de la 12); al irse con cambios, «¿Salir sin
  // guardar?» con los textos de todas las fichas (useEditPage).
  it("con cambios no dice «Cambios sin guardar» y pregunta antes de salir", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(permissionGroups)),
      http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
    );
    const { router } = renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });

    const name = await screen.findByRole("textbox", { name: "Nombre" });
    const band = screen.getByRole("heading", { level: 1, name: "Solo lectura" }).parentElement!;
    expect(band).not.toHaveTextContent("Cambios sin guardar");
    await user.type(name, " y algo más");
    expect(band).not.toHaveTextContent("Cambios sin guardar");
    expect(band).toHaveTextContent("Vale en toda la organización · 0 usuarios lo tienen");

    await user.click(screen.getByRole("link", { name: "Volver a Roles y permisos" }));
    const leave = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    expect(leave).toHaveTextContent("Se pierde lo que cambiaste acá.");
    await user.click(within(leave).getByRole("button", { name: "Seguir editando" }));
    expect(name).toHaveValue("Solo lectura y algo más");
    expect(router.state.location.pathname).toBe("/org/roles/role-custom");
  });
});

// Rol-Propuesta y su M- (ADR 0068 §9): el editor con `?proposal=<id>` de una propuesta del asistente.
describe("RoleEditorPage con una propuesta del asistente", () => {
  const proposalPath = "/api/organization/assistant/proposals/p-1";
  type Value = { field: string; value: unknown; label?: string; doubt?: string };
  const similar = "Assistant.Action.Doubt.Similar";
  // «Administrar usuarios» incluye «Ver usuarios» (260).
  const groups = [
    { area: "users", name: "Usuarios", permissions: [
      { code: "users.read", name: "Ver usuarios", description: "La lista y la ficha.", includes: [], grantable: true },
      { code: "users.manage", name: "Administrar usuarios", description: "Editar y quitar.", includes: ["users.read"], grantable: true },
    ] },
    ...permissionGroups,
  ];
  const proposal = (action: string, values: Value[], overrides: Record<string, unknown> = {}) =>
    ({ id: "p-1", conversationId: "c-1", kind: "action", action, version: 1, state: "new", values, ...overrides });
  const newRole: Value[] = [
    { field: "name", value: "Coordinación" },
    { field: "description", value: "Coordina a las personas de cada equipo." },
    { field: "scope", value: "Organization", label: "Toda la organización" },
    { field: "permissions", value: { op: "add", id: "users.manage" }, label: "Administrar usuarios" },
    { field: "permissions", value: { op: "add", id: "roles.read" }, label: "Ver roles", doubt: similar },
  ];
  const editRole = (values: Value[], overrides: Record<string, unknown> = {}) =>
    proposal("roles.edit", values, { target: { id: role.id, label: role.name, version: 4 }, baseVersion: 4, ...overrides });
  // Suma «Ver usuarios», con duda, y quita «Ver roles».
  const usersForRoles: Value[] = [
    { field: "description", value: "Atiende a los clientes." },
    { field: "permissions", value: { op: "add", id: "users.read" }, label: "Ver usuarios", doubt: similar },
    { field: "permissions", value: { op: "remove", id: "roles.read" }, label: "Ver roles" },
  ];

  function proposalApi(read: Record<string, unknown>) {
    const writes = { reads: 0, created: [] as Array<{ key: string | null; body: unknown }>, put: [] as unknown[], applied: [] as unknown[], companyReads: 0 };
    server.use(
      http.get("/api/permissions", () => HttpResponse.json(groups)),
      http.get("/api/companies/paged", () => HttpResponse.json(companies)),
      http.get("/api/companies/:id", () => { writes.companyReads += 1; return HttpResponse.json(companies.items[0]); }),
      http.get(proposalPath, () => { writes.reads += 1; return HttpResponse.json(read); }),
      http.post(`${proposalPath}/attempts`, () => HttpResponse.json({ idempotencyKey: "key-of-the-proposal" })),
      http.post(`${proposalPath}/applied`, async ({ request }) => { writes.applied.push(await request.json()); return HttpResponse.json({ ...read, state: "applied" }); }),
      http.post("/api/roles", async ({ request }) => {
        writes.created.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
        return HttpResponse.json("role-created", { status: 201 });
      }),
      http.get("/api/roles/role-created", () => HttpResponse.json({ ...role, id: "role-created", name: "Coordinación" })),
      http.get("/api/roles/role-custom", () => HttpResponse.json(role)),
      http.put("/api/roles/role-custom", async ({ request }) => { writes.put.push(await request.json()); return HttpResponse.json({ version: 5 }); }),
    );
    return writes;
  }

  function changesTable() {
    const table = screen.getByRole("table", { name: "Lo que cambia" });
    return within(table).getAllByRole("row").map((row) => Array.from(row.children, (cell) => cell.textContent?.trim()));
  }

  it("crear carga lo propuesto sin guardar, con lo incluido apagado y «Revisá» en lo dudoso, y lo guarda con la clave de la propuesta", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(proposal("roles.create", newRole));
    const { container, router } = renderRouteWithProviders("/org/roles/nuevo?proposal=p-1", { as: "business-role-manager" });

    const mark = await screen.findByText("Propuesta del asistente");
    expect(screen.getByRole("heading", { level: 1, name: "Crear un rol" }).parentElement).toContainElement(mark);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Coordinación"));
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue("Coordina a las personas de cada equipo.");
    expect(screen.getByRole("button", { name: /^Vale en / })).toHaveTextContent("Toda la organización");
    const included = screen.getByRole("checkbox", { name: "Ver usuarios" });
    expect(included).toBeChecked();
    expect(included).toHaveAttribute("aria-disabled", "true");
    expect(included).toHaveAccessibleDescription("La lista y la ficha. Lo incluye «Administrar usuarios».");
    expect(within(screen.getByRole("checkbox", { name: "Ver roles" }).closest("tr")!).getByText("Revisá")).toBeVisible();
    expect(within(screen.getByRole("checkbox", { name: "Administrar usuarios" }).closest("tr")!).queryByText("Revisá")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getAllByRole("button", { name: "Crear rol" })[0]);

    await waitFor(() => expect(writes.created).toHaveLength(1));
    expect(writes.created[0]).toEqual({ key: "key-of-the-proposal", body: { name: "Coordinación", description: "Coordina a las personas de cada equipo.",
      scope: "Organization", companyId: null, permissions: ["roles.read", "users.manage", "users.read"] } });
    await waitFor(() => expect(writes.applied).toEqual([{}]));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org/roles/role-created"));
  }, 10_000);

  it("la empresa propuesta va en «Vale en» con el nombre de la propuesta y su «Revisá», sin buscarla por id", async () => {
    const writes = proposalApi(proposal("roles.create", [
      { field: "name", value: "Ventas Norte" },
      { field: "scope", value: "SpecificCompany", label: "Una empresa específica" },
      { field: "company", value: "company-9", label: "Delta Norte S.A.", doubt: similar },
      { field: "permissions", value: { op: "add", id: "company.members.read" }, label: "Ver miembros" },
    ]));
    renderRouteWithProviders("/org/roles/nuevo?proposal=p-1", { as: "business-e6-admin" });

    const valeEn = await screen.findByRole("button", { name: /^Vale en / });
    await waitFor(() => expect(valeEn).toHaveTextContent("Delta Norte S.A."));
    expect(valeEn).toHaveTextContent("Revisá");
    expect(valeEn).toHaveAccessibleDescription("Hay más de una opción parecida.");
    expect(screen.getByRole("checkbox", { name: "Ver miembros" })).toBeChecked();
    expect(writes.companyReads).toBe(0);
  });

  it("cambiar un rol muestra lo propuesto y «Lo que cambia», y «Guardar cambios» manda lo que se ve y marca la propuesta aplicada", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editRole(usersForRoles));
    renderRouteWithProviders("/org/roles/role-custom?proposal=p-1", { as: "business-role-manager" });

    const mark = await screen.findByText("Propuesta del asistente");
    expect(screen.getByRole("heading", { level: 1, name: "Solo lectura" }).parentElement).toContainElement(mark);
    expect(changesTable()).toEqual([["Se suma", "Se quita"], ["Ver usuariosRevisá", "Ver roles"]]);
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue("Atiende a los clientes.");
    expect(screen.getByRole("checkbox", { name: "Ver usuarios" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Ver roles" })).not.toBeChecked();
    expect(screen.queryByText(/cambió desde la propuesta/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(writes.applied).toEqual([{ version: 5 }]));
    expect(writes.put).toEqual([{ name: "Solo lectura", description: "Atiende a los clientes.", scope: "Organization", companyId: null, permissions: ["users.read"], version: 4 }]);
    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());
  });

  it.each([
    ["crear", "/org/roles/nuevo", proposal("roles.create", newRole)],
    ["cambiar", "/org/roles/role-custom", editRole(usersForRoles)],
  ])("al %s, «Volver al Asistente» pregunta antes de salir y «Seguir editando» conserva lo escrito", async (_case, path, read) => {
    const user = userEvent.setup();
    const writes = proposalApi(read);
    const { router } = renderRouteWithProviders(`${path}?proposal=p-1`, { as: "business-role-manager" });
    const back = await screen.findByRole("link", { name: "Volver al Asistente" });
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await user.type(name, " 2");
    const written = (name as HTMLInputElement).value;

    await user.click(back);
    await user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue(written);
    expect(router.state.location.pathname).toBe(path);

    await user.click(screen.getByRole("link", { name: "Volver al Asistente" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org"));
    expect([...writes.created, ...writes.put]).toEqual([]);
  }, 10_000);

  it("si el rol cambió desde la propuesta, lo avisa arriba y «Lo que cambia» va sobre lo de ahora", async () => {
    // La IA preparó la propuesta sobre la versión 3; ahora es la 4.
    proposalApi(editRole(usersForRoles, { baseVersion: 3 }));
    renderRouteWithProviders("/org/roles/role-custom?proposal=p-1", { as: "business-role-manager" });

    expect(await screen.findByText("El rol Solo lectura cambió desde la propuesta.")).toBeVisible();
    expect(changesTable()).toEqual([["Se suma", "Se quita"], ["Ver usuariosRevisá", "Ver roles"]]);
  });

  it("«Ver lo nuevo» tras un conflicto suelta la propuesta, y otro guardado no la da por aplicada", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editRole(usersForRoles));
    server.use(http.put("/api/roles/role-custom", () =>
      HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este rol." }, { status: 409 }), { once: true }));
    const { router } = renderRouteWithProviders("/org/roles/role-custom?proposal=p-1", { as: "business-role-manager" });

    await screen.findByText("Propuesta del asistente");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const seeNew = await screen.findByRole("button", { name: "Ver lo nuevo" });
    server.use(http.get("/api/roles/role-custom", () => HttpResponse.json({ ...role, name: "Nombre actualizado", version: 5 })));
    await user.click(seeNew);
    await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await waitFor(() => expect(name).toHaveValue("Nombre actualizado"));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());

    await user.type(name, " 2");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.put).toEqual([expect.objectContaining({ name: "Nombre actualizado 2", version: 5 })]));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(writes.applied).toEqual([]);
  });

  it("«Descartar cambios» vuelve a lo guardado y deja el editor de siempre", async () => {
    const user = userEvent.setup();
    proposalApi(editRole(usersForRoles));
    const { router } = renderRouteWithProviders("/org/roles/role-custom?proposal=p-1", { as: "business-role-manager" });

    await screen.findByText("Propuesta del asistente");
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));

    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
    expect(screen.getByRole("textbox", { name: "Descripción" })).toHaveValue(role.description);
    expect(screen.queryByRole("table", { name: "Lo que cambia" })).not.toBeInTheDocument();
  });

  it.each([
    ["un permiso de empresa en un rol de la organización", "/org/roles/nuevo?proposal=p-1",
      proposal("roles.create", [...newRole.slice(0, 3), { field: "permissions", value: { op: "add", id: "company.members.read" }, label: "Ver miembros" }])],
    ["«Cada empresa», que ya no se crea desde acá", "/org/roles/nuevo?proposal=p-1",
      proposal("roles.create", [{ field: "name", value: "Coordinación" }, { field: "scope", value: "AnyCompany", label: "Cada empresa" }])],
    ["una empresa sin «Una empresa específica»", "/org/roles/nuevo?proposal=p-1",
      proposal("roles.create", [...newRole.slice(0, 3), { field: "company", value: "company-1", label: "Delta S.A." }])],
    ["de otro rol", "/org/roles/role-custom?proposal=p-1", editRole(usersForRoles, { target: { id: "role-other", label: "Ventas", version: 2 } })],
  ])("si un valor no entra (%s), el editor es el de siempre", async (_case, path, read) => {
    const writes = proposalApi(read);
    renderRouteWithProviders(path, { as: "business-role-manager" });

    await screen.findByRole("textbox", { name: "Nombre" });
    await waitFor(() => expect(writes.reads).toBeGreaterThan(0));
    await screen.findByRole("table", { name: "Permisos" });
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Lo que cambia" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre" })).not.toHaveValue("Coordinación");
  });

  it("muestra las áreas Formularios y Respuestas, y marcar Diseñar o Publicar incluye Ver formularios (260)", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/permissions", () => HttpResponse.json([
        ...permissionGroups,
        {
          area: "forms",
          name: "Formularios",
          permissions: [
            { code: "forms.read", name: "Ver formularios", description: "Ver la lista y el diseño.", includes: [], grantable: true },
            { code: "forms.manage", name: "Diseñar formularios", description: "Crear y editar borradores.", includes: ["forms.read"], grantable: true },
            { code: "forms.publish", name: "Publicar formularios", description: "Publicar en WhatsApp.", includes: ["forms.read"], grantable: true },
          ],
        },
        {
          area: "formrecords",
          name: "Respuestas",
          permissions: [
            { code: "formrecords.create", name: "Completar formularios", description: "Responder formularios de empleados.", includes: [], grantable: true },
            { code: "formrecords.read", name: "Ver respuestas", description: "Ver respuestas recibidas.", includes: [], grantable: true },
          ],
        },
      ])),
    );

    renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });

    await screen.findByRole("textbox", { name: "Nombre" });
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));

    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Formularios" }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Respuestas" }));
    expect(screen.getByRole("checkbox", { name: "Completar formularios" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Ver respuestas" })).toBeVisible();

    await user.click(screen.getByRole("checkbox", { name: "Publicar formularios" }));
    const readForms = screen.getByRole("checkbox", { name: "Ver formularios" });
    expect(readForms).toBeChecked();
    expect(readForms).toHaveAttribute("aria-disabled", "true");
  });
});
