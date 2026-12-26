import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { ComposerState } from "../lib/conversation";
import { ChatComposer } from "./ChatComposer";

const composerView = (state: ComposerState, { phone = false, sending = false } = {}) => <ChatComposer state={state} phone={phone} sendPending={sending} notePending={false}
  sendFormAction={{ onOpen: vi.fn() }} onAttach={vi.fn()} onSend={vi.fn()} onNote={vi.fn()} onChooseTemplate={vi.fn()} onExplain={vi.fn()} />;

async function composer(...args: Parameters<typeof composerView>) {
  const view = renderWithProviders(composerView(...args));
  await screen.findByRole("button", { name: "Adjuntar un archivo" });
  return { ...view, bar: view.container.querySelector('[data-slot="chat-composer"]')! };
}
const names = (bar: Element) => [...bar.querySelectorAll("button, textarea")].map((control) => control.getAttribute("aria-label") ?? control.textContent);

// A 768 con el menú abierto la caja mide 358: los cuatro botones no entran en un renglón, el campo quedaba de 26 («E / s»)
// y «Enviar» se cortaba.
describe("ChatComposer en una columna angosta", () => {
  it("el campo conserva lugar para escribir y los dos botones bajan juntos, a la derecha y en el orden del teclado", async () => {
    const { bar, container } = await composer({ kind: "open" });
    expect(bar).toHaveClass("flex-wrap", "justify-end");
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveClass("flex-[1_1_10rem]");
    expect(screen.getByRole("button", { name: "Enviar" }).parentElement).toContainElement(screen.getByRole("button", { name: "Enviar formulario" }));
    expect(names(bar)).toEqual(["Nota interna", "Adjuntar un archivo", "Mensaje", "Enviar formulario", "Enviar"]);
    // La ayuda de la nota es más larga: su campo pide más.
    await userEvent.click(screen.getByRole("button", { name: "Nota interna" }));
    expect(screen.getByRole("textbox", { name: "Nota interna" })).toHaveClass("flex-[1_1_15rem]");
    expect(names(bar)).toEqual(["Nota interna", "Nota interna", "Guardar nota"]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("mientras manda, el campo cede lo que crece «Enviando…», así los botones no cambian de renglón", async () => {
    await composer({ kind: "open" }, { sending: true });
    expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveClass("flex-[1_1_7rem]");
  });

  it.each([
    [{ kind: "windowClosed" }, "Pasaron 24 horas"],
    [{ kind: "takenByOther", name: "Tomás Acosta" }, "Lo atiende Tomás Acosta"],
    [{ kind: "reconnectRequired" }, "Número para reconectar"],
    [{ kind: "readOnly" }, "Número desconectado"],
  ] as const)("lo que se lee en lugar del campo también conserva su ancho (%o)", async (state, text) => {
    const { bar } = await composer(state);
    expect(bar).toHaveClass("flex-wrap");
    expect(screen.getByText(text).closest('[class~="flex-[1_1_9rem]"]')).not.toBeNull();
  });

  it("en el teléfono sigue en un renglón, con «Enviar» como ícono", async () => {
    const { bar } = await composer({ kind: "open" }, { phone: true });
    expect(bar).not.toHaveClass("flex-wrap");
    expect(screen.getByRole("textbox", { name: "Mensaje" })).toHaveClass("flex-1");
  });
});

// Si la pantalla se va por su cuenta (la sesión que se cierra, un mantenimiento), lo escrito se perdía sin aviso.
it("anota lo escrito en el mensaje y en la nota hasta que se vacían, también si no se puede responder", async () => {
  const user = userEvent.setup();
  const { rerender } = await composer({ kind: "open" });
  expect(hasUnsavedWork()).toBe(false);
  await user.type(screen.getByRole("textbox", { name: "Mensaje" }), "Te paso el presupuesto");
  expect(hasUnsavedWork()).toBe(true);
  // Otra persona tomó el chat: el campo no se ve, y el borrador vuelve cuando se libera.
  rerender(composerView({ kind: "takenByOther", name: "Tomás Acosta" }));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(hasUnsavedWork()).toBe(true);
  rerender(composerView({ kind: "open" }));
  await user.clear(screen.getByRole("textbox", { name: "Mensaje" }));
  expect(hasUnsavedWork()).toBe(false);

  await user.click(screen.getByRole("button", { name: "Nota interna" }));
  await user.type(screen.getByRole("textbox", { name: "Nota interna" }), "Pide factura A");
  expect(hasUnsavedWork()).toBe(true);
  cleanup();
  expect(hasUnsavedWork()).toBe(false);
});
