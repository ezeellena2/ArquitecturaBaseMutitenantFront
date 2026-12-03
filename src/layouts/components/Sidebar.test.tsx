import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { accountIdentity } from "@/auth/accountIdentity";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n } from "@/shared/i18n";
import { businessNavigation } from "../navigation/business";
import { personalNavigation } from "../navigation/personal";
import { platformNavigation } from "../navigation/platform";
import { Sidebar } from "./Sidebar";

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

describe("Sidebar", () => {
  it("Phone principal con correo de respaldo conserva máscara y raya apagada en el lateral", () => {
    const { container } = render(<MemoryRouter><Sidebar navigation={personalNavigation}
      account={accountIdentity({ displayName: null, email: "respaldo@example.test", maskedPrimaryPhone: "•••• 4521" })} context={null} collapsed={false}
      administrationOpen={false} onToggleAdministration={vi.fn()} onToggleCollapsed={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText("•••• 4521")).toBeVisible();
    expect(screen.queryByText("respaldo@example.test")).not.toBeInTheDocument();
    const avatar = container.querySelector("[data-slot='avatar']");
    expect(avatar).toHaveTextContent("—"); expect(avatar).toHaveClass("bg-[var(--s3)]");
  });
  it.each([personalNavigation, businessNavigation])("sin identidad muestra Sin dato sin inventar una inicial", (navigation) => {
    const { container } = render(<MemoryRouter><Sidebar navigation={navigation} account={accountIdentity({ displayName: null, email: null })} context={null} collapsed={false}
      administrationOpen={false} onToggleAdministration={vi.fn()} onToggleCollapsed={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText("Sin dato")).toBeVisible();
    expect(container.querySelector("[data-slot='avatar']")).toHaveTextContent("—");
  });

  it("en Plataforma Gestión queda arriba y Administración al pie, sin WhatsApp", async () => {
    const toggle = vi.fn();
    render(<MemoryRouter><Sidebar navigation={platformNavigation} account={null} context={null} collapsed={false}
      managementOpen onToggleManagement={toggle} administrationOpen={false} onToggleAdministration={vi.fn()} onToggleCollapsed={vi.fn()} /></MemoryRouter>);
    const management = screen.getByRole("button", { name: "Gestión" });
    const administration = screen.getByRole("button", { name: "Administración" });
    expect(management).toHaveAttribute("aria-expanded", "true");
    expect(management.querySelector(".lucide-chevron-right")).not.toBeNull();
    expect(administration.parentElement).toHaveClass("mt-auto");
    expect(screen.queryByText("WhatsApp")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Contraer el menú" })).toBeVisible();
    await userEvent.click(management);
    expect(toggle).toHaveBeenCalledOnce();
  });

  it("la flecha de Administración de Plataforma sigue a derecha aunque no pueda ver Gestión", () => {
    render(<MemoryRouter><Sidebar navigation={{ ...platformNavigation, management: null }} account={null} context={null} collapsed={false}
      administrationOpen onToggleAdministration={vi.fn()} onToggleCollapsed={vi.fn()} /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Administración" }).querySelector(".lucide-chevron-right")).not.toBeNull();
  });
  it("muestra Inicio, Administración aprobada, el ámbito y la identidad", async () => {
    const onToggleAdministration = vi.fn();
    const onToggleCollapsed = vi.fn();
    const { container } = render(<MemoryRouter initialEntries={["/org"]}>
      <Sidebar navigation={businessNavigation} account={accountIdentity({ displayName: "Ana", email: "ana@example.com" })} context={{ title: "Empresa A", detail: "Organización" }} collapsed={false} administrationOpen={false} onToggleAdministration={onToggleAdministration} onToggleCollapsed={onToggleCollapsed} />
    </MemoryRouter>);
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toHaveClass("w-58", "print:hidden");
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    // 173 («Criterio · Menús»): el activo lleva una barra de 2 en la marca y la letra en 600, sin la pastilla blanca.
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveClass("bg-[var(--lado-hover)]", "font-semibold", "text-[var(--marca-tx)]", "shadow-[inset_2px_0_0_var(--marca)]");
    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveClass("bg-[var(--superficie)]", "ring-1", "shadow-sm");
    const collapse = screen.getByRole("button", { name: "Contraer el menú" });
    expect(collapse).toHaveAttribute("title", "Contraer el menú");
    expect(collapse.closest("li")).toContainElement(screen.getByRole("link", { name: "Inicio" }));
    expect(screen.getByRole("link", { name: "Inicio" })).not.toContainElement(collapse);
    expect(collapse.querySelector('path[d="m8 6-6 6 6 6M15 6l-6 6 6 6M22 6l-6 6 6 6"]')).not.toBeNull();
    expect(screen.getByText("Ana")).toBeVisible();
    expect(screen.getByText("ana@example.com")).toBeVisible();
    expect(screen.getByText("Empresa A")).toBeVisible();
    expect(screen.getByRole("button", { name: "Administración" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Administración" }));
    expect(onToggleAdministration).toHaveBeenCalledOnce();
    await userEvent.click(collapse);
    expect(onToggleCollapsed).toHaveBeenCalledOnce();
    expect(await axe(container, { rules: { region: { enabled: false } } })).toHaveNoViolations();
  });

  // Decisión 292 («Criterio · Menús»): «⋘» en el renglón de Inicio y «⋙» debajo del ícono de Inicio cuando está contraído,
  // visibles también con Administración u otro panel abierto, sin flecha redonda en el borde del menú.
  it("mantiene «⋘» con un panel abierto y pasa a «⋙» debajo de Inicio al contraerse, con teclado y axe", async () => {
    const user = userEvent.setup();
    const onToggleCollapsed = vi.fn();
    const { container, rerender } = render(<MemoryRouter initialEntries={["/org/usuarios"]}>
      <Sidebar navigation={businessNavigation} account={accountIdentity({ displayName: "Ana", email: "ana@example.com" })}
        context={{ title: "Empresa A", detail: "Organización" }} collapsed={false} administrationOpen
        onToggleAdministration={vi.fn()} onToggleCollapsed={onToggleCollapsed} />
    </MemoryRouter>);

    const collapse = screen.getByRole("button", { name: "Contraer el menú" });
    expect(collapse).not.toHaveClass("rounded-full", "-right-3.5");
    collapse.focus();
    await user.keyboard("{Enter}");
    expect(onToggleCollapsed).toHaveBeenCalledTimes(1);
    expect(await axe(container, { rules: { region: { enabled: false } } })).toHaveNoViolations();

    rerender(<MemoryRouter initialEntries={["/org/usuarios"]}>
      <Sidebar navigation={businessNavigation} account={accountIdentity({ displayName: "Ana", email: "ana@example.com" })}
        context={{ title: "Empresa A", detail: "Organización" }} collapsed administrationOpen
        onToggleAdministration={vi.fn()} onToggleCollapsed={onToggleCollapsed} />
    </MemoryRouter>);

    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toHaveClass("w-16");
    const home = screen.getByRole("link", { name: "Inicio" });
    const expand = screen.getByRole("button", { name: "Expandir el menú" });
    expect(expand).toHaveAttribute("title", "Expandir el menú");
    expect(expand.querySelector('path[d="m2 6 6 6-6 6M9 6l6 6-6 6M16 6l6 6-6 6"]')).not.toBeNull();
    expect(home.compareDocumentPosition(expand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expand.focus();
    await user.keyboard(" ");
    expect(onToggleCollapsed).toHaveBeenCalledTimes(2);
    expect(await axe(container, { rules: { region: { enabled: false } } })).toHaveNoViolations();
  });

  // «Criterio · Menús» (v92): opciones de 32 separadas por 2 px, con la línea fina adentro de ese espacio (34 de una a
  // otra); Administración con su escudo y ›; abierta, en blanco con ‹, como la opción en la que estás.
  it("separa las opciones con una línea fina en el espacio entre ellas y marca Administración abierta", () => {
    const props = { account: null, context: null, collapsed: false, onToggleAdministration: vi.fn(), onToggleCollapsed: vi.fn() };
    const { rerender } = render(<MemoryRouter initialEntries={["/"]}><Sidebar {...props} navigation={personalNavigation} administrationOpen={false} /></MemoryRouter>);
    const items = screen.getAllByRole("listitem");
    expect(items[0].parentElement).toHaveClass("gap-0.5");
    expect(items[0]).not.toHaveClass("before:h-px");
    expect(items[1]).toHaveClass("relative", "before:absolute", "before:-top-0.5", "before:h-px", "before:bg-[var(--lado-borde)]");
    expect(items[1]).not.toHaveClass("border-t", "pt-0.5");

    rerender(<MemoryRouter initialEntries={["/org"]}><Sidebar {...props} navigation={businessNavigation} administrationOpen={false} /></MemoryRouter>);
    const closed = screen.getByRole("button", { name: "Administración" });
    // El escudo con la tilde del tablero (ShieldCheckIcon), no el de lucide.
    expect(closed.querySelector('path[d="M12 3.5 5 6v5.5c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6Z"]')).not.toBeNull();
    expect(closed.querySelector(".lucide-chevron-right")).not.toBeNull();
    // Las opciones que no están activas van en el gris del marco (--lado-t2), como en el lienzo.
    expect(closed).toHaveClass("min-h-8", "text-[var(--lado-t2)]");

    rerender(<MemoryRouter initialEntries={["/org"]}><Sidebar {...props} navigation={businessNavigation} administrationOpen /></MemoryRouter>);
    const open = screen.getByRole("button", { name: "Administración" });
    // 173 («Criterio · Menús»): el activo lleva una barra de 2 en la marca y la letra en 600, sin la pastilla blanca.
    expect(open).toHaveClass("bg-[var(--lado-hover)]", "font-semibold", "text-[var(--marca-tx)]", "shadow-[inset_2px_0_0_var(--marca)]");
    expect(open).not.toHaveClass("bg-[var(--superficie)]", "ring-1", "shadow-sm");
    expect(open.querySelector(".lucide-chevron-left")).not.toBeNull();
  });


});
