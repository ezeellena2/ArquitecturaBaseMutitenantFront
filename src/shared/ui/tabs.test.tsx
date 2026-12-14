import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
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

  it("en teléfono deja espacio para tocar y deslizar las solapas", () => {
    render(<CompanyGroups />);
    expect(screen.getByRole("tablist")).toHaveClass("max-md:h-[3.15625rem]", "overflow-x-auto");
    const roles = screen.getByRole("tab", { name: "Roles 3" });
    expect(roles).toHaveClass("max-md:h-11", "max-md:text-[0.9375rem]", "max-md:font-semibold");
    expect(screen.getByText("3").closest("[data-slot=tab-count]")).toHaveClass("max-md:font-medium");
  });
});
