import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormCatalogFieldDetail } from "../../api/types";
import { catalogFieldLimits } from "../../lib/catalogFields";
import type { FieldValue } from "../../lib/catalogValues";
import { FieldValueControl } from "./CatalogCells";

const textField = (maxLength: number | null): FormCatalogFieldDetail => ({
  id: "f-obs",
  key: "obs",
  name: "Observaciones",
  type: "Text",
  maxLength,
  required: false,
  unique: false,
  isActive: true,
  valuesCount: 0,
  inUse: false,
});

function mountControl(field: FormCatalogFieldDetail, initial: FieldValue = null, adornment?: string) {
  function Harness() {
    const [value, setValue] = useState<FieldValue>(initial);
    return <FieldValueControl field={field} label={field.name} value={value}
      adornment={adornment ? <span>{adornment}</span> : undefined} onChange={setValue} />;
  }
  return { ...renderWithProviders(<Harness />), user: userEvent.setup() };
}

describe("FieldValueControl (KAN-167)", () => {
  it("muestra el contador al llegar al largo configurado en un campo de texto y lo oculta antes", async () => {
    const { container, user } = mountControl(textField(13));
    const input = await screen.findByRole("textbox", { name: "Observaciones" });
    await user.click(input);
    await user.paste("corto");
    expect(screen.queryByText("5/13")).not.toBeInTheDocument();
    await user.clear(input);
    await user.paste("12345678901234567890");
    expect(input).toHaveValue("1234567890123");
    expect(await screen.findByText("13/13")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.clear(input);
    await user.paste("nuevo");
    expect(input).toHaveValue("nuevo");
    expect(screen.queryByText("13/13")).not.toBeInTheDocument();
  });

  it("en texto sin largo propio muestra 300/300 al llegar al tope del contrato, salvo que ya tenga otro adorno", async () => {
    const limit = catalogFieldLimits.maxLength;
    const first = mountControl(textField(null), "x".repeat(limit));
    expect(await screen.findByText(`${limit}/${limit}`)).toBeInTheDocument();
    first.unmount();

    mountControl(textField(null), "x".repeat(limit), "44/30");
    expect(await screen.findByText("44/30")).toBeInTheDocument();
    expect(screen.queryByText(`${limit}/${limit}`)).not.toBeInTheDocument();
  });
});
