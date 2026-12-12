import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { PhoneText } from "./PhoneText";

const formatPhone = vi.hoisted(() => vi.fn(() => "011 15-2345-6789"));
// El arnés carga módulos compartidos antes de registrar los mocks de este archivo.
vi.hoisted(() => vi.resetModules());

vi.mock("@/shared/format/useFormat", () => ({
  useFormat: () => ({ isLoading: false, formatPhone, formatEmpty: () => "—" }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key === "format:emptyLabel" ? "Sin dato" : key }),
}));

describe("PhoneText", () => {
  it("muestra el formato cultural sin exponer E.164 en el texto", () => {
    render(<PhoneText value="+5491123456789" link="tel" />);
    expect(formatPhone).toHaveBeenCalledWith("+5491123456789");
    expect(screen.getByRole("link", { name: "011 15-2345-6789" })).toHaveAttribute("href", "tel:+5491123456789");
    expect(screen.queryByText("+5491123456789")).not.toBeInTheDocument();
  });

  it("vincula WhatsApp solo con dígitos y representa el dato ausente", () => {
    formatPhone.mockReturnValueOnce("+598 94 123 456");
    const { rerender } = render(<PhoneText value="+59894123456" link="whatsapp" />);
    expect(screen.getByRole("link", { name: "+598 94 123 456" })).toHaveAttribute("href", "https://wa.me/59894123456");
    rerender(<PhoneText value={null} />);
    expect(screen.getByLabelText("Sin dato")).toHaveTextContent("—");
  });

  // KAN-91: mientras llega el parser (libphonenumber-js va aparte) o si falló su descarga, `formatPhone` da vacío: en lugar
  // de un enlace sin nombre, el estado de carga de los formatos, sin enlace.
  it.each(["tel", "whatsapp", undefined] as const)("sin el parser no deja un enlace ni un texto vacíos (%s)", async (link) => {
    formatPhone.mockReturnValueOnce("");
    const { container } = render(<PhoneText value="+5491123456789" link={link} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "states.loading" })).toBeInTheDocument();
    expect(screen.queryByText("+5491123456789")).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
