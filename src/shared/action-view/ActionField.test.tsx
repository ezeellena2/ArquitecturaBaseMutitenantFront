import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers";
import { queryClient } from "@/shared/api/queryClient";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { ActionField } from "./ActionField";
import type { FieldDefinition, FieldProps } from "./fields";

const messages = { unavailable: "Abrí la aplicación", invalid: "Revisá el valor", editRows: "Corregí la fila en la aplicación" };
const change = vi.fn();
function control(type: FieldDefinition["type"], value: unknown, props: Partial<FieldProps> = {}, rules: Partial<FieldDefinition> = {}) {
  const field = { name: "example", fieldName: "Ejemplo", required: false, type, ...rules };
  return <ActionField field={field} messages={messages} values={[{ field: field.name, value }]} onChange={change} {...props} />;
}

describe("F1 · controles de la vista", () => {
  beforeEach(() => { queryClient.clear(); localStorage.clear(); change.mockClear(); });

  it.each(["text", "longText", "email"] as const)("asocia el error y el límite en %s", (type) => {
    render(<AppProviders>{control(type, "", { error: "Ya existe" }, { maxLength: 60, required: true })}</AppProviders>);
    const input = screen.getByRole("textbox", { name: "Ejemplo" });
    expect(input).toHaveAccessibleDescription("Ya existe");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("maxlength", "60");
    fireEvent.change(input, { target: { value: "ABC" } });
    expect(change).toHaveBeenCalledWith(type === "email" ? "abc" : "ABC");
  });

  it("el consentimiento nunca llega marcado desde la propuesta", () => {
    render(<AppProviders>{control("consent", true)}</AppProviders>);
    const box = screen.getByRole("checkbox", { name: "Ejemplo" });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    expect(change).toHaveBeenCalledWith(true);
  });

  it("un booleano ausente se distingue del falso explícito", () => {
    render(<AppProviders>{control("boolean", null)}</AppProviders>);
    expect(screen.getByRole("checkbox")).toBePartiallyChecked();
  });

  it("una referencia corregida reemplaza a la selección anterior", () => {
    render(<AppProviders>{control("record", "b", {
      selected: [{ value: "a", label: "Anterior" }], options: [{ value: "b", label: "Actual" }],
    })}</AppProviders>);
    expect(screen.getByRole("button", { name: "Ejemplo Actual" })).toBeVisible();
  });

  it("distingue un falso explícito y bloquea un segundo cambio durante el envío", () => {
    render(<AppProviders>{control("boolean", false, { disabled: true })}</AppProviders>);
    const box = screen.getByRole("checkbox");
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    expect(change).not.toHaveBeenCalled();
  });

  it.each(["integer", "decimal", "date", "money", "phone"] as const)("usa el control común con datos simulados para %s", async (type) => {
    const initial = { integer: 10, decimal: 1.25, money: { amount: "12.30", currency: "ARS" }, date: "2026-12-31", phone: null };
    render(<AppProviders>{control(type, initial[type])}</AppProviders>);
    const input = await screen.findByLabelText("Ejemplo");
    await waitFor(() => expect(input).toBeEnabled());
    if (type === "phone") expect(input).toHaveAttribute("type", "tel");
    else expect((input as HTMLInputElement).value).not.toBe("");
  });

  it("conserva los ceros fiscales con máscara simulada", () => {
    render(<AppProviders>{control("taxId", "001", { taxType: referenceDataFixture().taxIdTypes[0] })}</AppProviders>);
    const field = screen.getByLabelText("Ejemplo");
    expect(field).toHaveValue("001");
    expect(field).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(field, { target: { value: "00-123" } });
    expect(change).toHaveBeenCalledWith("00123");
  });

  it.each(["choices", "choice", "record"] as const)("solo muestra nombres autorizados en %s", async (type) => {
    render(<AppProviders>{control(type, type === "choices" ? { op: "add", id: "secret" } : "secret",
      { options: [{ value: "secret", label: "Norte" }] })}</AppProviders>);
    expect(await screen.findByRole("button", { name: "Ejemplo Norte" })).toBeVisible();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("marca un entero fuera de rango y no adivina el tipo fiscal", () => {
    render(<AppProviders>{control("integer", 3.5, {}, { maximum: 3 })}{control("taxId", "001")}</AppProviders>);
    expect(screen.getByLabelText("Ejemplo")).toHaveAccessibleDescription(messages.invalid);
    expect(screen.getByText(messages.unavailable)).toBeVisible();
    expect(screen.queryByDisplayValue("001")).toBeNull();
  });

  it("distingue etiquetas por columna, fechas y decimales sin editar filas", async () => {
    const value = { op: "change", key: "internal", row: { room: "a", member: "b", date: "2026-12-31", price: 1234.5 } };
    const itemFields: FieldDefinition[] = (["choice", "record", "date", "decimal"] as const).map((type, index) => ({
      type, name: Object.keys(value.row)[index]!, fieldName: type, required: false,
    }));
    render(<AppProviders>{control("items", null, {
      values: [{ field: "example", value, rowLabels: { room: "Norte", member: "Ana" } }],
    }, { itemFields, itemKey: "room" })}</AppProviders>);
    expect(await screen.findByText("31/12/2026")).toBeVisible();
    expect(screen.getByText(/1\.234,5/)).toBeVisible();
    expect(screen.getByText("Norte")).toBeVisible();
    expect(screen.getByText("Ana")).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("internal")).toBeNull();
  });

  it("en las filas espera el formato del teléfono y exige la referencia fiscal de la columna", async () => {
    const field: Partial<FieldDefinition> = { itemKey: "code", itemFields: [
      { name: "phone", type: "phone", fieldName: "Teléfono", required: true },
      { name: "tax", type: "taxId", fieldName: "Documento", required: true },
    ] };
    const value = { op: "add", key: "x", row: { phone: "+5491123456789", tax: "20123456786" } };
    const { rerender } = render(<AppProviders>{control("items", value, {}, field)}</AppProviders>);
    expect(screen.queryAllByText(/23456789|20123456786/)).toHaveLength(0);
    expect(screen.getByText(messages.unavailable)).toBeVisible();
    rerender(<AppProviders>{control("items", value, { rowTaxTypes: { tax: referenceDataFixture().taxIdTypes[0]! } }, field)}</AppProviders>);
    expect(await screen.findByText("20-12345678-6")).toBeVisible();
    expect(await screen.findByText("011 15-2345-6789")).toBeVisible();
  });

  it("oculta referencias sin etiqueta y rechaza tipos desconocidos", () => {
    render(<AppProviders>{control("items", { op: "add", key: "x", row: { r: "privado" } }, {},
      { itemKey: "r", itemFields: [{ name: "r", fieldName: "Rol", type: "record", required: false }] })}
      {control("future" as FieldDefinition["type"], "privado")}</AppProviders>);
    expect(screen.getAllByText(messages.unavailable)).toHaveLength(2);
    expect(screen.queryByText("privado")).toBeNull();
  });

  it.each([null, "privado"])("VM-10 rechaza la fila completa ante una columna desconocida con valor %s", (value) => {
    const row = { name: "Sede", other: value };
    render(<AppProviders>{control("items", { op: "add", key: "x", row }, {}, {
      itemKey: "name", itemFields: [
        { name: "name", fieldName: "Nombre", type: "text", required: true },
        { name: "other", fieldName: "Otro", type: "future" as FieldDefinition["type"], required: false },
      ],
    })}</AppProviders>);
    expect(screen.getByText(messages.unavailable)).toBeVisible();
    expect(screen.queryByText(/Sede|privado/)).toBeNull();
  });

  it("no inventa la moneda de un importe ajeno al catálogo, ni siquiera dentro de una fila", async () => {
    const amount = { currency: "ZZZ", amount: 230 };
    render(<AppProviders>{control("money", amount)}
      {control("items", { op: "add", key: "a", row: { price: amount } }, {}, {
        itemKey: "code", itemFields: [{ name: "price", fieldName: "Precio", type: "money", required: true }],
      })}</AppProviders>);
    expect(await screen.findAllByText(messages.unavailable)).toHaveLength(2);
    expect(screen.queryByText(/230/)).toBeNull();
  });
});
