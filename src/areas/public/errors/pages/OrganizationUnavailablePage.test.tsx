import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { cancelSignOut } from "@/auth/signOutStatus";
import { configureI18n } from "@/shared/i18n";
import { asPhone } from "@/test/utils/phone";
import { OrganizationUnavailablePage } from "./OrganizationUnavailablePage";

let personal = true;
const switchAccess = vi.fn(() => Promise.resolve());
const signoutRedirect = vi.fn(() => new Promise<void>(() => {}));
vi.mock("@/auth/useCurrentUser", () => ({ useCurrentUser: () => ({ data: {
  displayName: "Ana", email: "ana@example.test", hasPersonalSpace: personal, activeTenantId: "beta",
  organizations: [
    { id: "beta", name: "Beta S.R.L.", roleName: null, status: "Suspended", memberStatus: "Active", isSelectable: false },
    { id: "delta", name: "Grupo Delta", roleName: "Dueño", status: "Active", memberStatus: "Active", isSelectable: true },
    { id: "gamma", name: "Gamma S.A.", roleName: null, status: "Active", memberStatus: "Inactive", isSelectable: false },
  ],
} }) }));
vi.mock("@/tenancy/useSwitchAccess", () => ({ useSwitchAccess: () => ({ isSwitching: false, hasError: false, switchAccess }) }));
vi.mock("react-oidc-context", async () => ({ ...await vi.importActual<typeof import("react-oidc-context")>("react-oidc-context"), useAuth: () => ({ signoutRedirect }) }));

beforeAll(async () => { await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]); });
afterEach(() => { personal = true; switchAccess.mockClear(); signoutRedirect.mockClear(); cancelSignOut(); });

function setup(code: "Tenancy.Tenant.Suspended" | "Tenancy.Tenant.PendingApproval" | "Tenancy.Tenant.Closed", organizationName = "Beta S.R.L.", organizationId = "beta") {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter><QueryClientProvider client={client}>{children}</QueryClientProvider></MemoryRouter>;
  return { user: userEvent.setup(), client, ...render(<OrganizationUnavailablePage code={code} organizationName={organizationName} organizationId={organizationId} />, { wrapper }) };
}

describe("OrganizationUnavailablePage", () => {
  it("suspendida: reproduce Perfil-Suspendido y ofrece solo perfiles disponibles", async () => {
    const { container, user } = setup("Tenancy.Tenant.Suspended");
    // 173: la marca es el nombre, sin el cuadrado con degradé.
    expect(container.querySelector(".brand-mark")).toBeNull();
    expect(screen.getByText("ArquitecturaBase")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Beta S.R.L. está suspendida" })).toBeVisible();
    expect(screen.getByText("Nadie de la organización puede entrar por ahora. Tus otros perfiles siguen funcionando.")).toBeVisible();
    expect(screen.getByText("Elegí otro perfil")).toBeVisible();
    // Tablero Perfil-Suspendido: el círculo, el texto, la tarjeta y «Salir» van a 22 uno del otro; el título y el párrafo,
    // con la altura normal de su letra (el párrafo, a 6 del título); «Elegí otro perfil» con 6 arriba y 2 abajo, como el
    // título de un menú; las flechas, en el gris claro de los íconos de un menú.
    const heading = screen.getByRole("heading", { name: "Beta S.R.L. está suspendida" });
    expect(heading).toHaveClass("leading-[normal]");
    expect(heading.nextElementSibling).toHaveClass("mt-1.5", "leading-[normal]");
    expect(heading.parentElement?.previousElementSibling?.parentElement).toHaveClass("gap-5.5");
    expect(screen.getByText("Elegí otro perfil")).toHaveClass("pt-1.5", "pb-0.5", "leading-[normal]");
    expect(screen.getByRole("button", { name: /Personal.*Tu perfil personal/ }).querySelector("svg:last-child")).toHaveClass("text-[var(--t3)]");
    expect(screen.queryByRole("button", { name: /Beta S.R.L./ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gamma S.A./ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Personal.*Tu perfil personal/ }));
    expect(switchAccess).toHaveBeenCalledWith({ access: "consumer" });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("espera aprobación: muestra el texto propio y omite la organización revisada", async () => {
    const { container } = setup("Tenancy.Tenant.PendingApproval", "Grupo Delta", "delta");
    expect(screen.getByRole("heading", { name: "Estamos revisando Grupo Delta" })).toBeVisible();
    expect(screen.getByText("Te avisamos por correo cuando esté aprobada.")).toBeVisible();
    expect(screen.getByRole("button", { name: /Personal.*Tu perfil personal/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Grupo Delta/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("cerrada: permite salir y limpia la caché antes del cierre OIDC", async () => {
    const { container, user, client } = setup("Tenancy.Tenant.Closed");
    client.setQueryData(["current-user"], { id: "ana" });
    expect(screen.getByRole("heading", { name: "Beta S.R.L. está cerrada" })).toBeVisible();
    expect(screen.getByText("La organización ya no está disponible. Tus otros perfiles siguen funcionando.")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Salir" }));
    expect(signoutRedirect).toHaveBeenCalledOnce();
    expect(client.getQueryData(["current-user"])).toBeUndefined();
  });

  // Tablero M-Perfil-Suspendido: en el teléfono el fondo es gris y sin la marca; «Elegí otro perfil» es el título de un
  // grupo blanco con filas de la app, y «Salir» va abajo.
  it("en el teléfono los perfiles son un grupo de la app", async () => {
    const restore = asPhone();
    try {
      const { container, user } = setup("Tenancy.Tenant.Suspended");
      expect(container.querySelector(".brand-mark")).toBeNull();
      expect(screen.getByRole("heading", { name: "Beta S.R.L. está suspendida" })).toHaveClass("text-[1.375rem]");
      const group = screen.getByRole("list", { name: "Elegí otro perfil" });
      expect(group).toHaveClass("rounded-[0.875rem]");
      await user.click(screen.getByRole("button", { name: /Grupo Delta/ }));
      expect(switchAccess).toHaveBeenCalledWith({ access: "business", tenantId: "delta" });
      expect(screen.getByRole("button", { name: "Salir" })).toHaveClass("mt-auto");
    } finally {
      restore();
    }
  });
});

it.each([
  ["Tenancy.Tenant.Closed", "La organización ya no está disponible."],
  ["Tenancy.Tenant.Suspended", "Nadie de la organización puede entrar por ahora."],
] as const)("V7E permite salir sin prometer otros perfiles para %s", (code, description) => {
  personal = false;
  setup(code, "Grupo Delta", "delta");
  expect(screen.getByText(description)).toBeVisible();
  expect(screen.queryByText("Elegí otro perfil")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Salir" })).toBeEnabled();
});
