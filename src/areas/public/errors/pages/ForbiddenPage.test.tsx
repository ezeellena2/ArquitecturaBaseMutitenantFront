import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n } from "@/shared/i18n";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { PhoneHomeSheet } from "@/shared/ui/app/PhoneHomeSheet";
import { ForbiddenState } from "@/shared/ui/ForbiddenPage";
import { asPhone } from "@/test/utils/phone";
import { ForbiddenPage } from "./ForbiddenPage";
import { homeOf } from "@/tenancy/access";

beforeAll(async () => { await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]); });

describe("ForbiddenPage", () => {
  it("reproduce el 403 de Error-Org con el nombre de la pantalla y vuelve al inicio", async () => {
    const { container } = render(<MemoryRouter initialEntries={["/org/auditoria"]}><AppChromeProvider value={{
      phone: false, parent: null, subtitle: null, title: "Auditoría", homePath: "/org", hideBottomNav: () => {},
    }}>
      <ForbiddenPage organizationName="Grupo Delta" homePath={homeOf("business")} />
    </AppChromeProvider></MemoryRouter>);

    expect(screen.getByRole("heading", { level: 1, name: "Auditoría" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    expect(screen.queryByText(/pedíselo a quien administra/i)).not.toBeInTheDocument();
    const home = screen.getByRole("link", { name: "Volver al inicio" });
    expect(home).toHaveAttribute("href", "/org");
    expect(home).toHaveAttribute("data-variant", "outline");
    expect(home).toHaveAttribute("data-size", "sm");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en una pantalla hija lleva «‹» a la pantalla madre y mantiene «Volver al inicio» (Error-Org e1)", async () => {
    const { container } = render(<MemoryRouter initialEntries={["/org/roles/nuevo"]}><AppChromeProvider value={{
      phone: false, parent: null, subtitle: null, title: "Roles y permisos",
      childBack: { to: "/org/roles", label: "Volver a Roles y permisos" }, homePath: "/org", hideBottomNav: () => {},
    }}>
      <ForbiddenPage homePath={homeOf("business")} />
    </AppChromeProvider></MemoryRouter>);

    expect(screen.getByRole("heading", { level: 1, name: "Roles y permisos" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver a Roles y permisos" })).toHaveAttribute("href", "/org/roles");
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    expect(screen.getByRole("link", { name: "Volver al inicio" })).toHaveAttribute("href", "/org");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en Inicio dice solo «No tenés permiso.» sin repetir «Volver al inicio» (Error-Org e2)", async () => {
    const { container } = render(<MemoryRouter initialEntries={["/org"]}><AppChromeProvider value={{
      phone: false, parent: null, subtitle: null, title: "Inicio", homePath: "/org", hideBottomNav: () => {},
    }}>
      <ForbiddenPage homePath={homeOf("business")} />
    </AppChromeProvider></MemoryRouter>);

    expect(screen.getByRole("heading", { level: 1, name: "Inicio" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    expect(screen.queryByRole("link", { name: "Volver al inicio" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en el teléfono lleva la barra con ‹ y el nombre de la pantalla, y apaga la marca de la barra inferior a 320 y 390 (M-Error-Org e0 y e3)", async () => {
    vi.stubGlobal("innerWidth", 320);
    const restore = asPhone();
    const hideActiveSection = vi.fn();
    try {
      const { container, unmount } = render(<MemoryRouter initialEntries={["/org/auditoria"]}><AppChromeProvider value={{
        phone: true, parent: { to: "/mas", label: "Volver a Más" }, subtitle: "Administración", title: "Auditoría",
        homePath: "/org", hideBottomNav: () => {}, hideActiveSection,
      }}>
        <ForbiddenPage organizationName="Grupo Delta" homePath={homeOf("business")} />
      </AppChromeProvider></MemoryRouter>);

      expect(screen.getByRole("heading", { level: 1, name: "Auditoría" })).toBeVisible();
      expect(screen.getByText("Administración")).toBeVisible();
      expect(screen.getByRole("link", { name: "Volver a Más" })).toHaveAttribute("href", "/mas");
      expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
      const home = screen.getByRole("link", { name: "Volver al inicio" });
      expect(home).toHaveAttribute("data-variant", "outline");
      expect(home).toHaveClass("h-11");
      expect(hideActiveSection).toHaveBeenLastCalledWith(true);
      expect(await axe(container)).toHaveNoViolations();
      unmount();
      expect(hideActiveSection).toHaveBeenLastCalledWith(false);
    } finally {
      restore();
    }
  });

  it("en el teléfono en Inicio de organización muestra la cabecera de billetera y deja Inicio activo (M-Error-Org e4)", async () => {
    const restore = asPhone();
    const hideActiveSection = vi.fn();
    try {
      const { container } = render(<MemoryRouter initialEntries={["/org"]}><AppChromeProvider value={{
        phone: true, parent: null, subtitle: "Grupo Delta", title: "Inicio", homePath: "/org",
        hideBottomNav: () => {}, hideActiveSection,
        phoneHomeSheet: (content, fallbackName) => <PhoneHomeSheet greeting="Hola, Valentina" organizationName={fallbackName ?? "Grupo Delta"}>{content}</PhoneHomeSheet>,
      }}>
        <ForbiddenPage organizationName="Grupo Delta" homePath={homeOf("business")} />
      </AppChromeProvider></MemoryRouter>);

      expect(screen.getByText("Hola, Valentina")).toBeVisible();
      expect(screen.getByRole("heading", { level: 1, name: "Grupo Delta" })).toBeVisible();
      expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
      expect(screen.queryByRole("link", { name: "Volver al inicio" })).not.toBeInTheDocument();
      expect(hideActiveSection).not.toHaveBeenCalled();
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  it("el vacío embebido para paneles o diálogos dice «No tenés permiso.» (Error-Org e6 y M-Error-Org e7)", async () => {
    const { container } = render(<ForbiddenState />);
    expect(screen.getByRole("status")).toHaveTextContent("No tenés permiso.");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
