import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { DetailGrid } from "./DetailGrid";

const items = [{ key: "who", label: "Quién", value: "Martín · m***@correo.com" }, { key: "name", label: "Nombre", value: <><s>{"Anterior"}</s>{" → Nuevo"}</> }];
describe("DetailGrid (Criterio-Tablas, 291)", () => {
  it("en la compu dibuja la tabla de dos columnas (1fr/2fr) con la columna izquierda tintada y su borde", async () => {
    const { container } = render(<DetailGrid items={items} aria-label="Datos" />);
    const dl = container.querySelector("dl");
    expect(dl).toHaveAttribute("aria-label", "Datos");
    expect(dl).toHaveClass("grid", "grid-cols-[minmax(min-content,1fr)_2fr]", "rounded-[0.25rem]", "border", "border-[var(--borde2)]");
    const term = screen.getByText("Quién");
    const value = screen.getByText("Martín · m***@correo.com");
    expect(term.tagName).toBe("DT");
    expect(term).toHaveClass("bg-[var(--fila-alterna)]", "border-r", "border-[var(--borde)]");
    expect(value.tagName).toBe("DD");
    expect(screen.getByText("Anterior")).toBeInTheDocument();
    expect(screen.getByText("Nombre")).toHaveClass("border-t", "border-[var(--borde)]");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("flush va de borde a borde dentro de una caja o tarjeta, sin marco exterior propio", async () => {
    const { container } = render(<DetailGrid items={items} flush />);
    expect(container.querySelector("dl")).toHaveClass("rounded-none", "border-0");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en el teléfono usa 2fr/3fr con relleno compacto, corta etiquetas largas sin espacios y sin problemas de accesibilidad", async () => {
    const longLabel = "MaxOrganizationChatRetentionDaysConfigurationField";
    const { container } = render(<DetailGrid items={[...items, { key: "long", label: longLabel, value: "365" }]} phone />);
    expect(container.querySelector("dl")).toHaveClass("grid", "grid-cols-[minmax(min-content,2fr)_3fr]");
    expect(screen.getByText("Quién")).toHaveClass("px-2", "py-1.5", "bg-[var(--fila-alterna)]", "[overflow-wrap:anywhere]");
    expect(screen.getByText(longLabel)).toHaveClass("min-w-0", "[overflow-wrap:anywhere]");
    expect(screen.getByText("Martín · m***@correo.com")).toHaveClass("px-2", "py-1.5", "[overflow-wrap:anywhere]");
    expect(await axe(container)).toHaveNoViolations();
  });

  // Chats a 768: «¿Estaba el encargado?» partía «encargado?» aunque la tarjeta tenía lugar.
  it("con `wholeLabels` una palabra común no se parte y una muy larga sí, para no dejar sin lugar al valor", async () => {
    const longLabel = "MaxOrganizationChatRetentionDaysConfigurationField";
    const { container } = render(<DetailGrid wholeLabels items={[{ key: "manager", label: "¿Estaba el encargado?", value: "Sí" }, { key: "long", label: longLabel, value: "365" }]} />);
    expect(screen.getByText("¿Estaba el encargado?")).toHaveClass("wrap-break-word");
    expect(screen.getByText("¿Estaba el encargado?")).not.toHaveClass("[overflow-wrap:anywhere]");
    expect(screen.getByText(longLabel)).toHaveClass("[overflow-wrap:anywhere]");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("apila los rótulos de la fila móvil y deja compartir el renglón a los valores compactos", async () => {
    const { container } = render(<DetailGrid layout="stacked" items={[items[0]!, { ...items[1]!, compact: true }]} />);
    expect(container.querySelector("dl")).toHaveClass("grid-cols-2");
    const label = screen.getByText("Quién");
    const value = screen.getByText("Martín · m***@correo.com");
    expect(label.tagName).toBe("DT");
    expect(label.nextElementSibling).toBe(value);
    expect(label.parentElement).toHaveClass("col-span-2");
    expect(screen.getByText("Nombre").parentElement).not.toHaveClass("col-span-2");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en la consulta breve conserva el orden y permite que un valor largo pase al renglón siguiente", async () => {
    const { container } = render(<DetailGrid items={items} layout="summary" aria-label="Detalle del usuario" />);
    const grid = screen.getByLabelText("Detalle del usuario");
    expect(grid).toHaveClass("divide-y");
    expect(Array.from(grid.querySelectorAll("dt"), (term) => term.textContent)).toEqual(["Quién", "Nombre"]);
    const label = screen.getByText("Quién");
    expect(label.parentElement).toHaveClass("flex-wrap", "justify-between");
    expect(label.nextElementSibling).toHaveClass("text-right", "wrap-anywhere");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sin filas no dibuja un <dl> vacío", () => {
    const { container } = render(<DetailGrid items={[]} />);
    expect(container.querySelector("dl")).toBeNull();
  });
});
