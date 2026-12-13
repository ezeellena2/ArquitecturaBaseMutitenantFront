import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import type { User } from "oidc-client-ts";
import type { AuthContextProps } from "react-oidc-context";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import type { OrganizationSummary } from "@/shared/api/types";
import { businessUser } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { AccessRoute } from "./AccessRoute";

const auth = { user: undefined as User | undefined };
const switchAccess = vi.fn().mockResolvedValue(undefined);
let organizations: OrganizationSummary[] = [];
vi.mock("react-oidc-context", () => ({ useAuth: () => auth as AuthContextProps }));
vi.mock("./useCurrentUser", () => ({ useCurrentUser: () => ({ data: { organizations } }) }));
vi.mock("@/tenancy/useSwitchAccess", () => ({ useSwitchAccess: () => ({ switchAccess }) }));
vi.mock("@/layouts/lazyLayouts", () => ({
  LazyBusinessLayout: ({ children }: { children: ReactNode }) => children,
  LazyPersonalLayout: ({ children }: { children: ReactNode }) => children,
}));

beforeAll(async () => {
  await configureI18n(referenceDataFixture().cultures);
});

// El ofrecimiento de «Otro acceso» y el link que no existe para la cuenta se prueban con la app entera
// (app/otherAccess.test.tsx), dentro del marco del acceso activo.
function open(path: string) {
  const router = createMemoryRouter([
    { element: <AccessRoute access="consumer" />, children: [{ path: "/", element: <main aria-label="Inicio personal" /> }] },
    { element: <AccessRoute access="business" />, children: [
      { path: "/org", element: <main aria-label="Inicio de organización" /> },
      { path: "/org/formularios/catalogos/:id", element: <main aria-label="Editor de catálogo" /> },
    ] },
    { element: <AccessRoute access="platform" />, children: [{ path: "/plataforma", element: <main aria-label="Plataforma" /> }] },
  ], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe("AccessRoute", () => {
  beforeEach(() => {
    auth.user = undefined;
    organizations = [];
    switchAccess.mockClear();
  });

  it("permite la ruta del acceso activo", async () => {
    auth.user = { profile: { access: "business" } } as unknown as User;
    open("/org");

    expect(await screen.findByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
  });

  // 290: si el token no trae un acceso reconocido, muestra «No tenés permiso.» en su misma URL sin redirigir a /sin-permiso.
  it("con un acceso desconocido en el token muestra «No tenés permiso.» en el lugar sin navegar a /sin-permiso", async () => {
    auth.user = { profile: { access: "unknown" } } as unknown as User;
    const router = open("/org");

    expect(await screen.findByText("No tenés permiso.")).toBeVisible();
    expect(router.state.location.pathname).toBe("/org");
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/");
  });

  // El inicio personal es el de siempre, no un link: quien está en su empresa va al inicio de la empresa.
  it("el inicio personal de quien está en su empresa lo manda al inicio de la empresa", async () => {
    auth.user = { profile: { access: "business" } } as unknown as User;
    const router = open("/");

    expect(await screen.findByRole("main", { name: "Inicio de organización" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/org");
  });

  // Un operador no tiene perfiles de persona: un link de una persona lo manda al inicio de Plataforma.
  it("un operador que abre un link de una persona va al inicio de Plataforma", async () => {
    auth.user = { profile: { access: "platform" } } as unknown as User;
    const router = open("/org");

    expect(await screen.findByRole("main", { name: "Plataforma" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/plataforma");
  });

  const currentTenant = "00000000-0000-4000-8000-000000000041";
  const destinationTenant = "00000000-0000-4000-8000-000000000042";
  const review = `/org/formularios/catalogos/00000000-0000-4000-8000-000000000043?tenant=${destinationTenant}`
    + "&importTurn=00000000-0000-4000-8000-000000000044&importProposal=00000000-0000-4000-8000-000000000045";

  function businessSession(tenantId: string) {
    auth.user = { profile: { access: "business", tenant_id: tenantId } } as unknown as User;
  }

  function twoOrganizations() {
    const organization = businessUser.organizations[0]!;
    organizations = [
      { ...organization, id: currentTenant, name: "Actual" },
      { ...organization, id: destinationTenant, name: "Destino" },
    ];
  }

  it("ofrece la organización del enlace y vuelve al editor sólo después de que cambia la sesión", async () => {
    businessSession(currentTenant);
    twoOrganizations();
    const router = open(review);

    expect(await screen.findByRole("heading", { name: "Este link es de Destino" })).toBeVisible();
    expect(screen.queryByRole("main", { name: "Editor de catálogo" })).not.toBeInTheDocument();
    expect(switchAccess).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Entrar como empresa" }));
    const selectedDestination = review.replace(`?tenant=${destinationTenant}&`, "?");
    expect(switchAccess).toHaveBeenCalledWith({ access: "business", tenantId: destinationTenant, returnTo: selectedDestination });

    businessSession(destinationTenant);
    await act(() => router.navigate(selectedDestination, { replace: true }));
    expect(await screen.findByRole("main", { name: "Editor de catálogo" })).toBeInTheDocument();
  });

  it("deja de ofrecer la organización cuando la membresía ya no se puede seleccionar", async () => {
    businessSession(currentTenant);
    twoOrganizations();
    const router = open(review);
    expect(await screen.findByRole("heading", { name: "Este link es de Destino" })).toBeVisible();

    organizations = organizations.filter(({ id }) => id !== destinationTenant);
    await act(() => router.navigate(review, { replace: true }));
    expect(await screen.findByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Entrar como empresa" })).not.toBeInTheDocument();
    expect(switchAccess).not.toHaveBeenCalled();
  });

  it("abre el editor directamente cuando la sesión ya corresponde a la organización", async () => {
    businessSession(destinationTenant);
    twoOrganizations();
    open(review);
    expect(await screen.findByRole("main", { name: "Editor de catálogo" })).toBeInTheDocument();
    expect(switchAccess).not.toHaveBeenCalled();
  });
});
