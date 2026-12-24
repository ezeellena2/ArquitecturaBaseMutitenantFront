import { validationConstraints } from "@/shared/api/generated/validation";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { cardData } from "@/test/utils/phone";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { ConversationDialog, type ConversationDialogState } from "./ConversationDialog";
import { AssistantNotice } from "./AssistantNotice";

const conversation: ConversationDialogState["conversation"] = { id: "chat", title: "Mi consulta", version: 1, isSaved: false, createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z", available: true, hasDeletedAccount: false };

describe("confirmación de conversaciones", () => {
  it("renombrar reconoce cambios y volver al nombre guardado; valida sin perder el borrador", async () => {
    const confirm = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ConversationDialog value={{ kind: "rename", conversation, trigger: null }} pending={false} error={null} onClose={() => {}} onConfirm={confirm} />);
    const name = screen.getByRole("textbox", { name: "Nombre" });
    const save = screen.getByRole("button", { name: "Guardar cambios" });
    expect(save).toBeDisabled();
    fireEvent.change(name, { target: { value: "Otro nombre" } });
    expect(save).toBeEnabled();
    fireEvent.change(name, { target: { value: conversation.title } });
    expect(save).toBeDisabled();
    fireEvent.change(name, { target: { value: "   " } });
    await user.click(save);
    expect(await screen.findByText("Escribí un nombre.")).toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: "  Otro nombre  " } });
    await user.click(save);
    expect(confirm).toHaveBeenCalledExactlyOnceWith("Otro nombre");
  });

  it.each(["rename", "delete"] as const)("%s anuncia espera real e impide una segunda confirmación por UI", async (kind) => {
    const confirm = vi.fn();
    const user = userEvent.setup();
    function PendingDialog() {
      const [pending, setPending] = useState(false);
      return <ConversationDialog value={{ kind, conversation, trigger: null }} pending={pending} error={null} onClose={() => {}} onConfirm={(title) => { confirm(title); setPending(true); }} />;
    }
    renderWithProviders(<PendingDialog />);
    if (kind === "rename") fireEvent.change(screen.getByRole("textbox", { name: "Nombre" }), { target: { value: "Nuevo nombre" } });
    await user.click(screen.getByRole("button", { name: kind === "rename" ? "Guardar cambios" : "Borrar" }));
    const pendingLabel = kind === "rename" ? "Guardando…" : "Borrando…";
    const saving = await screen.findByRole("button", { name: pendingLabel });
    expect(saving).toBeDisabled();
    expect(within(saving).getByText(pendingLabel)).toBeVisible();
    await user.click(saving);
    expect(confirm).toHaveBeenCalledExactlyOnceWith(kind === "rename" ? "Nuevo nombre" : "");
    if (kind === "rename") expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Nuevo nombre");
  });

  it("el aviso anuncia que guarda la aceptación y bloquea el doble envío", async () => {
    const accept = vi.fn();
    const user = userEvent.setup();
    function PendingNotice() {
      const [pending, setPending] = useState(false);
      return <AssistantNotice pending={pending} error={null} onPrivacy={() => {}} onAccept={() => { accept(); setPending(true); }} />;
    }
    renderWithProviders(<PendingNotice />);
    await user.click(screen.getByRole("button", { name: "Entendido" }));
    const saving = screen.getByRole("button", { name: "Guardando…" });
    expect(saving).toBeDisabled();
    expect(saving.querySelector('[data-slot="button-ring"]')).not.toBeNull();
    await user.click(saving);
    expect(accept).toHaveBeenCalledOnce();
  });

  it.each([
    [{ audio: true, activeTurn: true }, "Se borran para siempre los mensajes, los archivos y los audios. Se cancela la respuesta en curso."],
    [{ audio: false, activeTurn: false }, "Se borran para siempre los mensajes y los archivos."],
  ])("borrar nombra la conversación y solo lo que se pierde: %o", async ({ audio, activeTurn }, notice) => {
    renderWithProviders(<ConversationDialog value={{ kind: "delete", conversation, trigger: null, activeTurn }} audio={audio} pending={false} error="No pudimos borrarla." onClose={() => {}} onConfirm={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "¿Borrar la conversación?" });
    expect(cardData(dialog)).toEqual([["Conversación", "Mi consulta"]]);
    expect(dialog).toHaveAccessibleDescription(notice);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("No pudimos borrarla.");
    // Lo que destruye no arranca confirmando: Enter cancela.
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    expect(await axe(dialog)).toHaveNoViolations();
  });

  it("Cancelar cierra y devuelve foco al disparador", async () => {
    const user = userEvent.setup();
    function WithTrigger() {
      const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
      return <><button onClick={(event) => setTrigger(event.currentTarget)}>{"Renombrar"}</button>{trigger ? <ConversationDialog value={{ kind: "rename", conversation, trigger }} pending={false} error={null} onClose={() => setTrigger(null)} onConfirm={() => {}} /> : null}</>;
    }
    renderWithProviders(<WithTrigger />);
    const trigger = screen.getByRole("button", { name: "Renombrar" });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

it("no envía un título excedido y acepta la longitud máxima publicada al corregirlo", async () => {
  const onConfirm = vi.fn();
  renderWithProviders(<ConversationDialog value={{ kind: "rename", trigger: null, conversation: {
    id: "chat", title: "Original", version: 1, isSaved: false, createdAtUtc: "2026-10-10T12:00:00Z", lastActivityAtUtc: "2026-10-10T12:00:00Z", available: true, hasDeletedAccount: false,
  } }} pending={false} error={null} onClose={() => {}} onConfirm={onConfirm} />);
  const input = await screen.findByRole("textbox", { name: "Nombre" });
  const maximum = validationConstraints.UpdateAssistantConversationHttpRequest.title.maxLength;
  fireEvent.change(input, { target: { value: "x".repeat(maximum + 1) } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Escribí un texto más corto.")).toBeVisible();
  expect(onConfirm).not.toHaveBeenCalled();
  const title = "x".repeat(maximum);
  fireEvent.change(input, { target: { value: title } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(title));
});
