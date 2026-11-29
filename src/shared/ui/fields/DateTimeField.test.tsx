import type { ComponentProps, ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { resetHttpClient } from "@/shared/api/httpClient";
import { queryClient } from "@/shared/api/queryClient";
import i18n, { configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { FormField } from "../FormField";
import { DateTimeField } from "./DateTimeField";
import { TimeField } from "./TimeField";

describe("DateTimeField y TimeField", () => {
  beforeEach(async () => {
    queryClient.clear();
    resetHttpClient();
    localStorage.clear();
    await configureI18n(referenceDataFixture().cultures);
  });

  it("muestra la zona efectiva y emite el instante ISO UTC", async () => {
    const onChange = vi.fn();
    render(<AppProviders><FormField label="Fecha y hora"><DateTimeField value="2026-09-27T17:35:00Z" onChange={onChange} /></FormField></AppProviders>);
    const input = await screen.findByRole("textbox", { name: "Fecha y hora" });
    await waitFor(() => expect(input).toBeEnabled());
    expect(input).toHaveValue("27/09/2026, 14:35");
    fireEvent.change(input, { target: { value: "28/09/2026, 14:35" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-09-28T17:35:00Z");
  });

  it("mantiene TimeOnly como hora civil sin zona", async () => {
    const onChange = vi.fn();
    render(<AppProviders><FormField label="Hora"><TimeField value="14:35:00" onChange={onChange} /></FormField></AppProviders>);
    const input = await screen.findByRole("textbox", { name: "Hora" });
    await waitFor(() => expect(input).toBeEnabled());
    expect(input).toHaveValue("14:35");
    fireEvent.change(input, { target: { value: "16:15" } });
    expect(onChange).toHaveBeenLastCalledWith("16:15:00");
  });

  it("usa la cultura local elegida sin cambiar la zona predeterminada", async () => {
    localStorage.setItem("arquitecturabasemt.culture", "en-US");
    const onChange = vi.fn();
    render(<AppProviders><FormField label="Date and time"><DateTimeField value="2026-09-27T17:35:00Z" onChange={onChange} /></FormField></AppProviders>);
    const input = await screen.findByRole("textbox", { name: "Date and time" });
    await waitFor(() => expect(input).toBeEnabled());
    expect(input).toHaveValue("09/27/2026, 2:35 PM");
    fireEvent.change(input, { target: { value: "09/28/2026, 2:35 PM" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-09-28T17:35:00Z");
  });

  it("invalida una fecha y hora imposible y avisa después de salir", async () => {
    const onChange = vi.fn();
    const onValidityChange = vi.fn();
    render(<AppProviders><FormField label="Fecha y hora"><DateTimeField value={null} onChange={onChange}
      onValidityChange={onValidityChange} /></FormField></AppProviders>);
    const input = await screen.findByRole("textbox", { name: "Fecha y hora" });
    await waitFor(() => expect(input).toBeEnabled());
    await waitFor(() => expect(i18n.language).toBe("es-AR"));

    fireEvent.change(input, { target: { value: "31/02/2026, 14:35" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(onValidityChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(screen.getByRole("alert")).toHaveTextContent("Ingresá una fecha y hora válidas.");

    fireEvent.change(input, { target: { value: "28/02/2026, 14:35" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-02-28T17:35:00Z");
    expect(onValidityChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("invalida una hora imposible y avisa después de salir", async () => {
    const onChange = vi.fn();
    const onValidityChange = vi.fn();
    render(<AppProviders><FormField label="Hora"><TimeField value={null} onChange={onChange}
      onValidityChange={onValidityChange} /></FormField></AppProviders>);
    const input = await screen.findByRole("textbox", { name: "Hora" });
    await waitFor(() => expect(input).toBeEnabled());

    fireEvent.change(input, { target: { value: "24:00" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(onValidityChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(screen.getByRole("alert")).toHaveTextContent("Ingresá una hora válida.");

    fireEvent.change(input, { target: { value: "16:15" } });
    expect(onChange).toHaveBeenLastCalledWith("16:15:00");
    expect(onValidityChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each<{ name: string; field: (props: ComponentProps<typeof TimeField>) => ReactElement; value: string; shown: string;
    other: string; invalid: string; message: string }>([
    { name: "DateTimeField", field: (props) => <DateTimeField {...props} />, value: "2026-09-27T17:35:00Z",
      shown: "27/09/2026, 14:35", other: "28/09/2026, 14:35", invalid: "31/02/2026, 14:35", message: "Ingresá una fecha y hora válidas." },
    { name: "TimeField", field: (props) => <TimeField {...props} />, value: "14:35:00",
      shown: "14:35", other: "16:15", invalid: "24:00", message: "Ingresá una hora válida." },
  ])("$name avisa al navegador, calla su aviso si el de afuera ya lo dice y vuelve al valor al salir de un texto válido",
    async ({ field, value, shown, other, invalid, message }) => {
      const tree = (props: Partial<ComponentProps<typeof TimeField>>) => <AppProviders>
        <span id="afuera">{"Revisá el campo."}</span><label htmlFor="campo">{"Campo"}</label>
        {field({ id: "campo", value, onChange: vi.fn(), ...props })}
      </AppProviders>;
      const { rerender } = render(tree({}));
      const input = await screen.findByRole("textbox", { name: "Campo" });
      await waitFor(() => expect(input).toBeEnabled());
      await waitFor(() => expect(i18n.language).toBe("es-AR"));
      expect(input).toHaveValue(shown);

      fireEvent.change(input, { target: { value: invalid } });
      expect((input as HTMLInputElement).validationMessage).toBe(message);
      fireEvent.blur(input);
      expect(screen.getByRole("alert")).toHaveTextContent(message);
      expect(input).toHaveAccessibleDescription(message);

      rerender(tree({ "aria-invalid": true, "aria-describedby": "afuera" }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(input).toHaveAttribute("aria-describedby", "afuera");
      expect(input).toHaveAttribute("aria-invalid", "true");

      rerender(tree({}));
      fireEvent.change(input, { target: { value: other } });
      expect((input as HTMLInputElement).validationMessage).toBe("");
      fireEvent.blur(input);
      expect(input).toHaveValue(shown);
      expect(input).toHaveAttribute("aria-invalid", "false");
    });
});
