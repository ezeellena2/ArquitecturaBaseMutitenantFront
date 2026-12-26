import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "./dialog";
import { EmojiField } from "./EmojiField";
import { EmojiPickerView } from "./EmojiPickerView";
import { FormField } from "./FormField";

/** Un diálogo con el campo, como los de carpetas: el selector reemplaza su vista. */
function Host({ initial = "🚜", onChoose }: { readonly initial?: string; readonly onChoose: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  const [picking, setPicking] = useState(false);
  return (
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        {picking
          ? <EmojiPickerView value={value} onCancel={() => setPicking(false)} onChoose={(next) => { setValue(next); onChoose(next); setPicking(false); }} />
          : <FormField label="Ícono"><EmojiField value={value} onOpenPicker={() => setPicking(true)} /></FormField>}
      </DialogContent>
    </Dialog>
  );
}

async function openPicker(initial?: string) {
  const onChoose = vi.fn();
  const user = userEvent.setup();
  render(<Host initial={initial} onChoose={onChoose} />);
  const open = async () => {
    await user.click(screen.getByRole("button", { name: /^Cambiar ícono/ }));
    await screen.findByRole("radiogroup", { name: "Íconos" });
  };
  await open();
  return { onChoose, user, open };
}

// Por su texto: buscar cada uno por su nombre accesible, entre cientos, tarda segundos en jsdom.
const icon = (name: string) => screen.getByText(name).closest("[role=radio]")!;
const shown = () => [...document.querySelectorAll("[role=radio]")].map((radio) => radio.getAttribute("value"));
const group = (name: string) => screen.getByRole("button", { name });
const searchbox = () => screen.getByRole("searchbox", { name: "Buscar ícono" });
/** De una vez: cada letra vuelve a dibujar cientos de íconos. */
async function search(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.clear(searchbox());
  await user.click(searchbox());
  await user.paste(text);
}

describe("Elegir ícono", () => {
  it("abre en el mismo diálogo, en el grupo del elegido y con el buscador listo", async () => {
    await openPicker();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("dialog", { name: "Elegir ícono" })).toBeVisible();
    expect(searchbox()).toHaveFocus();
    expect(icon("tractor")).toBeChecked();
    expect(group("Viajes y lugares")).toHaveAttribute("aria-pressed", "true");
    expect(shown()).not.toContain("🐄");
  });

  it("busca en todos los grupos sin tildes, primero por el nombre", async () => {
    const { user } = await openPicker();
    await search(user, "camion");
    await waitFor(() => expect(shown()[0]).toBe("🚚"));
    await search(user, "lluvia");
    await waitFor(() => expect(shown()).toEqual(expect.arrayContaining(["🌧️", "☔"])));
  });

  it("dice cuando no hay ninguno, y tocar un grupo deja la búsqueda", async () => {
    const { user } = await openPicker();
    await search(user, "xqx");
    expect(await screen.findByText("No hay íconos con «xqx».")).toBeVisible();
    await user.click(group("Animales y naturaleza"));
    expect(searchbox()).toHaveValue("");
    await waitFor(() => expect(shown()).toContain("🐄"));
  });

  it("«Cancelar» no cambia nada, y doble clic elige sin tocar «Elegir»", async () => {
    const { onChoose, user, open } = await openPicker();
    await user.click(icon("camión de reparto"));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cambiar ícono (🚜)" })).toBeVisible();

    await open();
    await user.dblClick(icon("camión de reparto"));
    expect(onChoose.mock.calls).toEqual([["🚚"]]);
    expect(screen.getByRole("button", { name: "Cambiar ícono (🚚)" })).toBeVisible();
  });

  it("«Elegir» toma el marcado", async () => {
    const { onChoose, user } = await openPicker();
    await user.click(icon("camión de reparto"));
    await user.click(screen.getByRole("button", { name: "Elegir" }));
    expect(onChoose.mock.calls).toEqual([["🚚"]]);
  });
});
