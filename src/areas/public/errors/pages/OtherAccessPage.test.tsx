import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n } from "@/shared/i18n";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { consumerWithOrganizations } from "@/test/mocks/currentUsers";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { OtherAccessPage } from "./OtherAccessPage";

beforeAll(async () => { await configureI18n(referenceDataFixture().cultures); });

// Tableros M-Otro-Acceso y M-Otro-Acceso-Persona, como M-Error-Org: mientras se ve, la barra de abajo no marca ninguna
// sección (antes quedaba marcado «Más»).
describe("Otro acceso en el teléfono", () => {
  it("la barra de abajo no marca ninguna sección", async () => {
    const hideActiveSection = vi.fn();
    const { container, unmount } = renderWithProviders(<MemoryRouter>
      <AppChromeProvider value={{ phone: true, parent: null, subtitle: null, title: "Inicio", hideBottomNav: () => {}, hideActiveSection }}>
        <OtherAccessPage target="consumer" returnTo="/mensajes" organizations={[]} />
      </AppChromeProvider>
    </MemoryRouter>, { as: "business-admin" });

    expect(await screen.findByRole("heading", { level: 1, name: "Este link es de tu perfil personal" })).toBeVisible();
    expect(await screen.findByRole("group", { name: "Cambio de perfil" })).toHaveTextContent("Empresa APersonal");
    expect(hideActiveSection).toHaveBeenLastCalledWith(true);
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    expect(hideActiveSection).toHaveBeenLastCalledWith(false);
  });
});

it("V7E actualiza el destino al retirar la primera organización", async () => {
  const [first] = consumerWithOrganizations.organizations;
  const second = { ...first, id: "empresa-b", name: "Empresa B" };
  const page = (organizations: typeof consumerWithOrganizations.organizations) => <MemoryRouter>
    <OtherAccessPage target="business" returnTo="/org/usuarios" organizations={organizations} />
  </MemoryRouter>;
  const { rerender } = renderWithProviders(page([first, second]), { as: "consumer-with-organizations" });
  const change = await screen.findByRole("group", { name: "Cambio de perfil" });
  expect(change).toHaveTextContent("PersonalEmpresa A");
  rerender(page([second]));
  expect(change).toHaveTextContent("PersonalEmpresa B");
  expect(screen.queryByText(/Empresa A/)).not.toBeInTheDocument();
  rerender(page([]));
  expect(screen.getByRole("button", { name: "Entrar como empresa" })).toBeDisabled();
});
