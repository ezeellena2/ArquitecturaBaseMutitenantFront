// V3F-Grabacion. El selector y los medios son dobles. Ninguna prueba solicita permisos del equipo.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { monotonicNow } from "@/shared/time/serverClock";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { RecordingState } from "../lib/screenRecording";
import { RecordingActions, RecordingBar } from "./RecordingControls";

function show(state: RecordingState = { phase: "idle" }, phone = false) {
  const onStart = vi.fn(), onCancel = vi.fn(), onStop = vi.fn(), onChoose = vi.fn();
  const view = (next: RecordingState, mobile: boolean) =>
    <AppChromeProvider value={{ phone: mobile, parent: null, subtitle: null, hideBottomNav: vi.fn() }}>
      <RecordingActions state={next} onStart={onStart} onChoose={onChoose} />
      <RecordingBar state={next} onCancel={onCancel} onStop={onStop} />
    </AppChromeProvider>;
  const { rerender, unmount } = renderWithProviders(view(state, phone), { as: "business-admin" });
  return { onStart, onCancel, onStop, onChoose, unmount,
    change: (next: RecordingState, mobile = phone) => rerender(view(next, mobile)) };
}

const button = (name: string) => screen.getByRole("button", { name });

it("barra V3F delega el cambio de organización solo si el marco lo ofrece durante la grabación", async () => {
  const user = userEvent.setup();
  const state = { phase: "recording", startedAt: monotonicNow(), durationMs: 120000 } as const;
  const onSwitchOrganization = vi.fn(), onCancel = vi.fn(), onStop = vi.fn();
  const bar = (next: RecordingState, change?: () => void) =>
    <RecordingBar state={next} onCancel={onCancel} onStop={onStop} onSwitchOrganization={change} />;
  const { rerender } = renderWithProviders(bar(state), { as: "business-admin" });
  const switchOrg = { name: "Cambiar organización" };
  expect(await screen.findByRole("button", { name: "Detener" })).toBeVisible();
  expect(screen.queryByRole("button", switchOrg)).not.toBeInTheDocument();
  rerender(bar(state, onSwitchOrganization));
  await user.click(screen.getByRole("button", switchOrg));
  expect(onSwitchOrganization).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
  expect(onStop).not.toHaveBeenCalled();
  expect(button("Detener")).toBeVisible();
  rerender(bar({ phase: "requesting" }, onSwitchOrganization));
  expect(screen.queryByRole("button", switchOrg)).not.toBeInTheDocument();
});

it("hoja V3F permite cancelar sin elegir video y devuelve el foco a la entrada", async () => {
  const user = userEvent.setup();
  const { onChoose, onStart } = show({ phase: "idle" }, true);
  const trigger = await screen.findByRole("button", { name: "Adjuntar video" });
  await user.click(trigger);
  const sheet = within(screen.getByRole("dialog", { name: "Adjuntar un video" }));
  expect(sheet.queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
  await user.click(sheet.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(onChoose).not.toHaveBeenCalled();
  expect(onStart).not.toHaveBeenCalled();
});

it("explica qué se captura, permite cancelar y solo pide permiso al confirmar", async () => {
  const user = userEvent.setup();
  const { onStart, onCancel, change } = show();
  await user.click(await screen.findByRole("button", { name: "Grabar pantalla" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent(/sin audio/i);
  expect(dialog).toHaveTextContent(/datos privados/i);
  expect(within(dialog).getByRole("button", { name: "Cancelar" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(onStart).not.toHaveBeenCalled();
  await user.click(await screen.findByRole("button", { name: "Grabar pantalla" }));
  await user.click(button("Grabar"));
  expect(onStart).toHaveBeenCalledTimes(1);
  change({ phase: "requesting" });
  expect(screen.queryByRole("button", { name: "Grabar pantalla" })).not.toBeInTheDocument();
  await user.click(button("Cancelar"));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it("muestra el tiempo real ya transcurrido, admite cambio de ancho y no duplica el corte del controlador", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
  try {
    const state = { phase: "recording", startedAt: monotonicNow() - 38250, durationMs: 120000 } as const;
    const { onStop, change } = show(state);
    expect(screen.getByRole("timer")).toHaveTextContent("00:38 / 02:00");
    act(() => vi.advanceTimersByTime(2000));
    change(state, true);
    expect(screen.getByRole("timer")).toHaveTextContent("00:40 / 02:00");
    expect(screen.queryByRole("button", { name: "Adjuntar video" })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(90000));
    expect(screen.getByRole("timer")).toHaveTextContent("02:00 / 02:00");
    expect(onStop).not.toHaveBeenCalled();
    fireEvent.click(button("Detener"));
    expect(onStop).toHaveBeenCalledTimes(1);
    change({ phase: "stopping", reason: "user" });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    change({ phase: "ready", reason: "user", video: new Blob(["video ficticio"]) });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  } finally { vi.useRealTimers(); }
});

it.each([["Cámara", "camera"], ["Galería", "gallery"]])("en el teléfono solo comunica la elección de %s", async (name, source) => {
  const user = userEvent.setup();
  const { onChoose, onStart } = show({ phase: "idle" }, true);
  expect(screen.queryByRole("button", { name: "Grabar pantalla" })).not.toBeInTheDocument();
  await user.click(button("Adjuntar video"));
  await user.keyboard("{Escape}");
  expect(onChoose).not.toHaveBeenCalled();
  await user.click(button("Adjuntar video"));
  await user.click(button(name));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith(source);
  expect(onStart).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("al descartar desaparece el aviso abierto sin delegar una acción pendiente", async () => {
  const user = userEvent.setup();
  const { onStart, change, onChoose } = show();
  await user.click(await screen.findByRole("button", { name: "Grabar pantalla" }));
  change({ phase: "discarded" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(onChoose).not.toHaveBeenCalled();
  expect(onStart).not.toHaveBeenCalled();
});

it("al negar el permiso se puede seguir con un archivo, sin volver a pedirlo", async () => {
  const user = userEvent.setup();
  const { onStart, onChoose, change } = show({ phase: "denied" });
  expect(screen.getByText(/no diste permiso/i)).toBeVisible();
  await user.click(button("Adjuntar video"));
  expect(onChoose).toHaveBeenCalledExactlyOnceWith("file");
  expect(onStart).not.toHaveBeenCalled();
  change({ phase: "unsupported" });
  expect(screen.queryByRole("button", { name: "Grabar pantalla" })).not.toBeInTheDocument();
  expect(button("Adjuntar video")).toBeVisible();
  change({ phase: "unavailable" });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("sin acciones disponibles no muestra opciones incompletas", () => {
  renderWithProviders(<RecordingActions state={{ phase: "idle" }} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
