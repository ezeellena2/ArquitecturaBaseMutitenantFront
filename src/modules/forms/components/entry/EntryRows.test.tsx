import { useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormEntryQuestion } from "../../api/types";
import { entryRowValues, initialEntryRowDrafts, type EntryRowDrafts } from "../../lib/entryProjection";
import type { EntryValues } from "../../lib/recordForm";
import { RecordForm } from "../records/RecordForm";

const questions: FormEntryQuestion[] = [
  { fieldId: "block", type: "Rows", label: "Materiales", required: true, rows: { minRows: 1, maxRows: 2 } },
  { fieldId: "name", type: "ShortText", label: "Producto", required: true, rowsOf: "block" },
  { fieldId: "quantity", type: "Number", label: "Cantidad", required: true, rowsOf: "block" },
  { fieldId: "total", type: "Calculation", label: "Total", required: false, rowsOf: "block",
    calculation: { decimals: 2, tokens: [{ kind: "question", fieldId: "quantity" }] } },
];

function Editor({ compact, showErrors }: { compact?: boolean; showErrors?: boolean }) {
  const [rows, setRows] = useState<EntryRowDrafts>(() => {
    const draft = initialEntryRowDrafts(questions);
    const values: EntryValues = { quantity: "4" };
    return { ...draft, block: [{ ...draft.block[0], values }] };
  });
  return <RecordForm mode="entry" formId="order" entry={{ versionId: "v1", questions, titles: [] }}
    values={{}} onChange={() => {}} rowDrafts={rows} onRowsChange={setRows} compact={compact}
    errors={showErrors ? { "questions.block.0.name": "Completá esta respuesta." } : undefined} />;
}

afterEach(() => { vi.restoreAllMocks(); });

describe("el bloque de ítems en una carga", () => {
  it("mantiene los ítems y agrega en blanco los que requiere el mínimo de una versión nueva", () => {
    const existing = { block: [{ id: "saved", values: { name: "Caño" } }, { id: "empty", values: {} }] };
    const next = initialEntryRowDrafts([{ ...questions[0], rows: { minRows: 3, maxRows: 5 } }, ...questions.slice(1)], existing);
    expect(next.block.slice(0, 2)).toEqual(existing.block);
    expect(entryRowValues(next)).toEqual({ block: [{ name: "Caño" }, {}, {}] });
  });

  it("reusa los recuadros en el panel, mueve respuestas con el ítem y devuelve el foco", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Editor compact />);
    const add = await screen.findByRole("button", { name: "Agregar ítem" });
    expect(await screen.findByRole("button", { name: "Quitar el ítem 1" })).toHaveAttribute("aria-disabled", "true");
    await user.type(screen.getByRole("textbox", { name: "Producto" }), "Primero");
    await user.click(add);
    const [first, second] = screen.getAllByRole("textbox", { name: "Producto" });
    expect(second).toHaveFocus();
    await user.type(second, "Segundo");
    expect(screen.getByRole("button", { name: "Agregar ítem" })).toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("button", { name: "Subir el ítem 2" }));
    expect(screen.getAllByRole("textbox", { name: "Producto" })[0]).toHaveValue("Segundo");
    expect(first).toHaveValue("Primero");
    expect(screen.getByRole("button", { name: "Subir el ítem 1" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Ahora es el ítem 1 de 2.");

    await user.click(screen.getByRole("button", { name: "Quitar el ítem 1" }));
    expect(screen.getByRole("textbox", { name: "Producto" })).toHaveValue("Primero");
    expect(screen.getByRole("button", { name: "Quitar el ítem 1" })).toHaveFocus();
  });

  it("usa la tabla en la página, asocia el error debajo del ítem y mantiene el cálculo no editable", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    const { container } = renderWithProviders(<Editor showErrors />);
    const table = await screen.findByRole("table", { name: "Materiales" });
    const product = await within(table).findByRole("textbox", { name: "Ítem 1 · Producto" });
    expect(product).toHaveAttribute("aria-invalid", "true");
    expect(product).toHaveAccessibleDescription("Producto: Completá esta respuesta.");
    expect(within(table).getByRole("alert")).toHaveTextContent("Producto: Completá esta respuesta.");
    expect(product).toHaveFocus();
    expect(await within(table).findByText("4,00")).toBeVisible();
    expect(within(table).queryByRole("textbox", { name: "Ítem 1 · Total" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en el recibo de teléfono muestra un solo rótulo por valor del ítem", async () => {
    renderWithProviders(<RecordForm mode="entry" formId="order" entry={{ versionId: "v1", questions, titles: [] }}
      values={{}} onChange={() => {}} rowDrafts={{ block: [{ id: "first", values: { name: "Caño", quantity: { kind: "decimal", text: "4", canonical: "4" } } }] }}
      compact disabled receipt={[{ fieldId: "total", rowIndex: 0, value: { kind: "number", number: "4.00" } }]} />);
    const card = (await screen.findByRole("heading", { name: "Ítem 1" })).closest("section")!;
    expect(within(card).getAllByText("Cantidad")).toHaveLength(1);
    expect(within(card).getByText("4")).toBeVisible();
    expect(within(card).getByText("Caño")).toBeVisible();
    expect(within(card).queryByRole("textbox")).not.toBeInTheDocument();
  });
});
