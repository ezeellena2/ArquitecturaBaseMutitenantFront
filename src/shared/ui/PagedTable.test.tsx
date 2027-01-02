import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { PagedTable } from "./PagedTable";

const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `Fila ${index + 1}` }));
const table = (count: number) => <PagedTable rows={rows(count)} rowKey={(row) => row.id}
  columns={[{ id: "id", header: "Nombre", type: "text", mobile: "primary", value: (row) => row.id }]} />;

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

describe("PagedTable", () => {
  it("con diez filas o menos no muestra el pie", () => {
    renderWithProviders(table(10));
    expect(screen.getByText("Fila 10")).toBeVisible();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("de a diez, y si se van filas queda en la última página que tiene", async () => {
    const { rerender } = renderWithProviders(table(21));
    await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(screen.getByText("21 de 21")).toBeVisible();
    expect(screen.queryByText("Fila 20")).not.toBeInTheDocument();
    rerender(table(15));
    expect(screen.getByText("11–15 de 15")).toBeVisible();
    expect(screen.getByText("Fila 15")).toBeVisible();
  });
});
