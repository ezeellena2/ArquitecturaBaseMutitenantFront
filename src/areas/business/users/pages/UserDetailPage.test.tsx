import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { currentUsers } from "@/test/mocks/currentUsers";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n, changeCulture } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";
import { userQueryKey, usersQueryKey } from "../api/users";
import { asPhone, cardData } from "@/test/utils/phone";

const ownerRole = { id: "role-owner", name: "Dueño", isSystemRole: true, scope: "Organization" as const, companyId: null };
const member = {
  memberId: "member-1", userId: "user-1" as string | null, displayName: "Lucía Fernández", email: "lucia@example.com",
  state: "Active" as const, hasManagedEmail: false, roles: [ownerRole],
  companies: [] as Array<{ companyId: string; companyName: string; status: "Active" | "Inactive"; roles: typeof ownerRole[] }>,
  invitationId: null as string | null, invitationIssuedAtUtc: null as string | null, invitationExpiresAtUtc: null as string | null,
  version: 2, createdAtUtc: "2026-09-27T12:00:00Z", deletionScheduledForUtc: null as string | null,
};
const company = {
  id: "company-delta", name: "Delta S.A.", taxId: null, timeZoneId: "America/Argentina/Buenos_Aires",
  status: "Active" as const, memberCount: 1, version: 3, createdAtUtc: "2026-09-27T12:00:00Z",
};
const role = (id: string, name: string, scope: "Organization" | "AnyCompany" | "SpecificCompany") => ({
  id, name, isSystemRole: false, scope, companyId: scope === "SpecificCompany" ? company.id : null, description: null,
  userCount: 0, permissions: [], version: 1, createdAtUtc: "2026-09-27T12:00:00Z",
});
const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 100, totalCount: items.length, totalPages: 1, hasPrevious: false, hasNext: false });

function api(user: typeof member, writes: { put?: unknown[]; deleted?: string[] } = {}) {
  server.use(
    http.get("/api/users/member-1", () => HttpResponse.json(user)),
    http.get("/api/roles/paged", ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.get("scope") === "Organization"
      ? [{ ...role("role-owner", "Dueño", "Organization"), isSystemRole: true }, { ...role("role-support", "Soporte", "Organization"), description: "Atiende las consultas." }]
      : [{ ...role("role-company-manager", "Administrador", "AnyCompany"), description: "Administra la empresa: sus miembros y sus roles." }]))),
    http.get("/api/companies/paged", () => HttpResponse.json(page([company]))),
    http.put("/api/users/member-1", async ({ request }) => { writes.put?.push(await request.json()); return HttpResponse.json({ version: 3 }); }),
    http.delete("/api/users/member-1", ({ request }) => { writes.deleted?.push(new URL(request.url).search); return new HttpResponse(null, { status: 204 }); }),
    http.delete("/api/users/invitations/inv-1", () => { writes.deleted?.push("invitation"); return new HttpResponse(null, { status: 204 }); }),
  );
}

// En jsdom, después de cerrar un diálogo, Radix a veces ignora el clic del puntero (en Chrome abre igual):
// los menús y desplegables se abren con foco y Enter, como en Page.test y RowActions.test.
async function open(user: ReturnType<typeof userEvent.setup>, element: HTMLElement) {
  element.focus();
  await user.keyboard("{Enter}");
}

function subline(name: string) {
  return screen.getByRole("heading", { level: 1, name }).parentElement!.querySelector("[data-slot='page-subline']")!;
}

// La ficha de Lucía con un 409 de concurrencia al guardar sus empresas. Cuenta las lecturas de la ficha.
function conflictOnCompanies() {
  const reads = { user: 0 };
  api(member);
  server.use(
    http.get("/api/users/member-1", () => { reads.user += 1; return HttpResponse.json(member); }),
    http.put("/api/users/member-1", () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto",
      detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar." }, { status: 409 })),
  );
  return reads;
}

// Como el back (concurrencia.md): guarda solo con la versión vigente, si no responde 409, y cada escritura sube la
// versión y deja las empresas que llegaron. `current` es lo que tiene el servidor: la prueba lo cambia para simular a
// otra persona. `writes` junta lo que llegó.
// Como el back (concurrencia.md): guarda solo con la versión vigente, si no responde 409, sube la versión y responde la
// nueva. `afterWrite` simula a otra persona que guarda justo después (la relectura ya trae su cambio).
function versionedApi(initial: typeof member) {
  const backend = { current: initial, afterWrite: undefined as (() => void) | undefined,
    writes: [] as Array<{ version: number; roleIds: string[]; companies: Array<{ companyId: string; roleIds: string[] }> }> };
  api(initial);
  server.use(
    http.get("/api/users/member-1", () => HttpResponse.json(backend.current)),
    http.get("/api/roles/paged", ({ request }) => HttpResponse.json(page(new URL(request.url).searchParams.get("scope") === "Organization"
      ? [{ ...role("role-owner", "Dueño", "Organization"), isSystemRole: true }, role("role-support", "Soporte", "Organization")]
      : [role("role-company-manager", "Administrador", "AnyCompany"), role("role-seller", "Vendedor", "AnyCompany")]))),
    http.put("/api/users/member-1", async ({ request }) => {
      const body = await request.json() as (typeof backend.writes)[number];
      backend.writes.push(body);
      if (body.version !== backend.current.version) return HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto",
        detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar." }, { status: 409 });
      backend.current = { ...backend.current, version: backend.current.version + 1, companies: body.companies.map((assignment) => ({
        companyId: assignment.companyId, companyName: company.name, status: "Active" as const, roles: [] })) };
      const saved = backend.current.version;
      backend.afterWrite?.();
      return HttpResponse.json({ version: saved });
    }),
  );
  return backend;
}

async function addCompanyWithConflict(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Agregar empresa" }));
  const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
  await open(user, within(dialog).getByRole("button", { name: /^Empresa( |$)/ }));
  await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
  await user.click(within(dialog).getByRole("button", { name: "Agregar" }));
  await within(dialog).findByRole("alert");
  return dialog;
}

// La ruta carga la pantalla con lazyPage: se importa antes de las pruebas para que la primera no pague, dentro de su
// límite, la carga del módulo, que con la máquina cargada la pasaba de 5 s.
beforeAll(async () => { await import("./UserDetailPage"); });

beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

describe("UserDetailPage (tablero Usuario)", () => {
  it("vuelve desde la ficha al miembro de la empresa original con sus filtros", async () => {
    api(member);
    const me = currentUsers["business-e6-admin"];
    const path = "/org/empresas/company-delta";
    const state = { listOrigin: { path, search: "?state=Active&sort=displayName", id: member.memberId,
      account: me.id, organization: me.activeTenantId, access: me.access } };
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin", state });
    expect(await screen.findByRole("link", { name: "Volver a Miembros" })).toHaveAttribute("href", path + state.listOrigin.search);
  });

  it("U30 · cierra Agregar empresa si pierde la administración", async () => {
    api(member);
    const user = userEvent.setup();
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Agregar empresa" }));
    await screen.findByRole("dialog", { name: "Agregar empresa" });
    const organization = ["users.read", "users.invite"];
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...currentUsers["business-e6-admin"],
      permissions: organization, effectivePermissions: { organization, companies: {}, platform: [] } }); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("U12 · un 404 al releer retira los datos privados y las acciones anteriores", async () => {
    api(member);
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("region", { name: "Empresas" });
    server.use(http.get("/api/users/member-1", () => HttpResponse.json(
      { status: 404, code: "Tenancy.Member.NotFound", title: "No encontrado" }, { status: 404 })));
    await act(async () => { await queryClient.invalidateQueries({ queryKey: userQueryKey(member.memberId) }); });
    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Empresas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
  });

  it("U29 · cambiar el identificador de invitación conserva el borrador e invalida la lista", async () => {
    const invitation = { ...member, userId: null, state: "Invited" as never, invitationId: "inv-1" };
    api(invitation);
    server.use(http.post("/api/users/invitations/inv-1/resend", () => {
      invitation.invitationId = "inv-2";
      return HttpResponse.json("inv-2");
    }));
    const user = userEvent.setup();
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    const list = usersQueryKey({ page: 1, pageSize: 10 });
    queryClient.setQueryData(list, { items: [invitation] });
    await open(user, await screen.findByRole("button", { name: /Roles de la organización/ }));
    await user.click(await screen.findByRole("option", { name: /Soporte/ }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Reenviar invitación" }));
    await waitFor(() => expect(queryClient.getQueryData(userQueryKey(member.memberId))).toMatchObject({ invitationId: "inv-2" }));
    expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });

  it("U30 · perder invite cierra la confirmación y conserva la consulta", async () => {
    const user = userEvent.setup();
    const deleted: string[] = [];
    api({ ...member, state: "Invited" as never, userId: null, invitationId: "inv-1" }, { deleted });
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("region", { name: "Invitación" });
    await open(user, screen.getByRole("button", { name: "Más acciones" }));
    await user.click(await screen.findByRole("menuitem", { name: "Revocar invitación" }));
    await screen.findByRole("dialog");
    const organization = ["users.read", "users.manage"];
    act(() => { queryClient.setQueryData(currentUserQueryKey, { ...currentUsers["business-e6-admin"],
      permissions: organization, effectivePermissions: { organization, companies: {}, platform: [] } }); });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Reenviar invitación" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Invitación" })).toBeVisible();
    expect(deleted).toEqual([]);
  });

  it("U13 · una invitación sin identificador y con solo lectura no consulta opciones de edición", async () => {
    api({ ...member, userId: null, state: "Invited" as never, invitationId: null });
    const requested: string[] = [];
    server.use(http.get(/\/api\/(roles|companies)\/paged/, ({ request }) => {
      requested.push(new URL(request.url).pathname);
      return HttpResponse.json(page([]));
    }));
    const organization = ["users.read"];
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin",
      me: { ...currentUsers["business-e6-admin"], permissions: organization, effectivePermissions: { organization, platform: [], companies: {} } } });
    await screen.findByRole("region", { name: "Invitación" });
    expect(screen.queryByRole("button", { name: /Más acciones|Reenviar invitación|Guardar cambios|Agregar empresa/ })).not.toBeInTheDocument();
    expect(requested).toEqual([]);
  });

  it("U30 · una invitación sin identificador no ofrece reenviar ni revocar aunque se pueda invitar", async () => {
    api({ ...member, userId: null, state: "Expired" as never, invitationId: null });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("region", { name: "Invitación" });
    expect(screen.queryByRole("button", { name: /Más acciones|Reenviar invitación/ })).not.toBeInTheDocument();
  });

  it.each([[true, false], [false, true], [false, false], [true, true]])("U30 · invitar %s, administrar %s", async (invite, manage) => {
    const user = userEvent.setup();
    const organization = ["users.read", ...(invite ? ["users.invite"] : []), ...(manage ? ["users.manage"] : [])];
    const me = { ...currentUsers["business-e6-admin"], permissions: organization, effectivePermissions: { organization, companies: {}, platform: [] } };
    const invitation = { ...member, userId: null, state: "Invited" as never, invitationId: "inv-1" };
    api(invitation);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin", me });
    await screen.findByRole("region", { name: "Invitación" });
    expect(Boolean(screen.queryByRole("button", { name: "Reenviar invitación" }))).toBe(invite);
    const more = screen.queryByRole("button", { name: "Más acciones" });
    expect(Boolean(more)).toBe(invite);
    if (invite && more) {
      await open(user, more);
      expect(await screen.findByRole("menuitem", { name: "Revocar invitación" })).toBeVisible();
    }
  });

  // Tablero M-Usuario: en el teléfono el correo va en la banda de identidad; el estado y los roles son filas con › que abren
  // una hoja para elegir, y las empresas, una tarjeta con «Agregar empresa» en texto.
  it("en el teléfono el estado y los roles se eligen en una hoja", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      api({ ...member, roles: [] });
      renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

      const bar = (await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" })).closest("header")!;
      expect(bar).toHaveTextContent("Empresa A");
      expect(document.querySelector("[data-slot=page-cover]")).toHaveTextContent("lucia@example.com");
      const access = screen.getByRole("region", { name: "Acceso a la organización" });
      const rolesRow = await within(access).findByRole("button", { name: /Roles de la organización/ });
      expect(rolesRow).toHaveTextContent("Ninguno");

      // Tablero M-Usuario (v99, «Elegir el estado»): cada estado en una fila, sin descripción; el elegido va en verde
      // y con tilde, sin el círculo de la opción, y elegir otro cierra la hoja.
      await user.click(within(access).getByRole("button", { name: /Estado/ }));
      const stateSheet = await screen.findByRole("dialog", { name: "Estado" });
      const active = within(stateSheet).getByRole("radio", { name: "Activo" });
      expect(active).toBeChecked();
      expect(active).toHaveClass("sr-only");
      expect(active.closest("label")).toHaveClass("min-h-13", "text-[1rem]", "font-medium", "text-[var(--marca-tx)]");
      expect(active.closest("label")!.querySelector("[data-slot='tilde']")).not.toBeNull();
      expect(within(stateSheet).getByRole("radio", { name: "De baja" }).closest("label")!.querySelector("[data-slot='tilde']")).toBeNull();
      expect(stateSheet).not.toHaveTextContent("Entra a la organización");
      await user.click(within(stateSheet).getByRole("radio", { name: "De baja" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(within(access).getByRole("button", { name: /Estado/ })).toHaveTextContent("De baja");
      // La barra nunca dice «Cambios sin guardar» (base de la 12): sigue con la organización.
      expect(bar).not.toHaveTextContent("Cambios sin guardar");
      expect(bar).toHaveTextContent("Empresa A");
      expect(document.querySelector("[data-slot=page-cover]")).toHaveTextContent("lucia@example.com");

      // M-Usuario-Base2 («Elegir los roles»): la fila abre la pieza a pantalla completa, sin «Todos», y «Listo (N)» aplica
      // lo marcado (F11). Lo elegido queda en la ficha hasta guardar.
      await user.click(rolesRow);
      const rolesSheet = await screen.findByRole("dialog", { name: "Roles de la organización" });
      expect(within(rolesSheet).queryByRole("option", { name: /^Todos/u })).not.toBeInTheDocument();
      const support = within(rolesSheet).getByRole("option", { name: /^Soporte/u });
      await user.click(support);
      expect(support).toHaveAttribute("aria-selected", "true");
      await user.click(within(rolesSheet).getByRole("button", { name: "Listo (1)" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(rolesRow).toHaveTextContent("Soporte");
      expect(bar).not.toHaveTextContent("Cambios sin guardar");
      expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();

      const companies = screen.getByRole("region", { name: "Empresas" });
      expect(within(companies).getByRole("button", { name: "Agregar empresa" })).toHaveClass("text-[var(--marca-tx)]");
      expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    } finally {
      restore();
    }
  // Límite de 10 s: es la primera prueba del archivo y recorre las dos hojas del teléfono; con la máquina cargada pasaba
  // los 5 s.
  }, 10_000);

  it("muestra el estado en la banda, el ⋮ y «Guardar cambios» apagado sin cambios", async () => {
    api(member);
    const { container } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" })).toBeVisible();
    await waitFor(() => expect(subline("Lucía Fernández")).toHaveTextContent(/^Activo·lucia@example\.com · desde el 27\/09\/2026$/));
    expect(screen.getByRole("button", { name: "Más acciones" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Descartar cambios" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Dar de baja" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar de la organización" })).not.toBeInTheDocument();
    const access = screen.getByRole("region", { name: "Acceso a la organización" });
    expect(within(access).getByRole("button", { name: /^Estado( |$)/ })).toHaveTextContent("Activo");
    expect(within(access).getByRole("button", { name: /^Roles de la organización( |$)/ })).toBeVisible();
    expect(within(access).getByRole("checkbox", { name: "Todos" })).not.toBeChecked();
    expect(within(access).queryByText("lucia@example.com")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  // Límite de 10 s: revisa con axe la ficha entera, que con la máquina cargada pasaba los 5 s.
  }, 10_000);

  // Tablero Usuario (el desplegable de roles abierto): cada rol con su casilla y, debajo, su descripción; también los
  // roles de una empresa en «Agregar empresa».
  it("el desplegable de roles de la compu muestra la descripción de cada rol", async () => {
    const user = userEvent.setup();
    api(member);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, await screen.findByRole("button", { name: /^Roles de la organización( |$)/ }));
    expect(await screen.findByRole("option", { name: "Soporte" })).toHaveAccessibleDescription("Atiende las consultas.");
    expect(screen.getByRole("option", { name: "Dueño" })).not.toHaveAccessibleDescription();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Agregar empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
    await open(user, within(dialog).getByRole("button", { name: /^Empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    await open(user, within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ }));
    expect(await screen.findByRole("option", { name: "Administrador" })).toHaveAccessibleDescription("Administra la empresa: sus miembros y sus roles.");
  });

  it("las migas siguen el camino hasta la persona", async () => {
    api(member);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    await waitFor(() => expect(screen.getByRole("navigation", { name: "Migas de pan" })).toHaveTextContent("Inicio/Gestión de usuarios/Usuarios/Lucía Fernández"));
  });

  // errores.md: un 404 en una ficha (también un id de otra organización) es «No encontramos esta página», como Error-Org.
  it("si la persona no existe, dice que no encontramos la página y lleva al inicio", async () => {
    api(member);
    server.use(http.get("/api/users/member-1", () => HttpResponse.json(
      { status: 404, code: "Tenancy.Member.NotFound", title: "No encontrado", detail: "No encontramos a esa persona." }, { status: 404 })));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  // «Criterio · Avisos» (Pantalla de error): si la ficha no carga, no se puede mostrar nada; «Reintentar» la vuelve a pedir.
  it("si la ficha no carga, dice que no se pudo abrir y «Reintentar» la vuelve a pedir", async () => {
    const user = userEvent.setup();
    api(member);
    let fail = true;
    server.use(http.get("/api/users/member-1", () => fail
      ? HttpResponse.json({ status: 500, title: "Error", traceId: "00-abc-01" }, { status: 500 })
      : HttpResponse.json(member)));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { name: "No pudimos abrir esta pantalla" })).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" })).toBeVisible();
  });

  it("deshabilita desde Estado: confirma y guarda estado y roles en un solo pedido", async () => {
    const user = userEvent.setup();
    const put: unknown[] = [];
    api(member, { put });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Estado( |$)/ }));
    await user.click(await screen.findByRole("option", { name: /De baja/ }));
    expect(subline("Lucía Fernández")).toHaveTextContent(/^De baja·lucia@example\.com/);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const dialog = await screen.findByRole("dialog", { name: "¿Dar de baja a Lucía Fernández?" });
    expect(dialog).toHaveTextContent("Deja de entrar a Empresa A y a sus empresas. Su cuenta y su perfil personal siguen funcionando.");
    expect(dialog).not.toHaveTextContent("no se puede recuperar");
    await user.click(within(dialog).getByRole("button", { name: "Dar de baja y guardar" }));
    await waitFor(() => expect(put).toEqual([{ isActive: false, roleIds: ["role-owner"], companies: [], version: 2 }]));
    expect(await screen.findByText("Guardamos los cambios de Lucía Fernández.")).toBeVisible();
  });

  it("«Descartar cambios» vuelve a lo guardado", async () => {
    const user = userEvent.setup();
    api(member);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Estado( |$)/ }));
    await user.click(await screen.findByRole("option", { name: /De baja/ }));
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(screen.getByRole("button", { name: /^Estado( |$)/ })).toHaveTextContent("Activo");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });

  it("quita de la organización desde el ⋮, con el aviso de sus correos administrados", async () => {
    const user = userEvent.setup();
    const deleted: string[] = [];
    api({ ...member, hasManagedEmail: true, email: "lucia@delta.ejemplo.com" }, { deleted });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: "Más acciones" }));
    await user.click(await screen.findByRole("menuitem", { name: "Quitar de la organización" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Quitar a Lucía Fernández de Empresa A?" });
    expect(dialog).toHaveTextContent("Deja de entrar a Empresa A y a sus empresas, y pierde sus roles. También se borra lo que tenía guardado en privado en la organización, como sus conversaciones, y no se puede recuperar. Sus correos de delta.ejemplo.com dejan de servirle para ingresar; se lo avisamos por sus otros métodos de ingreso. Su cuenta y su perfil personal siguen funcionando.");
    // De quién se trata, en su ficha, y qué pierde, en el aviso. Sin propuesta no hay a qué Asistente volver.
    expect(cardData(dialog)).toEqual([["Organización", "Empresa A"], ["Usuario", "Lucía Fernández"]]);
    expect(within(dialog).getByRole("status")).toHaveTextContent(/^Deja de entrar a Empresa A/);
    expect(dialog).toHaveAccessibleDescription(/^Deja de entrar a Empresa A/);
    expect(within(dialog).queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
    expect(await axe(dialog)).toHaveNoViolations();
    await user.click(within(dialog).getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(deleted).toEqual(["?version=2"]));
    expect(await screen.findByText("Quitamos a Lucía Fernández de Empresa A.")).toBeVisible();
  });

  it("invitación: estado fijo, vencimiento en la banda, «Reenviar invitación» en su caja y ⋮ con Revocar", async () => {
    const user = userEvent.setup();
    const deleted: string[] = [];
    api({ ...member, userId: null, displayName: "", email: "sofia@example.com", state: "Invited" as never,
      roles: [], invitationId: "inv-1", invitationIssuedAtUtc: "2026-09-25T12:00:00Z", invitationExpiresAtUtc: "2026-10-02T12:00:00Z" }, { deleted });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    expect(await screen.findByRole("heading", { level: 1, name: "sofia@example.com" })).toBeVisible();
    await waitFor(() => expect(subline("sofia@example.com")).toHaveTextContent(/^Invitación pendiente·sofia@example\.com · vence el 02\/10\/2026$/));
    // 175 y 190: el estado se dice una vez, en la banda; sin el campo gris «Estado», que no se podía cambiar.
    const access = screen.getByRole("region", { name: "Acceso a la organización" });
    expect(within(access).queryByRole("button", { name: /^Estado( |$)/ })).not.toBeInTheDocument();
    expect(within(access).queryByText("Estado")).not.toBeInTheDocument();
    expect(within(access).queryByText("Invitación pendiente")).not.toBeInTheDocument();

    // Usuario-Base2: reenviar va a la vista, en el encabezado de la caja «Invitación»; el ⋮ queda con revocarla.
    expect(within(screen.getByRole("region", { name: "Invitación" })).getByRole("button", { name: "Reenviar invitación" })).toBeVisible();
    await open(user, screen.getByRole("button", { name: "Más acciones" }));
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Revocar invitación"]);
    await user.click(screen.getByRole("menuitem", { name: "Revocar invitación" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Revocar la invitación a sofia@example.com?" });
    expect(dialog).toHaveTextContent("El enlace deja de funcionar. Podés volver a invitarla cuando quieras.");
    await user.click(within(dialog).getByRole("button", { name: "Revocar" }));
    await waitFor(() => expect(deleted).toEqual(["invitation"]));
    expect(await screen.findByText("Revocamos la invitación a sofia@example.com.")).toBeVisible();
  });

  // M-Usuario-Base2: en el teléfono, debajo del título de una invitación va su estado y cuándo vence, sin repetir el
  // contacto, que ya es el título (la galería mostraba «011 15-5555-8812» dos veces).
  it("en el teléfono, una invitación dice su estado y su vencimiento debajo del título, sin repetir el contacto", async () => {
    const restore = asPhone();
    try {
      api({ ...member, userId: null, displayName: "", email: "sofia@example.com", state: "Invited" as never,
        roles: [], invitationId: "inv-1", invitationIssuedAtUtc: "2026-09-25T12:00:00Z", invitationExpiresAtUtc: "2026-10-02T12:00:00Z" });
      renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
      const bar = (await screen.findByRole("heading", { level: 1, name: "sofia@example.com" })).closest("header")!;
      expect(bar).toHaveTextContent("Empresa A");
      await waitFor(() => expect(screen.getByText("Invitación pendiente").closest("[data-slot=page-cover]")).toHaveTextContent("vence el 02/10/2026"));
      expect(bar.textContent?.match(/sofia@example\.com/g)).toHaveLength(1);
    } finally {
      restore();
    }
  });

  // Tablero Usuario-Base2 (0066 §4): la caja «Invitación», primera en el cuerpo, dice por dónde salió, a quién, hasta cuándo
  // vale y su entrega, con el porqué en la (i). Si quedó «Sin confirmar», reenviar pide revisar con la persona antes; con
  // «Reenviar» sale y la confirmación espera la respuesta.
  it("tablero Usuario-Base2: la caja «Invitación» con su entrega, y reenviar una sin confirmar pide revisar antes", async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    let release: (() => void) | undefined;
    api({ ...member, userId: null, displayName: "Sofía Herrera", email: "sofia@example.com", state: "Invited" as never, roles: [], invitationId: "inv-1",
      invitationIssuedAtUtc: "2026-09-25T12:00:00Z", invitationExpiresAtUtc: "2026-10-02T21:00:00Z", invitationDelivery: "Uncertain" } as typeof member);
    server.use(http.post("/api/users/invitations/inv-1/resend", async () => {
      sent.push("inv-1");
      await new Promise<void>((resolve) => { release = resolve; });
      return HttpResponse.json("inv-2");
    }));
    const { container } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    const box = await screen.findByRole("region", { name: "Invitación" });
    expect(screen.getAllByRole("region")[0]).toBe(box);
    expect([...box.querySelectorAll("dt")].map((term) => term.textContent)).toEqual(["Por", "Correo", "Vence", "Entrega"]);
    // El porqué de la (i) va escondido junto a ella, como su descripción: la entrega empieza con su palabra.
    const values = [...box.querySelectorAll("dd")].map((value) => value.textContent);
    expect(values.slice(0, 3)).toEqual(["Correo", "sofia@example.com", "02/10/2026, 18:00"]);
    expect(values[3]).toMatch(/^Sin confirmar/);
    expect(within(box).getByText("No sabemos si le llegó. Consultá con la persona antes de reenviar.")).toBeVisible();
    expect(within(box).getByRole("button", { name: "Más información sobre Sin confirmar" }))
      .toHaveAccessibleDescription("No sabemos si llegó: el servidor de correo no confirmó el envío. Revisá con la persona antes de reenviarla.");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(within(box).getByRole("button", { name: "Reenviar invitación" }));
    let dialog = await screen.findByRole("dialog", { name: "¿Reenviar la invitación a Sofía Herrera?" });
    expect(dialog).toHaveTextContent("No sabemos si le llegó la anterior: el servidor de correo no confirmó el envío. Revisá con Sofía Herrera antes de reenviarla, así no le llegan dos.");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([]);

    await user.click(within(box).getByRole("button", { name: "Reenviar invitación" }));
    dialog = await screen.findByRole("dialog", { name: "¿Reenviar la invitación a Sofía Herrera?" });
    await user.click(within(dialog).getByRole("button", { name: "Reenviar" }));
    await waitFor(() => expect(sent).toEqual(["inv-1"]));
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    release?.();
    expect(await screen.findByText("Reenviamos la invitación a sofia@example.com.")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  // M-Usuario-Base2: en el teléfono, el grupo «Invitación» con «Reenviar invitación» en su título y cada dato con su nombre;
  // una enviada reenvía directo, sin confirmación.
  it("tablero M-Usuario-Base2: el grupo «Invitación» por WhatsApp, y una enviada se reenvía directo", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      const sent: string[] = [];
      api({ ...member, userId: null, displayName: "", email: null, phone: "+5493515550200", state: "Invited" as never, roles: [], invitationId: "inv-1",
        invitationIssuedAtUtc: "2026-09-25T12:00:00Z", invitationExpiresAtUtc: "2026-10-20T21:00:00Z", invitationDelivery: "Failed" } as unknown as typeof member);
      server.use(http.post("/api/users/invitations/inv-1/resend", () => { sent.push("inv-1"); return HttpResponse.json("inv-2"); }));
      renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

      const box = await screen.findByRole("region", { name: "Invitación" });
      const rows = [...box.querySelectorAll("dt")].map((dt, index) => `${dt.textContent ?? ""}${box.querySelectorAll("dd")[index]?.textContent ?? ""}`);
      expect(rows[0]).toBe("PorWhatsApp");
      expect(rows[1]).toMatch(/^Teléfono.*555-0200$/);
      expect(rows[2]).toBe("Vence20/10/2026, 18:00");
      expect(rows[3]).toMatch(/^EntregaNo se pudo enviar/);
      expect(within(box).getByRole("button", { name: "Más información sobre No se pudo enviar" }))
        .toHaveAccessibleDescription("WhatsApp no pudo entregarla a ese número.");
      await user.click(within(box).getByRole("button", { name: "Reenviar invitación" }));
      await waitFor(() => expect(sent).toEqual(["inv-1"]));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  // Tablero Usuario (175): sin cartel; la banda dice el estado una vez y cuándo se borra va en la frase de su (i).
  it("baja pedida: la fecha en la (i) del estado, «Quitar de la organización» a la vista y nada editable", async () => {
    api({ ...member, state: "PendingDeletion" as never, deletionScheduledForUtc: "2026-10-27T15:00:00Z",
      companies: [{ companyId: company.id, companyName: company.name, status: "Active", roles: [] }] });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    const why = await screen.findByRole("img", { name: "Pidió borrar su cuenta. Se borra el 27/10/2026." });
    expect(why).toHaveAttribute("tabindex", "0");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Acceso a la organización" })).queryByText("Estado")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar de la organización" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Descartar cambios" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Más acciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Roles de la organización( |$)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agregar empresa" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acciones de Delta S.A." })).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Quitar de la organización" }));
    expect(await screen.findByRole("dialog", { name: /¿Quitar a Lucía/ })).toHaveAccessibleDescription(/como sus conversaciones, y no se puede recuperar/);
  });

  // «Criterio · Botones» y tablero Usuario (v104): «Sumar» nunca se apaga; sin empresa, el campo queda en rojo con
  // «Elegí una empresa.» y se limpia al elegir una.
  // 211: con todas las empresas asignadas, «Agregar empresa» queda apagado y dice por qué, sobre el mismo botón; se alcanza
  // con el teclado y no abre el diálogo. El clic o el toque muestran el motivo encima, igual en el teléfono.
  it.each([false, true])("con todas las empresas, «Agregar empresa» se apaga con su motivo (teléfono: %s)", async (onPhone) => {
    const restore = onPhone ? asPhone() : () => {};
    try {
      const user = userEvent.setup();
      api({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active", roles: [] }] });
      renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
      const companies = await screen.findByRole("region", { name: "Empresas" });
      const add = within(companies).getByRole("button", { name: "Agregar empresa" });
      await waitFor(() => expect(add).toHaveAttribute("aria-disabled", "true"));
      expect(add).not.toBeDisabled();
      expect(add).toHaveAccessibleDescription("Ya tiene acceso a todas las empresas.");
      await user.click(add);
      expect(screen.queryByRole("dialog", { name: "Agregar empresa" })).not.toBeInTheDocument();
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Ya tiene acceso a todas las empresas.");
      expect(screen.queryByText("Ya tiene acceso a todas las empresas.", { selector: "[data-sonner-toast] *" })).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });
  it("«Sumar» sin empresa marca el campo con «Elegí una empresa.» y se limpia al elegir una", async () => {
    const user = userEvent.setup();
    const writes = { put: [] as unknown[] };
    api(member, writes);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

    await user.click(await screen.findByRole("button", { name: "Agregar empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
    const add = within(dialog).getByRole("button", { name: "Agregar" });
    expect(add).toBeEnabled();
    await user.click(add);

    const company = within(dialog).getByRole("button", { name: /^Empresa( |$)/ });
    expect(company).toHaveAttribute("aria-invalid", "true");
    expect(company).toHaveAccessibleDescription("Elegí una empresa.");
    expect(writes.put).toHaveLength(0);

    await open(user, company);
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    expect(within(dialog).queryByText("Elegí una empresa.")).not.toBeInTheDocument();
    expect(company).not.toHaveAttribute("aria-invalid");
  });

  it("suma una empresa desde el diálogo y la guarda al momento", async () => {
    const user = userEvent.setup();
    const put: unknown[] = [];
    api(member, { put });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    expect(screen.getByText("No está en ninguna empresa.")).toBeVisible();

    await user.click(await screen.findByRole("button", { name: "Agregar empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
    // Tablero Usuario (v100): «Empresa» es obligatoria, con asterisco; «Roles en la empresa» es opcional, sin asterisco,
    // y aparece al elegir la empresa. El cuerpo es el de los diálogos (en el teléfono, el de la hoja de M-Usuario-Empresa).
    const labels = () => [...dialog.querySelectorAll("label")].map((label) => label.textContent);
    const companyField = within(dialog).getByRole("button", { name: /^Empresa( |$)/ });
    expect(labels()).toContain("Empresa *");
    expect(companyField.closest("[data-slot='dialog-body']")).not.toBeNull();
    expect(within(dialog).queryByRole("button", { name: /^Roles en la empresa( |$)/ })).not.toBeInTheDocument();
    await open(user, companyField);
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    expect(within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ })).toBeVisible();
    expect(labels()).toContain("Roles en la empresa");
    await open(user, within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Administrador" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: "Agregar" }));

    await waitFor(() => expect(put).toEqual([{ roleIds: ["role-owner"], companies: [{ companyId: company.id, roleIds: ["role-company-manager"] }], version: 2 }]));
    expect(await screen.findByText("Sumamos a Lucía Fernández a Delta S.A.")).toBeVisible();
  });

  it.each(["version", "permiso"])("U15 · cancela la quita al cambiar %s", async (reason) => {
    const user = userEvent.setup();
    const put: unknown[] = [];
    const assigned = { ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active" as const, roles: [] }] };
    api(assigned, { put });
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await open(user, await screen.findByRole("button", { name: "Acciones de Delta S.A." }));
    await user.click(await screen.findByRole("menuitem", { name: "Quitar de la empresa" }));
    await screen.findByRole("dialog", { name: /¿Quitar a Lucía/ });
    act(() => {
      if (reason === "version") queryClient.setQueryData(userQueryKey(member.memberId), { ...assigned, version: assigned.version + 1 });
      else queryClient.setQueryData(currentUserQueryKey, { ...currentUsers["business-e6-admin"], permissions: ["users.read"],
        effectivePermissions: { organization: ["users.read"], companies: {}, platform: [] } });
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(put).toEqual([]);
    expect(screen.getByText("Delta S.A.")).toBeVisible();
  });

  it("cada empresa es una fila con sus roles y el ⋮ «Cambiar roles» y «Quitar de la empresa»", async () => {
    const user = userEvent.setup();
    const put: unknown[] = [];
    api({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active",
      roles: [{ id: "role-company-manager", name: "Administrador", isSystemRole: false, scope: "AnyCompany" as never, companyId: null }] }] }, { put });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    const companies = screen.getByRole("region", { name: "Empresas" });
    expect(within(companies).getByText("Delta S.A.")).toBeVisible();
    expect(within(companies).getByText("Administrador")).toBeVisible();
    await open(user, within(companies).getByRole("button", { name: "Acciones de Delta S.A." }));
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(["Cambiar roles", "Quitar de la empresa"]);
    const chooseRemoval = () => user.click(screen.getByRole("menuitem", { name: "Quitar de la empresa" }));
    const trigger = within(companies).getByRole("button", { name: "Acciones de Delta S.A.", hidden: true });
    await chooseRemoval();
    const confirmation = await screen.findByRole("dialog", { name: "¿Quitar a Lucía Fernández de Delta S.A.?" });
    expect(put).toEqual([]);
    await user.click(within(confirmation).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(put).toEqual([]);
    await open(user, trigger);
    await chooseRemoval();
    await user.dblClick(within(await screen.findByRole("dialog")).getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(put).toEqual([{ roleIds: ["role-owner"], companies: [], version: 2 }]));
    expect(await screen.findByText("Quitamos a Lucía Fernández de Delta S.A.")).toBeVisible();
  });

  // accesibilidad.md: la opción del ⋮ se va con el menú; el diálogo que abre le devuelve el foco al ⋮ de la fila.
  it("Cambiar roles conserva la etiqueta asignada aunque el rol no esté en la primera página", async () => {
    const user = userEvent.setup();
    api({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active",
      roles: [{ ...ownerRole, id: "role-company-11", name: "Rol de segunda página", isSystemRole: false }] }] });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, within(screen.getByRole("region", { name: "Empresas" })).getByRole("button", { name: "Acciones de Delta S.A." }));
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar roles" }));
    const dialog = await screen.findByRole("dialog", { name: "Roles en Delta S.A." });
    expect(within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ })).toHaveTextContent("Rol de segunda página");
    expect(within(dialog).getByRole("button", { name: "Guardar" })).toBeDisabled();
  });

  it("«Cambiar roles» del ⋮ le devuelve el foco al ⋮ de la fila al cerrarse", async () => {
    const user = userEvent.setup();
    api({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active", roles: [] }] });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    const actions = within(screen.getByRole("region", { name: "Empresas" })).getByRole("button", { name: "Acciones de Delta S.A." });
    await open(user, actions);
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar roles" }));
    const dialog = await screen.findByRole("dialog", { name: "Roles en Delta S.A." });
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(actions).toHaveFocus());
  });

  // Sacar un rol y volver a ponerlo deja lo guardado: no hay nada para guardar.
  it("sacar un rol y volver a ponerlo no cuenta como un cambio", async () => {
    const user = userEvent.setup();
    api({ ...member, roles: [ownerRole, { ...ownerRole, id: "role-support", name: "Soporte", isSystemRole: false }] });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Dueño" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Dueño" }));
    await user.keyboard("{Escape}");
    expect(subline("Lucía Fernández")).not.toHaveTextContent(/Cambios sin guardar/);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });

  // «Criterio · Botones» (6d-4a): «Guardar cambios» se apaga solo sin cambios. No espera a las empresas: con un cambio
  // se prende aunque todavía no hayan llegado.
  it("«Guardar cambios» se prende con un cambio aunque las empresas no hayan llegado", async () => {
    const user = userEvent.setup();
    api(member);
    server.use(http.get("/api/companies/paged", async () => { await delay("infinite"); return HttpResponse.json(page([company])); }));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });

  // «Criterio · Botones» (6d-4a): «Roles en …» de una empresa edita y su «Guardar» se apaga sin cambios; sacar un rol y
  // volver a ponerlo no cuenta como un cambio. «Sumar» de «Agregar empresa» crea y no se apaga.
  it("«Roles en …» de una empresa: «Guardar» apagado sin cambios; sacar un rol y volver a ponerlo no cuenta", async () => {
    const user = userEvent.setup();
    const manager = { ...ownerRole, id: "role-company-manager", name: "Administrador", isSystemRole: false };
    const seller = { ...manager, id: "role-seller", name: "Vendedor" };
    versionedApi({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active", roles: [manager, seller] }] });
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, within(screen.getByRole("region", { name: "Empresas" })).getByRole("button", { name: "Acciones de Delta S.A." }));
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar roles" }));
    const dialog = await screen.findByRole("dialog", { name: "Roles en Delta S.A." });

    const save = within(dialog).getByRole("button", { name: "Guardar" });
    expect(save).toBeDisabled();
    await open(user, within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Administrador" }));
    expect(save).toBeEnabled();
    await user.click(screen.getByRole("option", { name: "Administrador" }));
    await user.keyboard("{Escape}");
    expect(save).toBeDisabled();
  });

  it("muestra en la franja el error del último Dueño y el conflicto de concurrencia", async () => {
    const user = userEvent.setup();
    api(member);
    server.use(http.put("/api/users/member-1", () => HttpResponse.json(
      { status: 409, code: "Tenancy.Member.LastTenantAdmin", title: "Conflicto", detail: "Tiene que quedar al menos un Dueño activo." }, { status: 409 })));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Dueño" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Tiene que quedar al menos un Dueño activo.")).toBeVisible();

    server.use(http.put("/api/users/member-1", () => HttpResponse.json(
      { status: 409, code: "General.ConcurrencyConflict", title: "Conflicto", detail: "La ficha cambió." }, { status: 409 })));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText(/Otra persona cambió esto mientras lo editabas/)).toBeVisible();
  });

  // Tablero M-Usuario (v106, «Error al guardar»): en el teléfono, el error de guardado, con el texto del back, va en la
  // banda roja pegada debajo de la barra; la barra nunca dice «Cambios sin guardar» (base de la 12).
  it("en el teléfono, el error al guardar va en la banda debajo de la barra", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      api(member);
      server.use(http.put("/api/users/member-1", () => HttpResponse.json(
        { status: 409, code: "Tenancy.Member.LastTenantAdmin", title: "Conflicto", detail: "Tiene que quedar al menos un Dueño activo." }, { status: 409 })));
      renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });

      const bar = (await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" })).closest("header")!;
      await user.click(await screen.findByRole("button", { name: /Roles de la organización/ }));
      const sheet = await screen.findByRole("dialog", { name: "Roles de la organización" });
      await user.click(within(sheet).getByRole("option", { name: /^Dueño/u }));
      await user.click(within(sheet).getByRole("button", { name: /^Listo \(\d+\)$/u }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

      const band = await screen.findByRole("alert");
      expect(band).toHaveTextContent("Tiene que quedar al menos un Dueño activo.");
      // Debajo de la barra, en el lugar del cartel (Page lo envuelve para saber si se ve algo).
      expect(bar.nextElementSibling).toHaveAttribute("data-slot", "page-banner");
      expect(bar.nextElementSibling).toContainElement(band);
      expect(band).not.toHaveClass("rounded-xl");
      expect(bar).not.toHaveTextContent("Cambios sin guardar");
    } finally {
      restore();
    }
  });

  // Tablero Usuario («Lucía (vos)»): el back dice lo mismo por cualquier camino (decisión 29); si la última Dueña se
  // saca el rol ella misma, la franja le dice qué hacer.
  it("si la última Dueña se saca el rol, la franja le dice que se lo dé a otra persona antes", async () => {
    const user = userEvent.setup();
    api({ ...member, userId: "ana" });
    server.use(http.put("/api/users/member-1", () => HttpResponse.json(
      { status: 409, code: "Tenancy.Member.LastTenantAdmin", title: "Conflicto", detail: "Tiene que quedar al menos un Dueño activo." }, { status: 409 })));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Dueño" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Tiene que quedar al menos un Dueño. Dale el rol a otra persona antes de quitártelo.");
    expect(screen.queryByText("Tiene que quedar al menos un Dueño activo.")).not.toBeInTheDocument();
  });

  // Tablero Usuario («Lucía (vos)»): si la última Dueña se quita de la organización, la franja de la ficha (no el aviso de
  // abajo) le dice que antes le dé el rol a otra persona.
  it("si la última Dueña sale de la organización, la franja le dice que se lo dé a otra persona antes", async () => {
    const user = userEvent.setup();
    api({ ...member, userId: "ana" });
    server.use(http.delete("/api/users/member-1", () => HttpResponse.json(
      { status: 409, code: "Tenancy.Member.LastTenantAdmin", title: "Conflicto", detail: "Tiene que quedar al menos un Dueño activo." }, { status: 409 })));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: "Más acciones" }));
    await user.click(await screen.findByRole("menuitem", { name: "Quitar de la organización" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Quitar a Lucía Fernández de Empresa A?" });
    await user.click(within(dialog).getByRole("button", { name: "Quitar" }));

    const leaving = "Tiene que quedar al menos un Dueño. Dale el rol a otra persona antes de salir de la organización.";
    expect(await within(screen.getByRole("main")).findByRole("alert")).toHaveTextContent(leaving);
    expect(within(screen.getByRole("region", { name: /^Notificaciones/ })).queryByText(leaving)).not.toBeInTheDocument();
    expect(screen.queryByText("Tiene que quedar al menos un Dueño activo.")).not.toBeInTheDocument();
  });

  // R01 (formularios, concurrencia): «Quitar» manda la versión de cuando se abrió la confirmación, aunque llegue una
  // relectura con la confirmación abierta; si otra persona cambió algo, el back responde 409.
  it("una relectura con «¿Quitar …?» abierta manda la versión de apertura y recibe el 409", async () => {
    const user = userEvent.setup();
    let current = member;
    const deleted: string[] = [];
    api(member);
    server.use(
      http.get("/api/users/member-1", () => HttpResponse.json(current)),
      http.delete("/api/users/member-1", ({ request }) => {
        deleted.push(new URL(request.url).search);
        return HttpResponse.json({ code: "General.ConcurrencyConflict", detail: "Otra persona cambió este usuario." }, { status: 409 });
      }),
    );
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, screen.getByRole("button", { name: "Más acciones" }));
    await user.click(await screen.findByRole("menuitem", { name: "Quitar de la organización" }));
    const dialog = await screen.findByRole("dialog", { name: /¿Quitar a Lucía Fernández/ });

    current = { ...member, version: member.version + 3 };
    await act(async () => { await queryClient.invalidateQueries({ queryKey: userQueryKey("member-1") }); });
    await waitFor(() => expect(queryClient.getQueryData<typeof member>(userQueryKey("member-1"))?.version).toBe(member.version + 3));
    await user.click(within(dialog).getByRole("button", { name: "Quitar" }));

    await waitFor(() => expect(deleted).toEqual([`?version=${member.version}`]));
    expect(await screen.findByText(/Otra persona cambió este usuario|cambió/)).toBeVisible();
  });

  // Tableros Usuario y Avisos: con cambios, un enlace del menú pregunta «¿Salir sin guardar?».
  it("con cambios, salir por el menú pregunta «¿Salir sin guardar?»", async () => {
    const user = userEvent.setup();
    api(member);
    const { router } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");
    expect(subline("Lucía Fernández")).toHaveTextContent(/^Activo·lucia@example\.com/);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();

    await user.click(screen.getByRole("link", { name: "Empresas" }));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/usuarios/member-1");
  });

  // Después de un 409 en un diálogo, la ficha quedó vieja: al cerrarlo se vuelve a leer, salvo que haya cambios sin guardar
  // (esos se conservan y el próximo «Guardar cambios» muestra el cartel del 409 con «Ver lo nuevo»).
  it("después de un 409 en el diálogo, al cerrarlo sin cambios la ficha se vuelve a leer", async () => {
    const user = userEvent.setup();
    const reads = conflictOnCompanies();
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    const dialog = await addCompanyWithConflict(user);
    const before = reads.user;
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Agregar empresa" })).not.toBeInTheDocument());
    await waitFor(() => expect(reads.user).toBeGreaterThan(before));
  });

  it("después de un 409 en el diálogo, con cambios sin guardar, cerrarlo no relee la ficha y conserva lo elegido", async () => {
    const user = userEvent.setup();
    const reads = conflictOnCompanies();
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");

    const dialog = await addCompanyWithConflict(user);
    const before = reads.user;
    await user.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("dialog", { name: "Agregar empresa" })).not.toBeInTheDocument());
    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    expect(reads.user).toBe(before);
  });

  // «Criterio · Diálogos»: el error general de un diálogo va arriba de sus botones; el 409 también, una sola vez y sin el
  // cartel de la ficha. Al cerrar el diálogo, no queda nada.
  it("un 409 al sumar una empresa va en la franja del diálogo, arriba de los botones, y en ningún otro lado", async () => {
    const user = userEvent.setup();
    api(member);
    server.use(http.put("/api/users/member-1", () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto",
      detail: "Otra persona cambió esto. Revisá la versión más reciente antes de guardar." }, { status: 409 })));
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    await user.click(await screen.findByRole("button", { name: "Agregar empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
    // «Criterio · Diálogos»: dos campos, el diálogo chico de 420 px.
    expect(dialog).toHaveClass("md:max-w-105");
    await open(user, within(dialog).getByRole("button", { name: /^Empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    await user.click(within(dialog).getByRole("button", { name: "Agregar" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Otra persona cambió esto. Revisá la versión más reciente antes de guardar.");
    expect(alert.compareDocumentPosition(within(dialog).getByRole("button", { name: "Cancelar" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Agregar empresa" })).not.toBeInTheDocument());
    expect(screen.queryAllByRole("alert", { hidden: true })).toHaveLength(0);
  });

  // concurrencia.md (E7): la relectura de fondo trae los roles que sumó otra persona, pero la ficha sigue con lo que se
  // empezó a editar; el guardado manda la versión de eso y sale el 409 en vez de sacarle el rol nuevo.
  it("una relectura de fondo no cambia la versión que manda «Guardar cambios»: sale el 409 y no pisa lo de la otra persona", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(member);
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });

    backend.current = { ...member, roles: [ownerRole, { ...ownerRole, id: "role-support", name: "Soporte", isSystemRole: false }], version: 3 };
    await act(() => queryClient.invalidateQueries({ queryKey: userQueryKey("member-1") }));
    await open(user, screen.getByRole("button", { name: /^Estado( |$)/ }));
    await user.click(await screen.findByRole("option", { name: /De baja/ }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Dar de baja y guardar" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(backend.writes).toEqual([{ isActive: false, roleIds: ["role-owner"], companies: [], version: 2 }]);
  });

  // concurrencia.md (E7): «Cambiar roles» de una empresa arranca con lo que había al abrirlo; si mientras tanto otra
  // persona le cambió esos roles, guardar da 409 en el diálogo en vez de pisarlos.
  it("«Cambiar roles» de una empresa manda la versión de cuando se abrió", async () => {
    const user = userEvent.setup();
    const withDelta = { ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active" as const, roles: [] as typeof ownerRole[] }] };
    const backend = versionedApi(withDelta);
    const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, within(screen.getByRole("region", { name: "Empresas" })).getByRole("button", { name: "Acciones de Delta S.A." }));
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar roles" }));
    const dialog = await screen.findByRole("dialog", { name: "Roles en Delta S.A." });

    const administrator = { ...ownerRole, id: "role-company-manager", name: "Administrador", isSystemRole: false };
    backend.current = { ...withDelta, companies: [{ ...withDelta.companies[0], roles: [administrator] }], version: 3 };
    await act(() => queryClient.invalidateQueries({ queryKey: userQueryKey("member-1") }));
    await open(user, within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Vendedor" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Otra persona cambió esto. Revisá la versión más reciente antes de guardar.");
    expect(backend.writes).toEqual([{ roleIds: ["role-owner"], companies: [{ companyId: company.id, roleIds: ["role-seller"] }], version: 2 }]);
  });

  // Lo que se guarda al momento sobre la misma persona (sumar una empresa) parte de lo que se está editando: la versión
  // que respondió pasa a ser la base, el acceso a medio editar se conserva y «Guardar cambios» no choca con la escritura
  // propia.
  it("sumar una empresa con el acceso a medio editar no hace chocar después a «Guardar cambios»", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(member);
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Agregar empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar empresa" });
    await open(user, within(dialog).getByRole("button", { name: /^Empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Delta S.A." }));
    await user.click(within(dialog).getByRole("button", { name: "Agregar" }));
    expect(await screen.findByText("Sumamos a Lucía Fernández a Delta S.A.")).toBeVisible();
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Empresas" })).getByText("Delta S.A.")).toBeVisible());
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Guardamos los cambios de Lucía Fernández.")).toBeVisible();
    expect(backend.writes.map((write) => write.version)).toEqual([2, 3]);
    expect(backend.writes[1]).toMatchObject({ roleIds: ["role-owner", "role-support"], companies: [{ companyId: company.id, roleIds: [] }] });
    expect(screen.queryByText("Otra persona cambió esto mientras lo editabas.")).not.toBeInTheDocument();
  });

  // concurrencia.md (E7): después de guardar los roles, la base es la versión que respondió el guardado. Si otra persona
  // guardó justo después, la relectura trae su cambio con otra versión: no pasa a ser la base y cambiar el estado después
  // da 409.
  it("después de guardar, cambiar el estado manda la versión que respondió el guardado, no la de la relectura", async () => {
    const user = userEvent.setup();
    const backend = versionedApi(member);
    backend.afterWrite = () => { backend.current = { ...backend.current, version: backend.current.version + 1 }; };
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(await screen.findByText("Guardamos los cambios de Lucía Fernández.")).toBeVisible();

    backend.afterWrite = undefined;
    await open(user, screen.getByRole("button", { name: /^Estado( |$)/ }));
    await user.click(await screen.findByRole("option", { name: /De baja/ }));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Dar de baja y guardar" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(backend.writes.map((write) => write.version)).toEqual([2, 3]);
  });

  // «Cambiar roles» de una empresa se guarda al momento: si partió de lo que se está editando, la versión que respondió
  // es la base. La relectura con otra versión trae el cambio de otra persona y «Guardar cambios» da 409.
  it("después de «Cambiar roles» de una empresa, «Guardar cambios» manda la versión que respondió, no la de la relectura", async () => {
    const user = userEvent.setup();
    const withDelta = { ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active" as const, roles: [] as typeof ownerRole[] }] };
    const backend = versionedApi(withDelta);
    backend.afterWrite = () => { backend.current = { ...backend.current, version: backend.current.version + 1 }; };
    renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await open(user, within(screen.getByRole("region", { name: "Empresas" })).getByRole("button", { name: "Acciones de Delta S.A." }));
    await user.click(await screen.findByRole("menuitem", { name: "Cambiar roles" }));
    const dialog = await screen.findByRole("dialog", { name: "Roles en Delta S.A." });
    await open(user, within(dialog).getByRole("button", { name: /^Roles en la empresa( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Vendedor" }));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Roles en Delta S.A." })).not.toBeInTheDocument());

    backend.afterWrite = undefined;
    await open(user, screen.getByRole("button", { name: /^Roles de la organización( |$)/ }));
    await user.click(await screen.findByRole("option", { name: "Soporte" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Otra persona cambió esto mientras lo editabas.")).toBeVisible();
    expect(backend.writes.map((write) => write.version)).toEqual([2, 3]);
  });
});

// Usuario-Propuesta y Confirmar-Propuesta (ADR 0068 §9): la ficha con `?proposal=<id>` de una propuesta del asistente.
describe("UserDetailPage con una propuesta del asistente", () => {
  const proposalPath = "/api/organization/assistant/proposals/p-1";
  const supportRole = { id: "role-support", name: "Soporte", isSystemRole: false, scope: "Organization" as const, companyId: null };
  const withSupport = { ...member, roles: [supportRole] };
  type Value = { field: string; value: unknown; label?: string; doubt?: string };
  const editProposal = (values: Value[], overrides: Record<string, unknown> = {}) => ({
    id: "p-1", conversationId: "c-1", kind: "action", action: "users.edit", version: 1, state: "new", values,
    target: { id: "member-1", label: "Lucía Fernández", version: 2 }, baseVersion: 2, ...overrides,
  });
  // Suma «Ventas», que no está en la página cargada de roles (el nombre sale de la propuesta), con duda, y quita «Soporte».
  const salesForSupport: Value[] = [
    { field: "roles", value: { op: "add", id: "role-sales" }, label: "Ventas", doubt: "Assistant.Action.Doubt.Similar" },
    { field: "roles", value: { op: "remove", id: "role-support" }, label: "Soporte" },
  ];

  function proposalApi(proposal: Record<string, unknown>) {
    const writes = { applied: [] as unknown[], put: [] as unknown[], deleted: [] as string[] };
    api(withSupport, writes);
    server.use(
      http.get(proposalPath, () => HttpResponse.json(proposal)),
      http.post(`${proposalPath}/applied`, async ({ request }) => { writes.applied.push(await request.json()); return HttpResponse.json({ ...proposal, state: "applied" }); }),
    );
    return writes;
  }

  function changesTable() {
    const table = screen.getByRole("table", { name: "Lo que cambia" });
    return within(table).getAllByRole("row").map((row) => Array.from(row.children, (cell) => cell.textContent?.trim()));
  }

  it("cambiar roles muestra lo propuesto en la ficha y en «Lo que cambia», y «Guardar cambios» manda lo que se ve", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editProposal(salesForSupport));
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    const mark = await screen.findByText("Propuesta del asistente");
    expect(screen.getByRole("heading", { level: 1, name: "Lucía Fernández" }).parentElement).toContainElement(mark);
    expect(changesTable()).toEqual([["Dónde", "Se suma", "Se quita"], ["Organización", "VentasRevisá", "Soporte"]]);
    const roles = screen.getByRole("button", { name: /^Roles de la organización( |$)/ });
    expect(roles).toHaveAccessibleName("Roles de la organización Ventas");
    expect(roles).toHaveAccessibleDescription("Hay más de una opción parecida.");
    expect(screen.queryByText(/cambió desde la propuesta/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(writes.applied).toEqual([{ version: 3 }]));
    expect(writes.put).toEqual([{ isActive: true, roleIds: ["role-sales"], companies: [], version: 2 }]);
    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());
  });

  it("si la persona cambió desde la propuesta, lo avisa arriba y «Lo que cambia» va sobre lo de ahora", async () => {
    // La IA preparó la propuesta sobre la versión 1; ahora es la 2 y Lucía ya tiene «Ventas».
    proposalApi(editProposal(salesForSupport, { baseVersion: 1 }));
    server.use(http.get("/api/users/member-1", () => HttpResponse.json({ ...withSupport,
      roles: [supportRole, { ...supportRole, id: "role-sales", name: "Ventas" }] })));
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    expect(await screen.findByText("Lucía Fernández cambió desde la propuesta.")).toBeVisible();
    expect(changesTable()).toEqual([["Dónde", "Se suma", "Se quita"], ["Organización", "—", "Soporte"]]);
  });

  it("una empresa propuesta se suma con sus roles al guardar, aunque los roles de la organización no cambien", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editProposal([
      { field: "company", value: company.id, label: "Delta S.A." },
      { field: "companyRoles", value: { op: "add", id: "role-company-manager" }, label: "Administrador" },
    ]));
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await screen.findByText("Propuesta del asistente");
    expect(changesTable()).toEqual([["Dónde", "Se suma", "Se quita"], ["Delta S.A.", "Administrador", "—"]]);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => expect(writes.put).toEqual([{ isActive: true, roleIds: ["role-support"], companies: [{ companyId: company.id, roleIds: ["role-company-manager"] }], version: 2 }]));
  });

  it.each([
    ["roles de empresa sin la empresa", editProposal([{ field: "companyRoles", value: { op: "add", id: "role-company-manager" }, label: "Administrador" }])],
    ["un rol sin su nombre", editProposal([{ field: "roles", value: { op: "add", id: "role-sales" } }])],
    ["de otra persona", editProposal(salesForSupport, { target: { id: "member-2", label: "Martín Paz", version: 4 } })],
  ])("si un valor no entra (%s), la ficha es la de siempre", async (_case, proposal) => {
    proposalApi(proposal);
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await screen.findByRole("heading", { level: 1, name: "Lucía Fernández" });
    await screen.findByRole("button", { name: "Roles de la organización Soporte" });
    expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Lo que cambia" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  });

  it("«Ver lo nuevo» tras un conflicto suelta la propuesta con su empresa, y otro guardado no la da por aplicada", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editProposal([...salesForSupport,
      { field: "company", value: company.id, label: "Delta S.A." },
      { field: "companyRoles", value: { op: "add", id: "role-company-manager" }, label: "Administrador" },
    ]));
    server.use(http.put("/api/users/member-1", () => HttpResponse.json({ status: 409, code: "General.ConcurrencyConflict", title: "Conflicto",
      detail: "La ficha cambió." }, { status: 409 }), { once: true }));
    const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await screen.findByText("Propuesta del asistente");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    const seeNew = await screen.findByRole("button", { name: "Ver lo nuevo" });
    server.use(http.get("/api/users/member-1", () => HttpResponse.json({ ...withSupport, version: 3 })));
    await user.click(seeNew);
    await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    await waitFor(() => expect(screen.queryByText("Propuesta del asistente")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Roles de la organización Soporte" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();

    await open(user, screen.getByRole("button", { name: "Roles de la organización Soporte" }));
    await user.click(await screen.findByRole("option", { name: /Soporte/ }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(writes.put).toEqual([expect.objectContaining({ roleIds: [], companies: [], version: 3 })]));
    await waitFor(() => expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled());
    expect(writes.applied).toEqual([]);
  });

  it("«Volver al Asistente» pregunta antes de salir; «Seguir editando» conserva lo propuesto y salir lleva al Asistente", async () => {
    const user = userEvent.setup();
    const writes = proposalApi(editProposal(salesForSupport));
    const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await user.click(await screen.findByRole("link", { name: "Volver al Asistente" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/org/usuarios/member-1");
    expect(screen.getByRole("button", { name: "Roles de la organización Ventas" })).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Volver al Asistente" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org"));
    expect(router.state.location.search).toBe("");
    expect(writes.put).toEqual([]);
  });

  it("con la propuesta ya guardada, «Volver al Asistente» sigue y sale sin preguntar", async () => {
    const user = userEvent.setup();
    proposalApi(editProposal(salesForSupport, { state: "applied" }));
    const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await user.click(await screen.findByRole("link", { name: "Volver al Asistente" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/org"));
  });

  it("una propuesta que ya no está disponible no ofrece volver al Asistente", async () => {
    let reads = 0;
    proposalApi({});
    server.use(http.get(proposalPath, () => { reads += 1; return HttpResponse.json(editProposal(salesForSupport, { state: "unavailable", unavailableReason: "target" })); }));
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    await screen.findByRole("button", { name: "Roles de la organización Soporte" });
    await waitFor(() => expect(reads).toBeGreaterThan(0));
    expect(screen.queryByRole("link", { name: "Volver al Asistente" })).not.toBeInTheDocument();
  });

  it("quitar abre la confirmación desde la tarjeta y, al confirmar, quita con la versión leída y la marca aplicada", async () => {
    const user = userEvent.setup();
    const writes = proposalApi({ id: "p-1", conversationId: "c-1", kind: "action", action: "users.remove", version: 1, state: "new", values: [],
      target: { id: "member-1", label: "Lucía Fernández", version: 2 }, baseVersion: 2 });
    const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    const confirm = await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / });
    expect(within(confirm).getByText("Propuesta del asistente")).toBeInTheDocument();
    expect(confirm).toHaveAccessibleDescription(/como sus conversaciones, y no se puede recuperar/);
    await user.click(within(confirm).getByRole("button", { name: "Quitar" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/org/usuarios"));
    expect(writes.deleted).toEqual(["?version=2"]);
    await waitFor(() => expect(writes.applied).toEqual([{}]));
  });

  it.each([[false, "Active", "¿Dar de baja a Lucía Fernández?", "Dar de baja"], [true, "Inactive", "¿Reactivar a Lucía Fernández?", "Reactivar"]] as const)(
    "el cambio de estado propuesto (%s) se confirma en la ficha, con la versión de la propuesta", async (active, state, title, button) => {
      const user = userEvent.setup();
      const proposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "users.status.edit", version: 1, state: "new",
        values: [{ field: "isActive", value: active, label: active ? "Activo" : "De baja" }], effect: "Vuelve a entrar con sus roles.",
        target: { id: "member-1", label: "Lucía Fernández", version: 2 }, baseVersion: 2 };
      const writes = proposalApi(proposal);
      const sent: unknown[] = [];
      server.use(
        http.get("/api/users/member-1", () => HttpResponse.json({ ...withSupport, state })),
        http.put("/api/users/member-1/status", async ({ request }) => { sent.push(await request.json()); return HttpResponse.json({ version: 3 }); }),
      );
      renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

      const confirm = await screen.findByRole("dialog", { name: title });
      expect(within(confirm).getByText("Propuesta del asistente")).toBeInTheDocument();
      expect(sent).toEqual([]);
      await user.click(within(confirm).getByRole("button", { name: button }));

      await waitFor(() => expect(writes.applied).toEqual([{ version: 3 }]));
      expect(sent).toEqual([{ isActive: active, version: 2 }]);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    },
  );

  const removeProposal = { id: "p-1", conversationId: "c-1", kind: "action", action: "users.remove", version: 1, state: "new", values: [],
    target: { id: "member-1", label: "Lucía Fernández", version: 2 }, baseVersion: 2 };

  it("en el teléfono, la confirmación de quitar vuelve a la pantalla del Asistente sin quitar", async () => {
    const restore = asPhone();
    try {
      const user = userEvent.setup();
      const writes = proposalApi(removeProposal);
      const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

      const confirm = await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / });
      expect(cardData(confirm)).toEqual([["Organización", "Empresa A"], ["Usuario", "Lucía Fernández"]]);
      await user.click(within(confirm).getByRole("link", { name: "Volver al Asistente" }));
      await waitFor(() => expect(router.state.location.pathname).toBe("/org/asistente"));
      expect(writes.deleted).toEqual([]);
    } finally { restore(); }
  });

  it("con cambios en la ficha, volver desde la confirmación pregunta una vez, sin un diálogo sobre otro, y quedarse la repone", async () => {
    const user = userEvent.setup();
    proposalApi(removeProposal);
    const { router } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
    await open(user, await screen.findByRole("button", { name: /^Estado( |$)/ }));
    await user.click(await screen.findByRole("option", { name: /De baja/ }));
    await act(() => router.navigate("/org/usuarios/member-1?proposal=p-1"));

    const confirm = await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / });
    await user.click(within(confirm).getByRole("link", { name: "Volver al Asistente" }));
    const leave = await screen.findByRole("dialog", { name: "¿Salir sin guardar?" });
    await waitFor(() => expect(screen.getAllByRole("dialog", { hidden: true })).toEqual([leave]));
    await user.click(within(leave).getByRole("button", { name: "Seguir editando" }));

    expect(await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / })).toBeVisible();
    expect(router.state.location.pathname).toBe("/org/usuarios/member-1");
  });

  it("mientras quita, «Volver al Asistente» queda apagado", async () => {
    const user = userEvent.setup();
    proposalApi(removeProposal);
    server.use(http.delete("/api/users/member-1", async () => { await delay("infinite"); return new HttpResponse(null, { status: 204 }); }));
    renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    const confirm = await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / });
    await user.click(within(confirm).getByRole("button", { name: "Quitar" }));
    expect(await within(confirm).findByRole("button", { name: "Volver al Asistente" })).toBeDisabled();
  });

  it("cerrar la confirmación de quitar no quita y deja la ficha de siempre", async () => {
    const user = userEvent.setup();
    const writes = proposalApi({ id: "p-1", conversationId: "c-1", kind: "action", action: "users.remove", version: 1, state: "new", values: [],
      target: { id: "member-1", label: "Lucía Fernández", version: 2 }, baseVersion: 2 });
    const { router } = renderRouteWithProviders("/org/usuarios/member-1?proposal=p-1", { as: "business-e6-admin" });

    const confirm = await screen.findByRole("dialog", { name: /^¿Quitar a Lucía Fernández de / });
    await user.click(within(confirm).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: /^¿Quitar a/ })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe("");
    expect(writes.deleted).toEqual([]);
    expect(writes.applied).toEqual([]);
  });
});

// G022: la portada es de la persona, no de «Acceso»: sigue al pasar a la pestaña que suma un módulo.
it.each([false, true])("la ficha conserva la banda al entrar en «Datos» (teléfono: %s)", async (onPhone) => {
  const restore = onPhone ? asPhone() : undefined;
  try {
    const user = userEvent.setup();
    api(member);
    server.use(http.get("/api/organization/forms/person-data/members/member-1", () => HttpResponse.json({ definitions: [], values: {}, version: null })));
    const me = currentUsers["business-e6-admin"];
    const { container } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin", me: { ...me, features: [...me.features, "forms"] } });
    await user.click(await screen.findByRole("tab", { name: "Datos" }));

    expect(screen.getByRole("tab", { name: "Datos" })).toHaveAttribute("aria-selected", "true");
    const cover = container.querySelector("[data-slot=page-cover]");
    expect(cover).toHaveTextContent("Activo");
    expect(cover).toHaveTextContent("lucia@example.com");
  } finally { restore?.(); }
});

it("V7C vigencia de Miembros al quitar una empresa desde la ficha de usuario", async () => {
  const user = userEvent.setup();
  const put: unknown[] = [];
  api({ ...member, companies: [{ companyId: company.id, companyName: company.name, status: "Active", roles: [] }] }, { put });
  const { queryClient } = renderRouteWithProviders("/org/usuarios/member-1", { as: "business-e6-admin" });
  const key = ["companies", company.id, "members", { page: 1 }];
  let reads = 0;
  const load = () => queryClient.fetchQuery({ queryKey: key, staleTime: 30_000, queryFn: () => {
    reads++;
    return put.length ? [] : [member.memberId];
  } });
  expect(await load()).toEqual([member.memberId]);
  await open(user, await screen.findByRole("button", { name: "Acciones de Delta S.A." }));
  await user.click(await screen.findByRole("menuitem", { name: "Quitar de la empresa" }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Quitar" }));
  await screen.findByText("Quitamos a Lucía Fernández de Delta S.A.");
  expect(await load()).toEqual([]);
  expect(reads).toBe(2);
});
