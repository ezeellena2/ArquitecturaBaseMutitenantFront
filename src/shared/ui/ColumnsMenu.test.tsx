import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { isColumnVisible } from "@/shared/hooks/useHiddenColumns";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { ColumnsMenu, type ColumnChoice } from "./ColumnsMenu";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});

const choices: readonly ColumnChoice[] = [
  { id: "submittedAtUtc", label: "Recibida" },
  { id: "obs", label: "Observaciones", defaultVisible: true },
  { id: "retiredContact", label: "Contacto en el local", defaultVisible: false },
];

describe("ColumnsMenu", () => {
  it("es retrocompatible cuando todas las columnas son visibles por defecto", async () => {
    const user = userEvent.setup();
    const onHiddenChange = vi.fn();
    const simple: readonly ColumnChoice[] = [
      { id: "code", label: "Código" },
      { id: "detail", label: "Detalle" },
    ];

    renderWithProviders(<ColumnsMenu columns={simple} hidden={["code"]} onHiddenChange={onHiddenChange} />);
    await user.click(screen.getByRole("button", { name: "Columnas" }));
    const listbox = await screen.findByRole("listbox", { name: "Columnas" });
    expect(within(listbox).getByRole("option", { name: "Código" })).toHaveAttribute("aria-selected", "false");
    expect(within(listbox).getByRole("option", { name: "Detalle" })).toHaveAttribute("aria-selected", "true");

    await user.click(within(listbox).getByRole("option", { name: "Código" }));
    expect(onHiddenChange).toHaveBeenLastCalledWith([]);
  });

  it("respeta defaultVisible por columna y solo guarda en el diff lo que difiere de su defecto", async () => {
    const user = userEvent.setup();
    const onHiddenChange = vi.fn();

    expect(choices.filter((col) => isColumnVisible(col, [])).map((col) => col.id)).toEqual([
      "submittedAtUtc",
      "obs",
    ]);
    expect(choices.filter((col) => isColumnVisible(col, ["obs", "retiredContact"])).map((col) => col.id)).toEqual([
      "submittedAtUtc",
      "retiredContact",
    ]);

    const { rerender } = renderWithProviders(
      <ColumnsMenu columns={choices} hidden={["foreign-col"]} onHiddenChange={onHiddenChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columnas" }));
    const listbox = await screen.findByRole("listbox", { name: "Columnas" });

    expect(within(listbox).getByRole("option", { name: "Observaciones" })).toHaveAttribute("aria-selected", "true");
    expect(within(listbox).getByRole("option", { name: "Contacto en el local" })).toHaveAttribute("aria-selected", "false");

    // Prender una retirada guarda su id en el diff (difiere de defaultVisible: false) y conserva ids ajenos.
    await user.click(within(listbox).getByRole("option", { name: "Contacto en el local" }));
    expect(onHiddenChange).toHaveBeenLastCalledWith(["foreign-col", "retiredContact"]);

    rerender(<ColumnsMenu columns={choices} hidden={["foreign-col", "retiredContact"]} onHiddenChange={onHiddenChange} />);
    // Ocultar una activa y mantener prendida la retirada deja solo esas dos diferencias contra el defecto.
    await user.click(within(listbox).getByRole("option", { name: "Observaciones" }));
    expect(onHiddenChange).toHaveBeenLastCalledWith(["foreign-col", "obs", "retiredContact"]);

    rerender(<ColumnsMenu columns={choices} hidden={["obs", "retiredContact"]} onHiddenChange={onHiddenChange} />);
    // Volver a apagar la retirada la saca del diff porque vuelve a su defecto (false).
    await user.click(within(listbox).getByRole("option", { name: "Contacto en el local" }));
    expect(onHiddenChange).toHaveBeenLastCalledWith(["obs"]);
  });
});
