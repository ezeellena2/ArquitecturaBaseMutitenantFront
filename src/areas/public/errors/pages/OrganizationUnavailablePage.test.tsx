import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { cancelSignOut } from "@/auth/signOutStatus";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { asPhone } from "@/test/utils/phone";
import { OrganizationUnavailablePage } from "./OrganizationUnavailablePage";

let personal = true;
let switchFailed = false;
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
vi.mock("@/tenancy/useSwitchAccess", () => ({ useSwitchAccess: () => ({ isSwitching: false, hasError: switchFailed, switchAccess }) }));
vi.mock("react-oidc-context", async () => ({ ...await vi.importActual<typeof import("react-oidc-context")>("react-oidc-context"), useAuth: () => ({ signoutRedirect }) }));

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});
afterEach(async () => {
  personal = true; switchFailed = false;
  switchAccess.mockClear(); signoutRedirect.mockClear(); cancelSignOut();
  await changeCulture("es-AR");
});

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

// K1: mientras se mudan los datos de una organización, y al terminar. Se sale recargando o con otro perfil.
describe("OrganizationUnavailablePage en mantenimiento", () => {
  function setupReload(code: "Tenancy.Tenant.Maintenance" | "Tenancy.Tenant.ReloadRequired", organizationName = "Beta S.R.L.") {
    const onReload = vi.fn();
    const view = render(<OrganizationUnavailablePage code={code} organizationName={organizationName} organizationId="beta" onReload={onReload} />,
      { wrapper: ({ children }) => <MemoryRouter><QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider></MemoryRouter> });
    return { ...view, onReload, user: userEvent.setup() };
  }

  it("dice que está en mantenimiento, vuelve a probar solo al pulsarlo y deja cambiar de perfil", async () => {
    const { container, onReload, user } = setupReload("Tenancy.Tenant.Maintenance");
    // Aparece mientras se trabaja: el lector de pantalla lo anuncia.
    expect(screen.getByRole("alert")).toContainElement(screen.getByRole("heading", { level: 1, name: "Beta S.R.L. está en mantenimiento" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nadie de la organización puede entrar por ahora. Probá de nuevo en unos minutos. Tus otros perfiles siguen funcionando.");
    expect(await axe(container)).toHaveNoViolations();
    expect(onReload).not.toHaveBeenCalled();
    // Un botón secundario: lo que se puede hacer ahora es usar otro perfil.
    expect(screen.getByRole("button", { name: "Reintentar" })).toHaveAttribute("data-variant", "outline");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onReload).toHaveBeenCalledOnce();

    expect(screen.queryByRole("button", { name: /Beta S.R.L./ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Grupo Delta/ }));
    expect(switchAccess).toHaveBeenCalledWith({ access: "business", tenantId: "delta" });
    await user.click(screen.getByRole("button", { name: /Personal.*Tu perfil personal/ }));
    expect(switchAccess).toHaveBeenLastCalledWith({ access: "consumer" });
    expect(screen.getByRole("button", { name: "Salir" })).toBeEnabled();
  });

  it("cuando terminó, lo que sigue es recargar", async () => {
    const { container, onReload, user } = setupReload("Tenancy.Tenant.ReloadRequired");
    expect(screen.getByRole("alert")).toHaveTextContent("Terminó el mantenimiento de Beta S.R.L.Recargá para ver los datos al día.");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recargar" })).toHaveAttribute("data-variant", "default");
    expect(screen.getByText("Elegí otro perfil")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it("en el teléfono el botón va a lo ancho, arriba de los perfiles", () => {
    const restore = asPhone();
    try {
      setupReload("Tenancy.Tenant.Maintenance");
      const button = screen.getByRole("button", { name: "Reintentar" });
      expect(button).toHaveClass("max-md:self-stretch");
      const profiles = screen.getByRole("list", { name: "Elegí otro perfil" });
      expect(button.compareDocumentPosition(profiles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByRole("button", { name: "Salir" })).toHaveClass("mt-auto");
    } finally {
      restore();
    }
  });

  it("si el cambio de perfil falla, vuelve a ingresar recargando", async () => {
    switchFailed = true;
    const { onReload, user } = setupReload("Tenancy.Tenant.Maintenance");
    expect(screen.queryByRole("link", { name: "Volver a ingresar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Volver a ingresar" }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it("también en inglés", async () => {
    await changeCulture("en-US");
    const { unmount } = setupReload("Tenancy.Tenant.Maintenance", "Smith & Sons");
    expect(screen.getByRole("heading", { name: "Smith & Sons is under maintenance" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("No one in this organization can sign in right now. Try again in a few minutes. Your other profiles still work.");
    unmount();
    setupReload("Tenancy.Tenant.ReloadRequired", "Smith & Sons");
    expect(screen.getByRole("heading", { name: "Maintenance is over at Smith & Sons" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Reload to see the latest data.");
    expect(screen.getByRole("button", { name: "Reload" })).toBeVisible();
  });
});

it("en mantenimiento, sin otros perfiles, no los promete", () => {
  personal = false;
  render(<OrganizationUnavailablePage code="Tenancy.Tenant.Maintenance" organizationName="Grupo Delta" organizationId="delta" onReload={vi.fn()} />,
    { wrapper: ({ children }) => <MemoryRouter><QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider></MemoryRouter> });
  expect(screen.getByText("Nadie de la organización puede entrar por ahora. Probá de nuevo en unos minutos.")).toBeVisible();
  expect(screen.queryByText("Elegí otro perfil")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Salir" })).toBeEnabled();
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
