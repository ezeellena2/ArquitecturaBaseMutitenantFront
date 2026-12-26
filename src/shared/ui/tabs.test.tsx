import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense, use, useState } from "react";
import { createMemoryRouter, Link, MemoryRouter, RouterProvider, useNavigate } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { asPhone } from "@/test/utils/phone";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { ConfirmDialog } from "./ConfirmDialog";
import { Page } from "./Page";

// La cantidad pasa por NumberText; acá basta un formato que la deje igual.
vi.mock("@/shared/format/useFormat", () => ({ useFormat: () => ({ isLoading: false, formatInteger: (value: number) => String(value) }) }));

// La ficha con dos grupos: `Page` arma la barra con las piezas de tabs.tsx.
function CompanyGroups() {
  const [value, setValue] = useState("members");
  return <MemoryRouter><Page title="Delta S.A." tabs={{ label: "Secciones de la empresa", value, onValueChange: setValue, items: [
    { value: "members", label: "Miembros", count: 6, content: "Lista de miembros" },
    { value: "roles", label: "Roles", count: 3, content: "Lista de roles" },
  ] }} /></MemoryRouter>;
}

/** Las pestañas de un formulario: cada una es otra ruta. La nueva puede pasar por una carga sin pestañas, y la de antes, tener cambios. */
function FormScreen({ tab, loads, dirty = false }: { tab: "design" | "rules"; loads?: boolean; dirty?: boolean }) {
  const navigate = useNavigate();
  const guard = useUnsavedChangesGuard(dirty);
  const [loading, setLoading] = useState(loads);
  return <>
    <Link to="/rules">{"Ir a las reglas"}</Link>
    <button type="button" onClick={() => setLoading((now) => !now)}>{loading ? "Terminar la carga" : "Volver a cargar"}</button>
    {loading ? <Page title="Cargando" /> : <Page title="Visita" tabs={{ label: "Secciones", value: tab, onValueChange: (next) => void navigate(`/${next}`), items: [
      { value: "design", label: "Diseño", content: "Lo que se pregunta" }, { value: "rules", label: "Reglas", content: "Lo que pasa después" }] }} />}
    <ConfirmDialog open={guard.isBlocked} onOpenChange={(open) => { if (!open) guard.stay(); }} title="¿Salir sin guardar?"
      cancelLabel="Seguir editando" confirmLabel="Salir sin guardar" onConfirm={guard.leave} />
  </>;
}

function renderForm({ loads, dirty }: { loads?: boolean; dirty?: boolean } = {}) {
  render(<RouterProvider router={createMemoryRouter([
    { path: "/design", element: <FormScreen key="design" tab="design" dirty={dirty} /> },
    { path: "/rules", element: <FormScreen key="rules" tab="rules" loads={loads} /> },
  ], { initialEntries: ["/design"] })} />);
  return userEvent.setup();
}

describe("Tabs · Criterio · Marco", () => {
  it("la solapa seleccionada lleva contorno, fondo de marca y cantidad en gris", async () => {
    render(<CompanyGroups />);

    const list = screen.getByRole("tablist", { name: "Secciones de la empresa" });
    const strip = list.parentElement!;
    expect(strip).toHaveAttribute("data-slot", "page-tabs");
    expect(strip).toHaveClass("border-b", "px-1");
    expect(strip).not.toHaveClass("bg-[var(--superficie)]");
    // Dentro del contenido, que lleva el margen de la página, y no pegadas a la banda.
    expect(screen.getByRole("banner")).not.toContainElement(list);
    expect(screen.getByRole("banner").nextElementSibling).toContainElement(strip);
    expect(strip.nextElementSibling).toHaveClass("pt-4");
    expect(strip.nextElementSibling).toContainElement(screen.getByText("Lista de miembros"));
    expect(list).toHaveClass("h-11", "gap-1.5", "justify-start", "overflow-x-auto");
    const members = screen.getByRole("tab", { name: "Miembros 6" });
    expect(members).toHaveClass("text-[0.875rem]", "data-[state=active]:text-[var(--marca-tx)]", "border", "data-[state=active]:border-[var(--marca)]", "data-[state=active]:bg-[var(--marca-t)]");
    expect(members).not.toHaveClass("flex-1");
    expect(screen.getByText("6").closest("[data-slot=tab-count]")).toHaveClass("font-normal", "text-[var(--t3)]");
    const roles = screen.getByRole("tab", { name: "Roles 3" });
    expect(members).toHaveAttribute("data-state", "active");
    await userEvent.click(roles);
    expect(roles).toHaveAttribute("data-state", "active");
    expect(members).toHaveAttribute("data-state", "inactive");
    expect(screen.getByText("Lista de roles")).toBeVisible();
  });

  it("vuelve a traer a la vista la activa cuando cambia un tamaño, sin mover lo que la persona desplazó", () => {
    const observed: Element[] = [];
    let resized = () => {};
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) { resized = callback; }
      observe(element: Element) { observed.push(element); }
      disconnect() {}
    });
    let right = 90;
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return { left: 0, right: this.getAttribute("role") === "tab" ? right : 100 } as DOMRect;
    });
    try {
      const { rerender } = render(<CompanyGroups />);
      const list = screen.getByRole("tablist");
      expect(observed.filter((element) => element === list || list.contains(element))).toEqual([list, ...screen.getAllByRole("tab")]);
      expect(list.scrollLeft).toBe(0);
      right = 120;
      rerender(<CompanyGroups />);
      expect(list.scrollLeft).toBe(0);
      resized();
      expect(list.scrollLeft).toBe(32);
    } finally {
      rect.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("en teléfono deja espacio para tocar y deslizar las solapas", () => {
    render(<CompanyGroups />);
    expect(screen.getByRole("tablist")).toHaveClass("max-md:h-[3.15625rem]", "overflow-x-auto");
    const roles = screen.getByRole("tab", { name: "Roles 3" });
    expect(roles).toHaveClass("max-md:h-11", "max-md:text-[0.9375rem]", "max-md:font-semibold");
    expect(screen.getByText("3").closest("[data-slot=tab-count]")).toHaveClass("max-md:font-medium");
  });

  it.each(["{Enter}", " "])("con el teclado, las flechas recorren las pestañas y «%s» abre la enfocada", async (key) => {
    const user = userEvent.setup();
    render(<CompanyGroups />);
    await user.click(screen.getByRole("tab", { name: "Miembros 6" }));
    await user.keyboard("{ArrowRight}");
    const roles = screen.getByRole("tab", { name: "Roles 3" });
    expect(roles).toHaveFocus();
    expect(screen.getByText("Lista de miembros")).toBeVisible();
    await user.keyboard(key);
    expect(roles).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Lista de roles")).toBeVisible();
  });

  it.each([false, true])("al entrar con Tab al contenido de una pestaña, el panel muestra contorno de foco visible (teléfono: %s)", async (phone) => {
    const restore = phone ? asPhone() : () => {};
    try {
      const user = userEvent.setup();
      const { container } = render(<CompanyGroups />);
      act(() => screen.getByRole("tab", { name: "Miembros 6" }).focus());
      await user.keyboard("{Tab}");
      const panel = screen.getByRole("tabpanel", { name: "Miembros 6" });
      expect(panel).toHaveFocus();
      expect(panel).toHaveClass(
        "rounded-[0.5rem]",
        "focus-visible:outline-2",
        "focus-visible:-outline-offset-2",
        "focus-visible:outline-[var(--foco)]",
      );
      // En Tailwind 4 apagaría también el `outline-2` del foco (`ui-usage.test.ts`).
      expect(panel).not.toHaveClass("outline-none");
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      restore();
    }
  });

  describe("al abrir una que cambia de pantalla", () => {
    const rules = () => screen.getByRole("tab", { name: "Reglas" });
    const openRules = async (user: ReturnType<typeof renderForm>, key = "{Enter}") => {
      act(() => screen.getByRole("tab", { name: "Diseño" }).focus());
      await user.keyboard(`{ArrowRight}${key}`);
    };
    const finishLoading = async () => {
      await screen.findByRole("heading", { name: "Cargando" });
      expect(document.body).toHaveFocus();
      act(() => screen.getByRole("button", { name: "Terminar la carga" }).click());
      expect(rules()).toHaveAttribute("aria-selected", "true");
    };

    it.each(["{Enter}", " "])("el foco sigue en la misma pestaña, ahora de la pantalla nueva («%s»)", async (key) => {
      const user = renderForm();
      await openRules(user, key);
      expect(await screen.findByText("Lo que pasa después")).toBeVisible();
      expect(rules()).toHaveFocus();
    });

    it("también si la pantalla nueva tarda en cargar, aunque sea más de una vez", async () => {
      await openRules(renderForm({ loads: true }));
      await finishLoading();
      expect(rules()).toHaveFocus();
      act(() => screen.getByRole("button", { name: "Volver a cargar" }).click());
      await finishLoading();
      expect(rules()).toHaveFocus();
    });

    // Al «Catálogo» del Asistente se le va el pie, y con eso se arma otra vez todo lo que lleva la página, también la fila.
    it("también si la página es la misma y solo se vuelve a armar lo que lleva", async () => {
      const Settings = () => {
        const [value, setValue] = useState("limits");
        return <Page title="Configuración" footerActions={value === "limits"} actions={<button type="button">{"Guardar"}</button>}
          tabs={{ label: "Secciones", value, onValueChange: setValue, items: [
            { value: "limits", label: "Topes", content: "Los topes" }, { value: "catalog", label: "Catálogo", content: "Los modelos" }] }} />;
      };
      const user = userEvent.setup();
      render(<MemoryRouter><Settings /></MemoryRouter>);
      const before = screen.getByRole("tab", { name: "Catálogo" });
      act(() => screen.getByRole("tab", { name: "Topes" }).focus());
      await user.keyboard("{ArrowRight}{Enter}");
      expect(screen.getByText("Los modelos")).toBeVisible();
      expect(before).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Catálogo" })).toHaveFocus();
    });

    // La primera vez que se abre «Roles» de una empresa se cargan sus textos, y la ficha entera se esconde mientras tanto.
    it("también si la pantalla se esconde mientras carga lo que lleva la pestaña", async () => {
      let ready!: () => void;
      const texts = new Promise<void>((resolve) => { ready = resolve; });
      const Roles = () => { use(texts); return "Lista de roles"; };
      const Company = () => {
        const [value, setValue] = useState("members");
        return <Page title="Delta S.A." tabs={{ label: "Secciones", value, onValueChange: setValue, items: [
          { value: "members", label: "Miembros", content: "Lista de miembros" }, { value: "roles", label: "Roles", content: <Roles /> }] }} />;
      };
      const user = userEvent.setup();
      render(<MemoryRouter><Suspense fallback="Cargando"><Company /></Suspense></MemoryRouter>);
      act(() => screen.getByRole("tab", { name: "Miembros" }).focus());
      await user.keyboard("{ArrowRight}{Enter}");
      expect(await screen.findByText("Cargando")).toBeVisible();
      // El navegador le saca el foco a lo que se esconde; jsdom, no.
      act(() => (document.activeElement as HTMLElement).blur());
      await act(async () => { ready(); await texts; });
      expect(await screen.findByText("Lista de roles")).toBeVisible();
      expect(screen.getByRole("tab", { name: "Roles" })).toHaveFocus();
    });

    it("también después de «Salir sin guardar»", async () => {
      const user = renderForm({ dirty: true });
      // Con un clic: la prueba le daría la misma Enter al diálogo, que acá se abre antes de que termine la tecla.
      await user.click(rules());
      await user.click(await screen.findByRole("button", { name: "Salir sin guardar" }));
      expect(await screen.findByText("Lo que pasa después")).toBeVisible();
      await waitFor(() => expect(rules()).toHaveFocus());
    });

    it.each([
      ["la persona siguió con otra cosa", (user: ReturnType<typeof renderForm>) => user.keyboard("{Shift}")],
      ["volvió atrás", () => act(() => { window.dispatchEvent(new PopStateEvent("popstate")); })],
    ] as const)("si mientras carga %s, no le mueve el foco", async (_what, meanwhile) => {
      const user = renderForm({ loads: true });
      await openRules(user);
      await screen.findByRole("heading", { name: "Cargando" });
      await meanwhile(user);
      await finishLoading();
      expect(document.body).toHaveFocus();
    });

    it("entrar a la pestaña por un enlace no mueve el foco", async () => {
      const user = renderForm();
      await user.click(screen.getByRole("link", { name: "Ir a las reglas" }));
      expect(await screen.findByText("Lo que pasa después")).toBeVisible();
      expect(document.body).toHaveFocus();
    });
  });
});
