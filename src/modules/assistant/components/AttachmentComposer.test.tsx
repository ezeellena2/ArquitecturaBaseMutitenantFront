import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { AssistantRuntimeProvider, useExternalStoreRuntime, type ThreadMessageLike } from "@assistant-ui/react";
import { AttachmentComposer as Composer } from "./AttachmentComposer";

function AttachmentComposer({ onSend, ...value }: ComponentProps<typeof Composer> & Pick<typeof props, "onSend">) {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({ messages: [], convertMessage: (message) => message, isRunning: value.canStop, isSendDisabled: value.pending || value.unavailable,
    onNew: async (message) => { await onSend(message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n")); }, onCancel: async () => value.onStop() });
  return <AssistantRuntimeProvider runtime={runtime}><Composer {...value} /></AssistantRuntimeProvider>;
}

const props = { files: [], limits: { maxAttachments: 5, maxAttachmentBytes: 10 * 1024 * 1024 }, placeholder: "Preguntá algo", unavailable: false, pending: false, canStop: false, onFiles: () => {}, onSend: async (_text: string) => true, onStop: () => {} };

describe("disponibilidad y espera del compositor", () => {
  it("disponible vacío deja enviar y valida sin llamar al envío", async () => {
    const send = vi.fn(async () => true);
    const user = userEvent.setup();
    renderWithProviders(<AttachmentComposer {...props} onSend={send} />);
    const button = screen.getByRole("button", { name: "Enviar" });
    expect(button).toBeEnabled();
    expect(document.querySelector('input[type="file"]')).toHaveAttribute("tabindex", "-1");
    await user.click(button);
    expect(await screen.findByText("Escribí una consulta.")).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Tu consulta" }), { target: { value: "Una consulta" } });
    await user.click(button);
    expect(send).toHaveBeenCalledExactlyOnceWith("Una consulta");
  });

  it("un bloqueo externo apaga la acción sin anunciar una escritura", () => {
    renderWithProviders(<AttachmentComposer {...props} unavailable />);
    const send = screen.getByRole("button", { name: "Enviar" });
    expect(send).toBeDisabled();
    expect(within(send).queryByText("Guardando…")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tu consulta" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Adjuntar imágenes o PDF" })).toBeDisabled();
  });

  it("espera real anuncia el pendiente y Detener conserva su propia acción", async () => {
    const send = vi.fn(async () => true);
    const stop = vi.fn();
    const user = userEvent.setup();
    const app = renderWithProviders(<AttachmentComposer {...props} pending onSend={send} onStop={stop} />);
    const sending = screen.getByRole("button", { name: "Guardando…" });
    expect(sending).toBeDisabled();
    // Un botón de ícono cambia su dibujo por el aro y conserva su nombre (base de la 12).
    expect(sending.querySelector("[data-slot='button-ring']")).not.toBeNull();
    await user.click(sending);
    expect(send).not.toHaveBeenCalled();
    app.rerender(<AttachmentComposer {...props} pending canStop onSend={send} onStop={stop} />);
    const stopping = screen.getByRole("button", { name: "Detener" });
    expect(stopping).toBeEnabled();
    await user.click(stopping);
    expect(stop).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
  });

  // Si la pantalla se va por su cuenta (la sesión que se cierra, un mantenimiento), esto se perdía sin aviso.
  it("anota lo que tiene la caja hasta que se vacía: el texto, los archivos, el audio y lo que está saliendo", async () => {
    const user = userEvent.setup();
    const app = renderWithProviders(<AttachmentComposer {...props} />);
    const input = screen.getByRole("textbox", { name: "Tu consulta" });
    expect(hasUnsavedWork()).toBe(false);
    await user.type(input, "Una consulta");
    expect(hasUnsavedWork()).toBe(true);
    await user.clear(input);
    expect(hasUnsavedWork()).toBe(false);
    const files = [{ id: "a", file: new File(["pdf"], "a.pdf", { type: "application/pdf" }) }];
    for (const held of [{ files }, { blockAttachments: true }, { onSendAudio: () => {} }, { pending: true }]) {
      app.rerender(<AttachmentComposer {...props} {...held} />);
      expect(hasUnsavedWork()).toBe(true);
      app.rerender(<AttachmentComposer {...props} />);
      expect(hasUnsavedWork()).toBe(false);
    }
  });

  it("Tab sigue el orden de la fila: adjuntar, escribir, grabar y mandar", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AttachmentComposer {...props} audioControls={<button type="button">{"Grabar audio"}</button>} />);
    for (const name of ["Adjuntar imágenes o PDF", "Tu consulta", "Grabar audio", "Enviar"]) {
      await user.tab();
      expect(document.activeElement).toHaveAccessibleName(name);
    }
  });

  it("con un archivo elegido dice los formatos y los límites del servidor; un error ocupa su lugar", async () => {
    const files = [{ id: "a", file: new File(["pdf"], "a.pdf", { type: "application/pdf" }) }];
    const limits = { maxAttachments: 3, maxAttachmentBytes: 2_000_000 };
    const legend = "Imágenes o PDF, hasta 2 MB y 3 por consulta";
    const app = renderWithProviders(<AttachmentComposer {...props} limits={limits} />);
    expect(screen.queryByText(legend)).not.toBeInTheDocument();
    app.rerender(<AttachmentComposer {...props} limits={limits} files={files} />);
    expect(await screen.findByText(legend)).toBeVisible();
    app.rerender(<AttachmentComposer {...props} limits={limits} files={files} errorId="problema" />);
    expect(screen.queryByText(legend)).not.toBeInTheDocument();
  });
});
