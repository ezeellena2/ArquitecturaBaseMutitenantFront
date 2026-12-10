import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormRecordDetailResponse } from "../../api/types";
import { RecordForm } from "./RecordForm";
import { RecordRowsTable } from "./RecordRowsTable";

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
  it("oculta la pregunta condicional y dibuja ítems sin tabla en vista rápida, con su cálculo sellado", async () => {
    const block = q(20);
    const calculation = q(21);
    const withRows: typeof detail = {
      ...detail,
      questions: [
        ...detail.questions,
        { fieldId: block, type: "Rows", label: "Productos" },
        { fieldId: calculation, type: "Calculation", label: "Importe", rowsOf: block,
          calculation: { currency: "ARS", decimals: 2, tokens: [{ kind: "number", value: "45.28" }] } },
      ],
      values: { ...detail.values, [q(6)]: { kind: "hidden" }, [block]: { kind: "rows", count: 2, rows: [
        { position: 0, values: { [calculation]: { kind: "money", amount: 45.28, currency: "ARS" } } },
        { position: 1, values: { [calculation]: null } },
      ] } },
    };
    renderWithProviders(<RecordForm detail={withRows} formId="form" scopeKey="scope" compact />);
    expect(await screen.findByRole("heading", { name: "Ítem 1" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Ítem 2" })).toBeVisible();
    expect(await screen.findByLabelText(/45,28.*ARS/)).toBeVisible();
    expect(screen.getByText("Sin respuesta")).toBeVisible();
    expect(screen.queryByText("Observaciones")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("muestra los campos del catálogo en sus columnas y deja accesible el número del ítem", async () => {
    const block = q(20);
    const product = { fieldId: q(21), type: "Choice" as const, label: "Producto", rowsOf: block,
      catalogFields: [{ id: q(22), key: "codigo", name: "Código" }] };
    renderWithProviders(<RecordRowsTable label="Productos" questions={[product]} definition={[product]} rows={[{
      position: 0,
      values: { [product.fieldId]: { kind: "choices", choices: [{ id: q(30), label: "Caño", fields: [
        { key: "codigo", name: "Código", type: "Text", value: "P-10" },
      ] }] } },
    }]} />);
    const table = await screen.findByRole("table", { name: "Productos" });
    expect(within(table).getByRole("columnheader", { name: "Ítem" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Producto · Código" })).toBeVisible();
    expect(await within(table).findByRole("cell", { name: "P-10" })).toBeVisible();
    expect(table.querySelector("[aria-sort]")).toBeNull();
  });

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
