import { useState } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormEntryQuestion } from "../../api/types";
import { RecordForm } from "./RecordForm";
import type { EntryValues } from "../../lib/recordForm";

function question(fieldId: string, type: FormEntryQuestion["type"], label: string): FormEntryQuestion {
  return { fieldId, type, label, required: false };
}

const questions = [
  { ...question("amount", "Number", "Importe"), decimals: 2 },
  question("date", "Date", "Fecha de visita"),
  question("yes", "YesNo", "¿Aceptó?"),
  { ...question("choice", "Choice", "Zona"), choices: [{ choiceId: "north", label: "Norte" }] },
  question("note", "LongText", "Observaciones"),
  question("photo", "Photo", "Fotos"),
  question("document", "Document", "Documento"),
];
const entry = { versionId: "v1", questions, titles: [] };
const photo = new File(["photo"], "foto.jpg");
const receipt = new File(["receipt"], "recibo.pdf");

function Editor({ withFiles = false }: { withFiles?: boolean }) {
  const [values, setValues] = useState<EntryValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  return <>
    <RecordForm mode="entry" formId="form" entry={entry} values={values} errors={errors}
      files={withFiles ? { photo: [photo, photo], document: [receipt] } : undefined}
      onChange={setValues} />
    <button type="button" onClick={() => setErrors({ note: "Completá esta respuesta." })}>{"Validar"}</button>
  </>;
}

describe("RecordForm editable", () => {
  it("comparte los renglones, mide la zona en una columna y cuenta No como respuesta", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Editor />);
    const zone = screen.getByRole("region", { name: "Datos" });
    const sizedRows = zone.querySelectorAll("[data-zone-row][data-columns='1']");
    expect(sizedRows).toHaveLength(5);
    expect(screen.getByLabelText("Importe").closest(".w-42")).not.toBeNull();
    expect(screen.getByLabelText("Fecha de visita").closest(".w-42")).not.toBeNull();

    const yes = screen.getByRole("button", { name: /aceptó/i });
    expect(yes).not.toHaveTextContent(/^(Sí|No)$/);
    await user.click(yes);
    await user.click(screen.getByRole("option", { name: "No" }));
    await user.click(screen.getByRole("button", { name: /Zona/ }));
    await user.click(screen.getByRole("option", { name: "Norte" }));
    await user.type(screen.getByRole("textbox", { name: "Observaciones" }), "Revisado");
    await user.click(within(zone).getByRole("button", { name: "Plegar Datos" }));
    expect(within(zone).getByText("3 de 5 respondidas")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Validar" }));
    expect(screen.getByRole("textbox", { name: "Observaciones" })).toHaveAccessibleDescription("Completá esta respuesta.");
    expect(within(zone).getByRole("alert")).toHaveTextContent("Completá esta respuesta.");
  });

  it("distingue fotos y archivos en la zona plegada", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Editor withFiles />);
    await user.click(screen.getByRole("button", { name: "Plegar Fotos y documentos" }));
    expect(screen.getByText("2 fotos · 1 archivo")).toBeVisible();
  });

  it("conserva el conteo de preguntas en una zona de archivos vacía", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Editor />);
    await user.click(screen.getByRole("button", { name: "Plegar Fotos y documentos" }));
    expect(screen.getByText("0 de 2 respondidas")).toBeVisible();
  });

  it("vuelve a armar la zona al cambiar la condición y muestra el cálculo del catálogo en gris", async () => {
    const user = userEvent.setup();
    const conditional: FormEntryQuestion = {
      ...question("product", "Choice", "Producto"), catalogId: "products",
      visibleIf: [{ fieldId: "gate", operator: "in", values: ["true"] }],
      options: { total: 1, single: { id: "p1", text: "Caño", fields: { expense: "2.205" } } },
    };
    function ConditionalEditor() {
      const [values, setValues] = useState<EntryValues>({});
      return <RecordForm mode="entry" formId="form" entry={{ versionId: "v1",
        questions: [question("gate", "YesNo", "¿Hay materiales?"), conditional, {
          ...question("total", "Calculation", "Importe final"), calculation: {
            decimals: 2, tokens: [{ kind: "catalogField", fieldId: "product", catalogFieldId: "expense" }],
          },
        }], titles: [{ titleId: "materials", text: "Materiales", start: 1 }, { titleId: "totals", text: "Totales", start: 2 }],
      }} values={values} onChange={setValues} />;
    }
    renderWithProviders(<ConditionalEditor />);
    expect(await screen.findByText("Sin respuesta")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Materiales" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Hay materiales/ }));
    await user.click(screen.getByRole("option", { name: "Sí" }));
    expect(within(screen.getByRole("region", { name: "Materiales" })).getByRole("button", { name: /Producto.*Caño/ })).toBeVisible();
    expect(within(screen.getByRole("group", { name: "Importe final" })).getByText("2,20")).toBeVisible();
  });
});
