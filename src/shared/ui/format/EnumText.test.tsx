import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { EnumText } from "./EnumText";
import { BooleanText } from "./BooleanText";

describe("EnumText y BooleanText", () => {
  it("traduce un enum con su namespace y valor", async () => {
    renderWithProviders(<EnumText enum="PlatformAccountState" value="Active" />);
    expect(await screen.findByText("Activa")).toBeInTheDocument();
  });

  it("muestra booleanos traducidos y distingue false de null", async () => {
    const { rerender } = renderWithProviders(<BooleanText value={false} />);
    expect(await screen.findByText("No")).toBeInTheDocument();
    rerender(<BooleanText value={true} />);
    expect(screen.getByText("Sí")).toBeInTheDocument();
    rerender(<BooleanText value={null} />);
    expect(screen.getByRole("img")).toHaveTextContent("—");
  });
});
