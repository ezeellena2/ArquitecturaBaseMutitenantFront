import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n } from "@/shared/i18n";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { asPhone } from "@/test/utils/phone";
import { NotFoundPage } from "./NotFoundPage";
import { homeOf } from "@/tenancy/access";

beforeAll(async () => { await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]); });

describe("NotFoundPage", () => {
  it("reproduce el 404 de Error-Org en la banda y «Volver al inicio» principal", async () => {
    const { container } = render(<MemoryRouter><NotFoundPage homePath={homeOf("business")} /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(screen.queryByText("Puede que la hayan borrado o que la dirección esté mal.")).not.toBeInTheDocument();
    const home = screen.getByRole("link", { name: "Volver al inicio" });
    expect(home).toHaveAttribute("href", "/org");
    expect(home).toHaveAttribute("data-variant", "default");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin sesión, el título y «Volver al inicio» van juntos y centrados en todos los anchos", () => {
    render(<MemoryRouter><NotFoundPage homePath={homeOf("consumer")} standalone /></MemoryRouter>);
    const title = screen.getByRole("heading", { level: 1, name: "No encontramos esta página" });
    expect(title.parentElement).toHaveClass("items-center", "text-center");
    expect(title.parentElement).toContainElement(screen.getByRole("link", { name: "Volver al inicio" }));
  });

  it("en el teléfono lleva «No encontramos esta página» en la barra sin bajada y «Volver al inicio» (M-Error-Org e1)", async () => {
    vi.stubGlobal("innerWidth", 320);
    const restore = asPhone();
    const hideActiveSection = vi.fn();
    try {
      const { container, unmount } = render(<MemoryRouter initialEntries={["/org/no-existe"]}><AppChromeProvider value={{
        phone: true, parent: { to: "/mas", label: "Volver a Más" }, subtitle: "Grupo Delta", title: null,
        homePath: "/org", hideBottomNav: () => {}, hideActiveSection,
      }}>
        <NotFoundPage homePath={homeOf("business")} />
      </AppChromeProvider></MemoryRouter>);

      expect(screen.getByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
      expect(screen.queryByText("Grupo Delta")).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Volver a Más" })).toHaveAttribute("href", "/mas");
      const home = screen.getByRole("link", { name: "Volver al inicio" });
      expect(home).toHaveAttribute("href", "/org");
      expect(home).toHaveAttribute("data-variant", "default");
      expect(home).toHaveClass("h-11");
      expect(hideActiveSection).toHaveBeenLastCalledWith(true);
      expect(await axe(container)).toHaveNoViolations();
      unmount();
      expect(hideActiveSection).toHaveBeenLastCalledWith(false);
    } finally {
      restore();
    }
  });
});
