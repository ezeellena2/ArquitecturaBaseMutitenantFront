import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { House } from "lucide-react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { AppBar, AppBarBellProvider, AppIconButton } from "./AppBar";
import { AppChromeProvider } from "./AppChrome";
import { AppNoticesProvider } from "./AppNotices";
import { BottomNav } from "./BottomNav";
import { Fab } from "./Fab";
import { FixedActions } from "./FixedActions";
import { ListCard, ListRow, RowAvatar } from "./ListRow";
import { GroupTitle, SettingsGroup, SettingsItem } from "./SettingsGroup";

// Tableros M-* (.ap-* del lienzo): las piezas del marco de app del teléfono.
describe("marco de app del teléfono", () => {
  it("la barra de arriba lleva el título grande, o ‹ y el título de 20 en una pantalla interna", () => {
    const { rerender } = render(<MemoryRouter><AppBar title="Más" subtitle="Grupo Delta" /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Más" })).toHaveClass("text-[1.5rem]", "font-bold");
    expect(screen.getByText("Grupo Delta")).toHaveClass("text-[0.78125rem]", "text-[var(--t3)]");
    expect(screen.getByRole("heading", { level: 1 }).closest("header")).toHaveClass("min-h-15");

    rerender(<MemoryRouter><AppBar title="Usuarios" subtitle="Administración" back={{ to: "/org/mas", label: "Volver a Más" }}
      actions={<AppIconButton label="Buscar"><House /></AppIconButton>} /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Usuarios" })).toHaveClass("text-[1.25rem]");
    // M-* (.ap-bar h1 y .sub): el título con interlineado 1.15 y la bajada con el normal, pegada al título. tailwind-merge
    // borraba el interlineado del título si iba antes del tamaño.
    expect(screen.getByRole("heading", { level: 1, name: "Usuarios" })).toHaveClass("leading-[1.15]");
    expect(screen.getByText("Administración")).toHaveClass("leading-[normal]");
    expect(screen.getByRole("link", { name: "Volver a Más" })).toHaveAttribute("href", "/org/mas");
    expect(screen.getByRole("button", { name: "Buscar" })).toHaveClass("size-11", "rounded-full");
  });

  // M-Filas-Base2 a 320 (174, el texto entero): el título baja la letra lo justo para entrar en el lugar que le dejan las
  // acciones, hasta 16 px; recién ahí se corta con «…». jsdom no mide: el ancho del título sale de su letra.
  it("el título baja la letra lo justo para entrar entero, hasta 16 px", () => {
    const room = { width: 150 };
    const scroll = vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(function (this: Element) {
      return this instanceof HTMLHeadingElement ? (Number.parseFloat(this.style.fontSize) || 24) * 8 : 0;
    });
    const client = vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
      return this instanceof HTMLHeadingElement ? room.width : 0;
    });
    try {
      const { unmount } = render(<MemoryRouter><AppBar title="Organizaciones" /></MemoryRouter>);
      expect(screen.getByRole("heading", { level: 1 }).style.fontSize).toBe("18px");
      unmount();
      room.width = 100;
      render(<MemoryRouter><AppBar title="Contactos" /></MemoryRouter>);
      expect(screen.getByRole("heading", { level: 1 }).style.fontSize).toBe("16px");
      expect(screen.getByRole("heading", { level: 1 })).toHaveClass("truncate");
    } finally {
      scroll.mockRestore();
      client.mockRestore();
    }
  });

  it("la barra de abajo marca la sección y «Más» lleva la inicial", () => {
    render(<MemoryRouter><BottomNav label="Secciones" items={[
      { key: "home", label: "Inicio", to: "/org", icon: <House />, active: false },
      { key: "more", label: "Más", to: "/org/mas", avatar: "L", active: true },
    ]} /></MemoryRouter>);

    const nav = screen.getByRole("navigation", { name: "Secciones" });
    expect(nav).toHaveClass("grid", "border-t");
    // Partes iguales; una palabra que no entra en la suya la ensancha en vez de partirse, y ninguna baja de 44.
    expect(nav).toHaveClass("grid-flow-col", "auto-cols-[minmax(min-content,1fr)]");
    // A 320 dos palabras largas no entran juntas: ahí sí se parten, con guion, y la página no se ensancha.
    expect(nav).toHaveClass("max-[22.5rem]:auto-cols-auto");
    expect(screen.getByText("Inicio")).toHaveClass("max-[22.5rem]:hyphens-auto", "max-[22.5rem]:wrap-anywhere");
    expect(screen.getByText("Inicio")).not.toHaveClass("wrap-anywhere");
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveClass("min-w-11");
    expect(screen.getByRole("link", { name: "Más" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Más" })).toHaveClass("text-[var(--marca-tx)]", "font-semibold");
    // 173: la inicial va en un cuadrado relleno de la marca, sin círculo ni degradé, como en la compu.
    expect(screen.getByText("L")).toHaveAttribute("data-slot", "avatar");
    expect(screen.getByText("L")).toHaveClass("size-6.5", "rounded-[0.5rem]", "bg-[var(--marca)]");
    expect(screen.getByText("L")).not.toHaveClass("rounded-full");
    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");
  });

  it("crear es un «+» flotante de 56 con nombre", async () => {
    const onClick = vi.fn();
    render(<MemoryRouter><Fab label="Invitar usuario" onClick={onClick} /></MemoryRouter>);
    const fab = screen.getByRole("button", { name: "Invitar usuario" });
    expect(fab).toHaveClass("fixed", "size-14", "rounded-2xl", "border-[var(--marca-boton-borde)]", "bg-[var(--marca-boton)]", "text-[var(--marca-boton-tx)]");
    // Tableros M-Usuarios y M-Empresa (.ap-fab): a 25 de la línea de arriba de la barra de abajo (que mide 68 sin la raya
    // de inicio), no a 16.
    // Con un aviso a la vista sube a 13 por encima de él (M-WA-Difusiones); lo mide toastClearance.ts.
    expect(fab).toHaveClass("bottom-[max(calc(5.8125rem+env(safe-area-inset-bottom)),calc(var(--sobre-los-avisos,0px)+0.8125rem))]");
    // Es `fixed`: Chrome lo repetiría en cada hoja impresa (KAN-106).
    expect(fab).toHaveClass("print:hidden");
    await userEvent.click(fab);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("la acción fija va abajo con botones de 50 y esconde la barra de abajo", () => {
    const hideBottomNav = vi.fn();
    const { unmount } = render(<AppChromeProvider value={{ phone: true, parent: null, subtitle: null, hideBottomNav }}>
      <FixedActions><button type="button">{"Guardar cambios"}</button></FixedActions>
    </AppChromeProvider>);
    expect(screen.getByRole("button", { name: "Guardar cambios" }).parentElement).toHaveClass("sticky", "bottom-0", "border-t", "[&>*]:h-12.5");
    expect(hideBottomNav).toHaveBeenLastCalledWith(true);
    unmount();
    expect(hideBottomNav).toHaveBeenLastCalledWith(false);
  });

  it("una fila de borde a borde lleva hasta tres líneas y una línea fina debajo", () => {
    render(<ul><ListRow leading={<span>{"T"}</span>} title="Tomás Acosta" lines={["tomas@delta.test", "Activo · Delta S.A."]} /></ul>);
    const row = screen.getByRole("listitem");
    expect(row).toHaveClass("relative", "py-3", "pl-4", "after:bg-[var(--borde)]");
    expect(screen.getByText("Tomás Acosta")).toHaveClass("text-[0.96875rem]", "font-medium");
    // Con un círculo a la izquierda es la fila de una persona (M-Usuarios, .w-conv): el correo en gris claro y la
    // tercera línea en 12,5.
    expect(screen.getByText("tomas@delta.test")).toHaveClass("text-[0.875rem]", "text-[var(--t3)]");
    expect(screen.getByText("Activo · Delta S.A.")).toHaveClass("text-[0.78125rem]", "text-[var(--t3)]");
  });

  // A 320 (sin tablero propio) se lee como el de 390: el texto entero, partido entre palabras (174), y el dato de la
  // derecha debajo del título para no apretarlo.
  it("a 320, una fila no corta su texto y baja la fecha debajo del título", () => {
    render(<ul><ListRow leading={<span>{"L"}</span>} title="Lucía Fernández" meta="27/09/2026 09:50" lines={["lucia@delta.test", "Activa"]} /></ul>);
    for (const text of ["Lucía Fernández", "lucia@delta.test", "Activa"]) expect(screen.getByText(text)).not.toHaveClass("truncate");
    expect(screen.getByText("Lucía Fernández").parentElement).toHaveClass("max-[22.5rem]:flex-col");
  });

  // Decisión 291 (Criterio-Tablas): los datos de una tarjeta van en la pieza común `DetailGrid` (2fr/3fr), un par por renglón,
  // de modo que también a 320 cada etiqueta y su valor tienen su columna sin apilarse de a dos por fila.
  it("los datos de una tarjeta usan la pieza común DetailGrid (2fr/3fr)", () => {
    render(<ul><ListCard title="Tomás Acosta" fields={[{ label: "Rol en la empresa", value: "Administrador" }, { label: "Estado", value: "Activo" }]} /></ul>);
    expect(screen.getByText("Administrador").closest("dl")).toHaveClass("grid-cols-[minmax(min-content,2fr)_3fr]");
  });

  it("el subtítulo de la barra de arriba va entero", () => {
    render(<MemoryRouter><AppBar title="Delta S.A." subtitle="CUIT 30-71234567-1 · Buenos Aires (GMT−3)" /></MemoryRouter>);
    expect(screen.getByText("CUIT 30-71234567-1 · Buenos Aires (GMT−3)")).not.toHaveClass("truncate");
  });

  // M-Usuarios: una invitación sin nombre lleva «@» si es por correo y el teléfono si es por teléfono.
  it("el cuadrado de una invitación por teléfono lleva el teléfono", () => {
    const { container, rerender } = render(<RowAvatar name="" invitation phone />);
    expect(container.querySelector("[data-slot=avatar] svg")).not.toBeNull();
    expect(container).not.toHaveTextContent("@");
    rerender(<RowAvatar name="" invitation />);
    expect(container.querySelector("[data-slot=avatar] svg")).toBeNull();
    expect(container).toHaveTextContent("@");
  });

  it("los ajustes van en grupos blancos con su título arriba", () => {
    render(<MemoryRouter>
      <GroupTitle action={<a href="/x">{"Sumar empresa"}</a>}>{"Empresas"}</GroupTitle>
      <SettingsGroup label="Empresas"><SettingsItem title="Delta S.A." detail="Solo lectura" to="/org/empresas/1" /></SettingsGroup>
    </MemoryRouter>);
    expect(screen.getByText("Empresas", { selector: "span" })).toHaveClass("text-[0.84375rem]", "font-semibold");
    // .ap-gtit: con el interlineado normal; con el 1.5 de la página, cada grupo bajaba 4 px.
    expect(screen.getByText("Empresas", { selector: "span" }).parentElement).toHaveClass("leading-[normal]");
    expect(screen.getByRole("list", { name: "Empresas" })).toHaveClass("rounded-[0.875rem]", "bg-[var(--superficie)]");
    expect(screen.getByRole("link", { name: /Delta S.A./ })).toHaveClass("min-h-14");
  });

  // Tableros M-Cuentas, M-WA-Chats y M-Mas-Plat: la campana del marco va al final de la barra, solo sin ‹.
  it("la barra lleva al final la campana del marco, salvo en una pantalla interna", () => {
    const bell = <a href="/avisos">{"Avisos"}</a>;
    const { rerender } = render(<MemoryRouter><AppBarBellProvider value={bell}>
      <AppBar title="Cuentas" actions={<AppIconButton label="Buscar"><House /></AppIconButton>} />
    </AppBarBellProvider></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Buscar" }).parentElement!.nextElementSibling).toBe(screen.getByRole("link", { name: "Avisos" }));

    rerender(<MemoryRouter><AppBarBellProvider value={bell}>
      <AppBar title="Usuarios" back={{ to: "/mas", label: "Volver a Más" }} />
    </AppBarBellProvider></MemoryRouter>);
    expect(screen.queryByRole("link", { name: "Avisos" })).not.toBeInTheDocument();
  });

  // KAN-106: en papel la barra lleva solo el título y su bajada; la regla de impresión esconde todo lo demás que cuelga de
  // ella (‹, herramientas, acciones y campana) y la (i) junto al título.
  it("al imprimir, la barra deja solo el título y su bajada", () => {
    const bell = <a href="/avisos">{"Avisos"}</a>;
    const { rerender } = render(<MemoryRouter><AppBarBellProvider value={bell}>
      <AppBar title="Cuentas" subtitle="Plataforma" leading={<span data-testid="herramientas" />} titleHelp={<button type="button">{"Ayuda"}</button>}
        actions={<AppIconButton label="Buscar"><House /></AppIconButton>} />
    </AppBarBellProvider></MemoryRouter>);
    const bar = screen.getByRole("heading", { level: 1, name: "Cuentas" }).closest("header")!;
    expect(bar).toHaveClass("print:[&>*:not([data-slot=app-bar-title])]:hidden");
    const title = bar.querySelector(":scope > [data-slot='app-bar-title']");
    expect(title).toContainElement(screen.getByRole("heading", { level: 1, name: "Cuentas" }));
    expect(title).toHaveTextContent("Plataforma");
    const printed = [...bar.children].filter((child) => child.matches("[data-slot='app-bar-title']"));
    expect(printed).toEqual([title]);
    for (const control of [screen.getByTestId("herramientas"), screen.getByRole("button", { name: "Buscar" }), screen.getByRole("link", { name: "Avisos" })]) {
      expect(title).not.toContainElement(control);
    }
    expect(screen.getByRole("button", { name: "Ayuda" }).parentElement).toHaveClass("print:[&>:not(h1)]:hidden");

    rerender(<MemoryRouter><AppBar title="Usuarios" back={{ to: "/mas", label: "Volver a Más" }} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Volver a Más" }).parentElement).toHaveClass("print:[&>*:not([data-slot=app-bar-title])]:hidden");
    expect(screen.getByRole("link", { name: "Volver a Más" }).closest("[data-slot='app-bar-title']")).toBeNull();
  });

  // Tablero M-Avisos: lo que sigue pasando (sin conexión) va debajo de la barra de la pantalla.
  it("la barra aloja debajo los avisos que siguen pasando", () => {
    const release = vi.fn();
    const claim = vi.fn(() => release);
    const { unmount } = render(<MemoryRouter><AppNoticesProvider value={{ notices: <p>{"Sin conexión"}</p>, claim }}>
      <AppBar title="Configuración" />
    </AppNoticesProvider></MemoryRouter>);

    expect(screen.getByRole("heading", { level: 1 }).closest("header")!.nextElementSibling).toHaveTextContent("Sin conexión");
    expect(claim).toHaveBeenCalledOnce();
    unmount();
    expect(release).toHaveBeenCalledOnce();
  });
});
