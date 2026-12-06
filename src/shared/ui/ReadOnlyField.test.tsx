import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { ReadOnlyField } from "./ReadOnlyField";

// «Criterio · Formularios», A11 (v113): lo que no se puede cambiar va en el mismo campo que al editar, apagado: fondo y texto
// grises, como la pieza para elegir apagada. Nunca un rótulo con texto suelto.
describe("ReadOnlyField", () => {
  it("dibuja el campo apagado con su rótulo, y el desplegable apagado con su flechita gris", async () => {
    const { container } = render(<>
      <ReadOnlyField label="Nombre">{"Grupo Delta"}</ReadOnlyField>
      <ReadOnlyField control="select" label="Moneda">{"Peso argentino (ARS)"}</ReadOnlyField>
    </>);
    const name = screen.getByRole("group", { name: "Nombre" });
    const box = name.querySelector("[data-slot=read-only-field]");
    expect(box).toHaveClass("border-[var(--borde)]", "bg-[var(--s2)]", "text-[var(--t2)]", "min-h-9", "max-md:min-h-12");
    expect(box).toHaveTextContent("Grupo Delta");
    // .o-txt: lo largo baja de renglón y el campo crece, sin «…» (174).
    expect(screen.getByText("Grupo Delta")).not.toHaveClass("truncate");
    expect(box?.querySelector("svg")).toBeNull();
    const currency = screen.getByRole("group", { name: "Moneda" });
    expect(currency.querySelector("[data-slot=read-only-field] svg")).toHaveClass("text-[var(--t3)]");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("un texto largo conserva sus renglones; vacío, va en el gris de un campo vacío", () => {
    render(<ReadOnlyField long muted label="Descripción">{"Sin descripción"}</ReadOnlyField>);
    const box = screen.getByRole("group", { name: "Descripción" }).querySelector("[data-slot=read-only-field]");
    expect(box).toHaveClass("min-h-21", "items-start");
    expect(within(box as HTMLElement).getByText("Sin descripción")).toHaveClass("text-[var(--t3)]", "whitespace-pre-wrap");
  });

  it("un texto largo con una palabra sin espacios la corta adentro del campo, sin perder sus renglones", () => {
    const word = "a".repeat(200);
    render(<ReadOnlyField long strong label="Observaciones">{`${word}\nsegundo renglón`}</ReadOnlyField>);
    const box = screen.getByRole("group", { name: "Observaciones" }).querySelector("[data-slot=read-only-field]");
    expect(within(box as HTMLElement).getByText(new RegExp(`^${word}`))).toHaveClass("whitespace-pre-wrap", "wrap-break-word");
  });

  it("lleva adentro la moneda adelante y el enlace a la derecha, y el ⓘ junto al rótulo", async () => {
    const { container } = render(<>
      <ReadOnlyField label="Tope del mes" prefix="USD" info={<button type="button" aria-label="Lo fija la plataforma.">{"i"}</button>}>{"100,00"}</ReadOnlyField>
      <ReadOnlyField label="Clave de Anthropic" action={<button type="button">{"Cambiar"}</button>}>{"•••• 4F2a"}</ReadOnlyField>
    </>);
    const budget = screen.getByRole("group", { name: "Tope del mes" });
    expect(budget.querySelector("[data-slot=read-only-field]")).toHaveTextContent("USD100,00");
    expect(within(budget).getByRole("button", { name: "Lo fija la plataforma." }).closest("[data-slot=read-only-field]")).toBeNull();
    const key = screen.getByRole("group", { name: "Clave de Anthropic" });
    expect(within(key).getByRole("button", { name: "Cambiar" }).closest("[data-slot=read-only-field]")).not.toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("un número o una fecha de una respuesta va angosto y a la derecha, y un texto, a la izquierda", () => {
    // FRM-Respuesta y FRM-Respuesta-Completa (.e15-c.ang.num): «Monto estimado» y «Fecha de la visita» van a la derecha.
    render(<>
      <ReadOnlyField label="Monto estimado" strong narrow>{"125.500,00"}</ReadOnlyField>
      <ReadOnlyField label="Cliente" strong>{"Ferretería Rosales"}</ReadOnlyField>
    </>);
    const amount = screen.getByRole("group", { name: "Monto estimado" });
    expect(amount.querySelector("[data-slot=read-only-field]")).toHaveClass("w-42");
    expect(within(amount).getByText("125.500,00")).toHaveClass("text-right");
    expect(screen.getByText("Ferretería Rosales")).not.toHaveClass("text-right");
  });
});
