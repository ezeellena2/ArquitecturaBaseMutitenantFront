import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { User } from "oidc-client-ts";
import { useContext, useEffect, useState } from "react";
import { AuthContext, type AuthContextProps, type AuthProviderProps } from "react-oidc-context";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast } from "sonner";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { routes } from "@/app/routes";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { api } from "@/shared/api/httpClient";
import { createQueryClient } from "@/shared/api/queryClient";
import { currentUserQueryKey } from "@/shared/api/queryKeys";
import type { MeResponse, RoleResponse } from "@/shared/api/types";
import i18n, { changeCulture, configureI18n } from "@/shared/i18n";
import { toastError } from "@/shared/ui/sonner";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { cutLiveNotices, organizationProblemResponse } from "@/test/mocks/organizationAvailability";
import { server } from "@/test/mocks/server";
import { renderRouteWithProviders } from "@/test/utils/renderWithProviders";

// Al cambiar de perfil, el puente HTTP y las pantallas reciben la misma sesión. Los demás casos usan el proveedor habitual.
vi.mock("react-oidc-context", async (importOriginal) => {
  const oidc = await importOriginal<typeof import("react-oidc-context")>();
  return { ...oidc, AuthProvider: function AuthProvider(props: AuthProviderProps) {
    return useContext(oidc.AuthContext) ? props.children : <oidc.AuthProvider {...props} />;
  } };
});

const maintenance = "Tenancy.Tenant.Maintenance";
const reloadRequired = "Tenancy.Tenant.ReloadRequired";
const dataUnavailable = "Tenancy.Tenant.DataUnavailable";
const inMaintenance = { name: "Empresa A está en mantenimiento" };
const unsavedNotice = "Empresa A está en mantenimiento y todavía no se puede guardar. Copiá lo que escribiste antes de recargar.";
const finishedNotice = "Hubo un mantenimiento en Empresa A. Para guardar hay que recargar: copiá antes lo que escribiste.";
const probe = "/api/organization/probe";
const sibling = { id: "empresa-b", name: "Empresa B" };

// Las pantallas y los marcos se cargan al entrar a su ruta: acá, antes, para que cada caso entre en su tiempo.
beforeAll(() => Promise.all([import("@/layouts/BusinessLayout"), import("@/layouts/PersonalLayout"),
  import("@/areas/business/roles/pages/RolesPage"), import("@/areas/business/roles/pages/RoleEditorPage"), import("@/areas/business/companies/pages/CompaniesPage")]));
beforeEach(async () => {
  await configureI18n(referenceDataFixture().cultures);
  await changeCulture("es-AR");
});

/** Un pedido de cada clase, como los hacen las pantallas. */
const requests: Record<string, (client: QueryClient) => Promise<unknown>> = {
  "una consulta": (client) => client.fetchQuery({ queryKey: ["probe"], queryFn: () => api.get(probe) }),
  "un guardado": (client) => new MutationObserver(client, { mutationFn: () => api.put(probe, {}) }).mutate(),
  // La pantalla avisa todo lo que falla con su propio aviso, como el editor de un formulario.
  "un guardado que muestra sus errores": (client) => new MutationObserver(client, { mutationFn: () => api.put(probe, {}), meta: { handlesError: true },
    onError: (error) => toastError(apiErrorMessage(error, i18n.t)) }).mutate(),
  "un pedido en crudo": () => api.response(probe, { method: "POST" }),
};
const settle = (request: Promise<unknown>) => act(() => request.catch(() => undefined));
const answer = (...args: Parameters<typeof organizationProblemResponse>) => server.use(http.all(probe, () => organizationProblemResponse(...args)));
const home = () => screen.findByRole("complementary", { name: "Navegación principal" });

describe("la organización de la pantalla entra en mantenimiento, sin nada sin guardar", () => {
  it.each(Object.keys(requests))("%s lleva a la pantalla de mantenimiento, sin otro aviso", async (kind) => {
    const { queryClient } = renderRouteWithProviders("/org", { as: "business-admin" });
    await home();
    answer(maintenance);
    await settle(requests[kind]!(queryClient));

    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
    expect(screen.queryByRole("complementary", { name: "Navegación principal" })).not.toBeInTheDocument();
    expect(screen.queryByText("No tenés permiso.")).not.toBeInTheDocument();
    expect(toast.getToasts()).toHaveLength(0);
  });

  it("los avisos en vivo también, aunque la persona no haga nada", async () => {
    server.use(http.get("/api/live-notices", () => organizationProblemResponse(maintenance)));
    renderRouteWithProviders("/org", { as: "business-admin" });
    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
    expect(toast.getToasts()).toHaveLength(0);
  });

  it("la lista de una pantalla que no carga da lugar a la de mantenimiento", async () => {
    server.use(http.get("/api/roles/*", () => organizationProblemResponse(maintenance)));
    renderRouteWithProviders("/org/roles", { as: "business-role-manager" });
    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
  });

  it("si ya terminó, dice que hay que recargar", async () => {
    const { queryClient } = renderRouteWithProviders("/org", { as: "business-admin" });
    await home();
    answer(reloadRequired);
    await settle(requests["una consulta"]!(queryClient));
    expect(await screen.findByRole("heading", { name: "Terminó el mantenimiento de Empresa A" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Recargar" })).toBeVisible();
  });

  // /api/me sigue diciendo «Active» durante el mantenimiento. La salida es recargar o cambiar de perfil.
  it("no la sacan ni releer /api/me, ni ir a otra ruta, ni un 403 que llega después", async () => {
    const { queryClient, router } = renderRouteWithProviders("/org", { as: "business-admin" });
    await home();
    answer(maintenance);
    await settle(requests["una consulta"]!(queryClient));
    await screen.findByRole("heading", inMaintenance);

    await settle(queryClient.invalidateQueries({ queryKey: currentUserQueryKey }));
    expect(queryClient.getQueryData<MeResponse>(currentUserQueryKey)?.organizations[0]?.status).toBe("Active");
    expect(screen.getByRole("heading", inMaintenance)).toBeVisible();

    await act(() => router.navigate("/org/roles"));
    expect(screen.getByRole("heading", inMaintenance)).toBeVisible();

    server.use(http.get("/api/forbidden", () => HttpResponse.json({ code: "Authorization.Forbidden" }, { status: 403 })));
    await settle(queryClient.fetchQuery({ queryKey: ["forbidden"], queryFn: () => api.get("/api/forbidden"), meta: { silent: true, blocksView: true } }));
    expect(screen.getByRole("heading", inMaintenance)).toBeVisible();
    expect(screen.queryByText("No tenés permiso.")).not.toBeInTheDocument();
  });

  it("tapa un 403 que llegó antes", async () => {
    const { queryClient } = renderRouteWithProviders("/org", { as: "business-admin" });
    await home();
    server.use(http.get("/api/forbidden", () => HttpResponse.json({ code: "Authorization.Forbidden" }, { status: 403 })));
    await settle(queryClient.fetchQuery({ queryKey: ["forbidden"], queryFn: () => api.get("/api/forbidden"), meta: { silent: true, blocksView: true } }));
    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    answer(maintenance);
    await settle(requests["una consulta"]!(queryClient));
    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
  });
});

describe("de quién es el mantenimiento", () => {
  it.each(Object.keys(requests))("el de otra organización no muestra nada si lo trae %s", async (kind) => {
    const { queryClient } = renderRouteWithProviders("/org", { as: "business-admin" });
    await home();
    answer(maintenance, sibling);
    await settle(requests[kind]!(queryClient));

    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: /mantenimiento/ })).not.toBeInTheDocument();
    expect(toast.getToasts()).toHaveLength(0);
  });

  it("en Personal no muestra nada: es una respuesta tardía de la organización de antes", async () => {
    const { queryClient } = renderRouteWithProviders("/", { as: "consumer-with-organizations" });
    await home();
    answer(maintenance);
    await settle(requests["un guardado"]!(queryClient));
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: /mantenimiento/ })).not.toBeInTheDocument();
    expect(toast.getToasts()).toHaveLength(0);
  });

  /** La app con una sesión que cambia de perfil, como la entrega el servidor de ingreso. */
  function renderSwitching() {
    const me = (access: MeResponse["access"], activeTenantId: string | null): MeResponse => ({ ...businessUser, access, activeTenantId,
      organizations: [...businessUser.organizations, { ...businessUser.organizations[0]!, ...sibling }] });
    let current = me("business", "empresa-a");
    const credentials: (string | null)[] = [];
    server.use(http.get("/api/me", ({ request }) => {
      credentials.push(request.headers.get("authorization"));
      return HttpResponse.json(current);
    }));
    const client = createQueryClient({ queries: { retry: false } });
    const router = createMemoryRouter(routes, { initialEntries: ["/org"] });
    const session = () => ({ access_token: `${current.access}-${current.activeTenantId}`,
      profile: { sub: current.id, access: current.access, tenant_id: current.activeTenantId } }) as unknown as User;
    let adopt: (user: User) => void = () => {};
    function App() {
      const [user, setUser] = useState(session);
      useEffect(() => { adopt = setUser; }, []);
      const auth = { ...fixtureAuth("business-admin"), user,
        signinSilent: async ({ extraQueryParams: { access, tenant } }: { extraQueryParams: { access: MeResponse["access"]; tenant?: string } }) => {
          current = me(access, tenant ?? null);
          const next = session();
          setUser(next);
          return next;
        } };
      return <AuthContext.Provider value={auth as unknown as AuthContextProps}>
        <AppProviders client={client}><RouterProvider router={router} /></AppProviders>
      </AuthContext.Provider>;
    }
    render(<App />);
    const become = (...profile: Parameters<typeof me>) => { current = me(...profile); adopt(session()); };
    return { client, router, become, user: userEvent.setup(), credentials };
  }

  it("deja pasar a otra organización, donde ya no se ve, aunque llegue tarde una respuesta de la anterior", async () => {
    const { client, router, user, credentials } = renderSwitching();
    await home();
    let release = (): void => {};
    const late = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.post("/api/late", async () => { await late; return organizationProblemResponse(maintenance); }));
    const lateSave = new MutationObserver(client, { mutationFn: () => api.post("/api/late", {}) }).mutate().catch(() => undefined);
    answer(maintenance);
    await settle(requests["una consulta"]!(client));

    await user.click(await screen.findByRole("button", { name: /Empresa B/ }));
    // Con la PC cargada el menú puede llegar a verse un instante con la anterior, hasta que se lee la sesión nueva.
    await waitFor(async () => expect(within(await home()).getByText("Empresa B")).toBeVisible());
    expect(credentials.at(-1)).toBe("Bearer business-empresa-b");
    expect(router.state.location.pathname).toBe("/org");
    expect(screen.queryByRole("heading", { name: /mantenimiento/ })).not.toBeInTheDocument();

    release();
    await act(() => lateSave);
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeVisible();
    expect(toast.getToasts()).toHaveLength(0);

    // La organización nueva también puede entrar en mantenimiento: es el suyo.
    answer(maintenance, sibling);
    await settle(requests["una consulta"]!(client));
    expect(await screen.findByRole("heading", { name: "Empresa B está en mantenimiento" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Empresa A/ })).toBeVisible();
  });

  it("si la respuesta llega justo mientras cambia de organización, no queda la de antes", async () => {
    const { client, become } = renderSwitching();
    await home();
    answer(maintenance);
    // El rechazo de la organización anterior se publica antes de que la pantalla sepa que la sesión ya es de otra.
    await act(async () => {
      await requests["una consulta"]!(client).catch(() => undefined);
      become("business", sibling.id);
    });
    expect(await home()).toBeVisible();
    expect(screen.queryByRole("heading", { name: /mantenimiento/ })).not.toBeInTheDocument();
  });

  // Ese aviso no vence: quedaba puesto en el perfil siguiente, como si hablara de él.
  it.each([["a otra organización", "business", sibling.id], ["a Personal", "consumer", null]] as const)("al pasar %s se va el aviso de la base que no responde, y lo que llega tarde no lo trae de vuelta", async (_name, access, tenant) => {
    const { client, become } = renderSwitching();
    await home();
    answer(dataUnavailable);
    await settle(requests["un guardado"]!(client));
    expect(await screen.findByText(/^No pudimos acceder a los datos de la organización\./)).toBeInTheDocument();

    let release = (): void => {};
    const late = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.all(probe, async () => { await late; return organizationProblemResponse(dataUnavailable); }));
    const lateSaves = Promise.allSettled(["un guardado", "un guardado que muestra sus errores"].map((kind) => requests[kind]!(client)));
    act(() => become(access, tenant));
    await waitFor(() => expect(toast.getToasts()).toHaveLength(0));
    release();
    await act(() => lateSaves);
    expect(toast.getToasts()).toHaveLength(0);
  });

  it("deja pasar a Personal", async () => {
    const { client, router, user, credentials } = renderSwitching();
    await home();
    answer(maintenance);
    await settle(requests["una consulta"]!(client));
    await user.click(await screen.findByRole("button", { name: /Personal.*Tu perfil personal/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(await within(await home()).findByText("Personal")).toBeVisible();
    expect(credentials.at(-1)).toBe("Bearer consumer-null");
    expect(screen.queryByRole("heading", { name: /mantenimiento/ })).not.toBeInTheDocument();
  });
});

describe("con algo sin guardar", () => {
  const role: RoleResponse = {
    id: "role-custom", name: "Solo lectura", description: "Ve los miembros.", scope: "Organization", companyId: null, isSystemRole: false,
    grantable: true, userCount: 0, permissions: ["roles.read"], version: 4, createdAtUtc: "2026-09-27T12:00:00Z",
  };
  const permissionGroups = [{ area: "roles", name: "Roles", permissions: [
    { code: "roles.read", name: "Ver roles", description: "Los roles y sus permisos.", includes: [], grantable: true },
    { code: "roles.manage", name: "Administrar roles", description: "Crear, editar e inactivar roles.", includes: [], grantable: true },
  ] }];
  const notices = () => toast.getToasts().map((item) => "title" in item ? item.title : undefined);

  async function editRole() {
    server.use(http.get("/api/permissions", () => HttpResponse.json(permissionGroups)), http.get("/api/roles/role-custom", () => HttpResponse.json(role)));
    const user = userEvent.setup();
    const view = renderRouteWithProviders("/org/roles/role-custom", { as: "business-role-manager" });
    const name = await screen.findByRole("textbox", { name: "Nombre" });
    await user.type(name, " y ventas");
    return { ...view, user, name, save: () => user.click(screen.getAllByRole("button", { name: "Guardar cambios" })[0]!) };
  }

  it("la pantalla se queda con lo escrito y lo dice un solo aviso, aunque fallen varios pedidos juntos", async () => {
    const { queryClient, name, save } = await editRole();
    const sent: unknown[] = [];
    server.use(http.put("/api/roles/role-custom", async ({ request }) => { sent.push(await request.json()); return organizationProblemResponse(maintenance); }));
    answer(maintenance);
    await save();

    expect(await screen.findByText(unsavedNotice)).toBeInTheDocument();
    expect(name).toHaveValue("Solo lectura y ventas");
    expect(screen.queryByRole("heading", inMaintenance)).not.toBeInTheDocument();
    for (const kind of Object.keys(requests)) await settle(requests[kind]!(queryClient));
    expect(notices()).toEqual([unsavedNotice]);
    // Nada sale de nuevo solo: el guardado se mandó una vez.
    expect(sent).toHaveLength(1);

    // Si mientras tanto terminó, el mismo aviso lo dice.
    answer(reloadRequired);
    await settle(requests["una consulta"]!(queryClient));
    expect(await screen.findByText(finishedNotice)).toBeInTheDocument();
    expect(notices()).toEqual([finishedNotice]);
    expect(screen.getAllByRole("button", { name: "Recargar" })).toHaveLength(1);
  });

  it("al dejar de haber algo sin guardar, el próximo rechazo muestra la pantalla y saca el aviso", async () => {
    const { queryClient, user, save } = await editRole();
    server.use(http.put("/api/roles/role-custom", () => organizationProblemResponse(maintenance)));
    answer(maintenance);
    await save();
    await screen.findByText(unsavedNotice);
    await user.click(screen.getAllByRole("button", { name: "Descartar cambios" })[0]!);
    expect(screen.queryByRole("heading", inMaintenance)).not.toBeInTheDocument();
    await settle(requests["una consulta"]!(queryClient));
    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
    expect(notices()).toEqual([]);
    await waitFor(() => expect(screen.queryByText(unsavedNotice)).not.toBeInTheDocument());
  });

  // Un diálogo no pregunta al salir: lo que se estaba completando se iba con la pantalla, sin que la persona tocara nada.
  it("con un diálogo a medio completar, el corte de los avisos en vivo avisa una vez y no se lo lleva; al cerrarlo, sigue el mantenimiento", async () => {
    const cut = cutLiveNotices(maintenance);
    server.use(http.get("/api/companies/paged", () => HttpResponse.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false })),
      http.get("/api/companies/filter-counts", () => HttpResponse.json({ all: 0, active: 0, inactive: 0 })));
    const user = userEvent.setup();
    const { queryClient } = renderRouteWithProviders("/org/empresas", { as: "business-e6-admin" });
    await user.click(await screen.findByRole("button", { name: "Crear empresa" }));
    const dialog = await screen.findByRole("dialog", { name: "Crear empresa" });
    const name = within(dialog).getByRole("textbox", { name: "Nombre" });
    await user.type(name, "Delta Norte");

    cut();
    expect(await screen.findByText(unsavedNotice)).toBeInTheDocument();
    answer(maintenance);
    for (const kind of Object.keys(requests)) await settle(requests[kind]!(queryClient));
    expect(name).toHaveValue("Delta Norte");
    expect(notices()).toEqual([unsavedNotice]);

    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await settle(requests["una consulta"]!(queryClient));
    expect(await screen.findByRole("heading", inMaintenance)).toBeVisible();
    expect(notices()).toEqual([]);
  });

  it("la base que no responde se dice en el pedido: la pantalla se queda y no pide recargar", async () => {
    const { name, save } = await editRole();
    server.use(http.put("/api/roles/role-custom", () => organizationProblemResponse(dataUnavailable)));
    await save();
    expect(await screen.findByText(/^No pudimos acceder a los datos de la organización\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copiar código" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recargar" })).not.toBeInTheDocument();
    expect(name).toHaveValue("Solo lectura y ventas");
  });

  // Límite de 10 s: llena el alta con user-event y la manda dos veces.
  it("un alta no sale de nuevo sola, y cuando la persona la repite va con la misma clave", async () => {
    const user = userEvent.setup();
    const keys: (string | null)[] = [];
    server.use(http.get("/api/permissions", () => HttpResponse.json(permissionGroups)), http.post("/api/roles", ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return organizationProblemResponse(keys.length === 1 ? maintenance : dataUnavailable);
    }));
    const { queryClient } = renderRouteWithProviders("/org/roles/nuevo", { as: "business-role-manager" });
    await user.type(await screen.findByRole("textbox", { name: "Nombre" }), "Operaciones");
    await user.click(screen.getByRole("button", { name: /^Vale en / }));
    await user.click(await screen.findByRole("option", { name: "Toda la organización" }));
    await user.click(await screen.findByRole("button", { name: "Abrir o cerrar Roles" }));
    await user.click(await screen.findByRole("checkbox", { name: "Ver roles" }));
    const create = () => screen.getAllByRole("button", { name: "Crear rol" })[0]!;
    await user.click(create());
    await screen.findByText(unsavedNotice);
    // Ni releer la pantalla ni volver a la pestaña la mandan otra vez.
    await settle(queryClient.invalidateQueries());
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(create()).toBeEnabled());
    expect(keys).toHaveLength(1);

    await user.click(create());
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(keys[1]).toBe(keys[0]);
  }, 10_000);
});
