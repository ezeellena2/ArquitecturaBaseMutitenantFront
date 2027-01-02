import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router";
import { Shield } from "lucide-react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { businessNavigation } from "../navigation/business";
import { platformNavigation } from "../navigation/platform";
import type { NavigationPanel } from "../navigation/types";
import { AdminPanel } from "./AdminPanel";

const futurePanel: NavigationPanel = { labelKey: "navigation.administration", icon: Shield, links: [] };

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

describe("AdminPanel", () => {
  it("conserva grupos del núcleo, luego el módulo y la fila de cierre del tablero", () => {
    const core = businessNavigation.administration!;
    const panel: NavigationPanel = { ...core, sections: [...core.sections ?? [],
      { labelKey: "navigation.organizations", icon: Shield, moreGroup: true, links: [{ path: "/modulo-de-prueba", labelKey: "navigation.organizations", icon: Shield }] }] };
    render(<MemoryRouter initialEntries={["/org/auditoria"]}><AdminPanel panel={panel} open onClose={vi.fn()} /></MemoryRouter>);
    const links = within(screen.getByRole("navigation", { name: "Administración" })).getAllByRole("link");
    expect(links.at(0)).toHaveTextContent("Gestión de usuarios");
    expect(links.at(-2)).toHaveTextContent("Organizaciones");
    expect(links.at(-1)).toHaveTextContent("Auditoría");
    expect(screen.getByRole("link", { name: "Página pública" }).compareDocumentPosition(links.at(-2)!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("Administración de Plataforma va en grupos con título y rótulos cortos; los módulos, al final", () => {
    const core = platformNavigation.administration!;
    const forms = { path: "/plataforma/formularios/configuracion", labelKey: "navigation.settings", panelHeading: "navigation.groups.settings", panelLabelKey: "navigation.groups.forms", icon: Shield };
    const panel: NavigationPanel = { ...core, links: [...core.links, forms], sections: [
      { labelKey: "navigation.organizations", icon: Shield, moreGroup: true, links: [{ path: "/modulo-de-prueba", labelKey: "navigation.organizations", icon: Shield }] }] };
    render(<MemoryRouter initialEntries={["/plataforma/configuracion"]}><AdminPanel panel={panel} open onClose={vi.fn()} /></MemoryRouter>);
    const options = (name: string) => within(screen.getByRole("region", { name })).getAllByRole("link").map((link) => link.textContent);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Seguimiento", "Configuración", "Módulos"]);
    expect(options("Seguimiento")).toEqual(["Auditoría", "Trabajos"]);
    expect(options("Configuración")).toEqual(["General", "Documentos legales", "Formularios"]);
    expect(options("Módulos")).toEqual(["Organizaciones"]);
    expect(screen.getByRole("link", { name: "General" })).toHaveAttribute("aria-current", "page");
  });
  it("el panel Gestión tiene su propio cierre y marca Cuentas al abrir su ficha", async () => {
    const onClose = vi.fn();
    render(<MemoryRouter initialEntries={["/plataforma/cuentas/ana"]}><AdminPanel panel={platformNavigation.management ?? null} open onClose={onClose} /></MemoryRouter>);
    const panel = screen.getByRole("navigation", { name: "Gestión" });
    expect(within(panel).getByRole("link", { name: "Cuentas" })).toHaveAttribute("aria-current", "page");
    expect(within(panel).getByRole("link", { name: "Organizaciones" })).not.toHaveAttribute("aria-current");
    await userEvent.click(screen.getByRole("button", { name: "Cerrar Gestión" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("con un panel configurado abre y cierra con ‹", async () => {
    const onClose = vi.fn();
    render(<MemoryRouter><AdminPanel panel={futurePanel} open onClose={onClose} /></MemoryRouter>);
    expect(screen.getByRole("navigation", { name: "Administración" })).toHaveClass("w-[16.4375rem]", "bg-[var(--panel)]", "print:hidden");
    expect(screen.getByRole("button", { name: "Cerrar Administración" })).toHaveClass("size-7.5");
    expect(screen.queryByRole("link", { name: "Usuarios" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar Administración" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("marca la sección activa, con ícono en cada opción y una línea fina entre ellas", () => {
    render(<MemoryRouter initialEntries={["/org/auditoria"]}><AdminPanel panel={businessNavigation.administration} open onClose={vi.fn()} /></MemoryRouter>);
    const panel = screen.getByRole("navigation", { name: "Administración" });
    const audit = within(panel).getByRole("link", { name: "Auditoría" });
    expect(audit).toHaveAttribute("aria-current", "page");
    // La marca de selección es independiente del foco de teclado.
    expect(audit).toHaveClass("bg-[var(--lado-hover)]", "font-semibold", "text-[var(--marca-tx)]", "menu-activo");
    expect(audit).not.toHaveClass("bg-[var(--superficie)]", "ring-1", "shadow-sm");
    expect(within(panel).getByRole("link", { name: "Empresas" })).not.toHaveAttribute("aria-current");
    for (const name of ["Gestión de usuarios", "Empresas", "Configuración", "Página pública", "Auditoría"]) {
      expect(within(panel).getByRole("link", { name }).querySelector("svg")).not.toBeNull();
    }
    const [first, ...rest] = within(panel).getAllByRole("listitem");
    expect(first).not.toHaveClass("before:h-px");
    expect(first.parentElement).toHaveClass("menu-lista");
    for (const item of rest) {
      expect(item).toHaveClass("px-2.5", "py-1");
    }
  });

  // Lienzo v102 («Criterio · Menús»): un grupo arranca abierto solo si estás en una de sus pantallas; si no, cerrado,
  // con la flechita a la derecha, y lleva a su primera opción. Los hijos van con 18 de sangría y 10 de relleno, 8 px
  // debajo del grupo.
  it("abre solo el grupo de la pantalla en la que estás; los demás llevan a su primera opción", () => {
    const { unmount } = render(<MemoryRouter initialEntries={["/org/usuarios"]}><AdminPanel panel={businessNavigation.administration} open onClose={vi.fn()} /></MemoryRouter>);
    const group = screen.getByRole("button", { name: "Gestión de usuarios" });
    expect(group).toHaveAttribute("aria-expanded", "true");
    expect(group).toHaveClass("font-semibold", "text-[var(--t1)]");
    const children = screen.getByRole("link", { name: "Roles y permisos" }).closest("ul");
    expect(children).toHaveClass("mt-2", "ml-4.5", "menu-lista", "pl-2.5");
    unmount();

    render(<MemoryRouter initialEntries={["/org/empresas"]}><AdminPanel panel={businessNavigation.administration} open onClose={vi.fn()} /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: "Gestión de usuarios" })).not.toBeInTheDocument();
    const closed = screen.getByRole("link", { name: "Gestión de usuarios" });
    expect(closed).toHaveAttribute("href", "/org/usuarios");
    expect(closed).not.toHaveAttribute("aria-expanded");
    expect(closed.querySelector(".-rotate-90")).not.toBeNull();
    expect(screen.queryByRole("link", { name: "Roles y permisos" })).not.toBeInTheDocument();
  });

  it("lo que cerrás o abrís a mano vale mientras estás en esa pantalla", async () => {
    render(<MemoryRouter initialEntries={["/org/roles"]}>
      <AdminPanel panel={businessNavigation.administration} open onClose={vi.fn()} />
      <Link to="/org/usuarios">{"Ir a Usuarios"}</Link>
    </MemoryRouter>);
    const group = screen.getByRole("button", { name: "Gestión de usuarios" });
    await userEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Roles y permisos" })).not.toBeInTheDocument();
    await userEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(screen.getByRole("link", { name: "Ir a Usuarios" }));
    expect(screen.getByRole("button", { name: "Gestión de usuarios" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Roles y permisos" })).toBeVisible();
  });

  it("en una ruta hija marca la opción de la que sale", () => {
    render(<MemoryRouter initialEntries={["/org/usuarios/abc"]}><AdminPanel panel={businessNavigation.administration} open onClose={vi.fn()} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Usuarios" })).toHaveAttribute("aria-current", "page");
  });


});
