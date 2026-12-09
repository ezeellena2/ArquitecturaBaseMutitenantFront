import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormRecordDetailResponse } from "../../api/types";
import { RecordForm } from "./RecordForm";

const q = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;

const detail: Pick<FormRecordDetailResponse, "id" | "questions" | "titles" | "values" | "submittedAtUtc"> = {
  id: "00000000-0000-4000-8000-000000000301",
  submittedAtUtc: "2026-10-13T18:30:00Z",
  questions: [
    { fieldId: q(1), type: "Number", label: "Monto estimado", maxLength: null, decimals: 2, catalogFields: null },
    { fieldId: q(2), type: "Number", label: "Bultos", maxLength: null, decimals: 0, catalogFields: null },
    { fieldId: q(3), type: "YesNo", label: "¿Se concretó la venta?", maxLength: null, decimals: null, catalogFields: null },
    { fieldId: q(4), type: "Date", label: "Fecha de la visita", maxLength: null, decimals: null, catalogFields: null },
    { fieldId: q(5), type: "ShortText", label: "Contacto", maxLength: 40, decimals: null, catalogFields: null },
    { fieldId: q(6), type: "LongText", label: "Observaciones", maxLength: null, decimals: null, catalogFields: null },
  ],
  titles: [],
  values: {
    [q(1)]: { kind: "number", number: "125500" },
    [q(2)]: { kind: "number", number: "0" },
    [q(3)]: { kind: "bool", bool: false },
    [q(4)]: { kind: "date", date: "2026-10-13" },
    [q(5)]: null,
    [q(6)]: { kind: "text", text: "Cambiar el compresor.\nVolver el lunes con el repuesto." },
  },
};

function fieldValue(label: string): HTMLElement {
  const group = screen.getByRole("group", { name: label });
  const box = group.querySelector<HTMLElement>("[data-slot='read-only-field']");
  if (!box) throw new Error(`Sin recuadro para ${label}`);
  return box;
}

describe("RecordForm · cada pregunta es su control de solo lectura (205, 263 y 266)", () => {
  it("formatea número y fecha angostos, distingue cero y «No» de una pregunta sin respuesta y muestra el texto largo entero", async () => {
    const { container } = renderWithProviders(<RecordForm detail={detail} formId="form" scopeKey="scope" />);

    const zone = await screen.findByRole("region", { name: "Datos" });
    // Los formatos llegan con los datos de referencia: hasta entonces, el número muestra su espera.
    await screen.findByText("125.500,00");
    expect(fieldValue("Monto estimado")).toHaveTextContent("125.500,00");
    expect(fieldValue("Monto estimado")).toHaveClass("w-42");
    expect(fieldValue("Bultos")).toHaveTextContent(/^0$/);
    expect(fieldValue("Fecha de la visita")).toHaveTextContent("13/10/2026");
    expect(within(zone).getByRole("button", { name: "¿Se concretó la venta? No" })).toBeDisabled();
    // Sin respuesta: el control queda vacío, sin «Sin respuesta» ni «—» adentro.
    expect(fieldValue("Contacto")).toHaveTextContent(/^$/);
    expect(fieldValue("Contacto")).toHaveClass("text-[var(--t1)]");
    expect(fieldValue("Observaciones")).toHaveTextContent("Cambiar el compresor. Volver el lunes con el repuesto.");
    expect(container.querySelector(".truncate")).toBeNull();

    // Todas cuentan como respondidas salvo «Contacto»: al plegar, «5 de 6 respondidas».
    await userEvent.setup().click(within(zone).getByRole("button", { name: "Plegar Datos" }));
    expect(within(zone).getByText("5 de 6 respondidas")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
