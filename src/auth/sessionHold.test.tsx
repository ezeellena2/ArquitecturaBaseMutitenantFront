import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { configureI18n } from "@/shared/i18n";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/ui/dialog";
import { deliverPendingMessages, FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { SessionEndedDialog } from "./SessionEndedDialog";
import { holdSession } from "./sessionHold";
import { announceSignIn } from "./signInChannel";

beforeAll(() => configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]));
beforeEach(() => vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel));
afterEach(() => {
  // Una espera abierta sigue escuchando: no pasa al caso siguiente.
  const leave = screen.queryByRole("button", { name: "Salir sin guardar" });
  if (leave) fireEvent.click(leave);
  FakeBroadcastChannel.reset();
  vi.unstubAllGlobals();
});

const signInHref = "/login/empresa?returnUrl=%2Forg%2Fformularios&session=expired&resume=1";

/// Lucía escribía algo y su sesión terminó. `resume` es lo que contesta el servidor de ingreso con la cookie del navegador
/// después del primer intento, que no encuentra otra sesión.
function hold(resume: () => Promise<string | undefined>) {
  const result = vi.fn();
  let first = true;
  const attempt = () => {
    if (!first) return resume();
    first = false;
    return Promise.resolve(undefined);
  };
  render(<><textarea aria-label="Detalle" defaultValue="Veinte bolsas de cemento" /><SessionEndedDialog /></>);
  screen.getByRole("textbox", { name: "Detalle" }).focus();
  void holdSession({ access: "business", account: "lucia", signInHref, resume: attempt }).then(result);
  return { result, dialog: () => screen.findByRole("dialog", { name: "Tu sesión se cerró" }) };
}
const signIn = async (access: string, account: string) => { announceSignIn(access, account); await deliverPendingMessages(); };

describe("la sesión que termina con algo sin guardar", () => {
  it("avisa sin sacar lo escrito y sigue sola cuando ingresa la misma cuenta", async () => {
    const resume = vi.fn(async () => "token-nuevo");
    const { result, dialog } = hold(resume);

    expect(await dialog()).toHaveAccessibleDescription("Ingresá de nuevo para seguir. Lo que escribiste no se perdió.");
    const link = screen.getByRole("link", { name: "Ingresar de nuevo" });
    expect(link).toHaveAttribute("href", signInHref);
    expect(link).toHaveAttribute("target", "_blank");
    expect(resume).not.toHaveBeenCalled();
    await signIn("business", "lucia");

    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // Sigue en el campo donde estaba escribiendo.
    const field = screen.getByRole("textbox", { name: "Detalle" });
    expect(field).toHaveValue("Veinte bolsas de cemento");
    await waitFor(() => expect(field).toHaveFocus());
    expect(FakeBroadcastChannel.open.size).toBe(0);
  });

  it("si otra pestaña ya volvió a ingresar con esa cuenta, sigue sin avisar", async () => {
    const result = vi.fn();
    render(<SessionEndedDialog />);
    void holdSession({ access: "business", account: "lucia", signInHref, resume: async () => "token-nuevo" }).then(result);
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(FakeBroadcastChannel.open.size).toBe(0);
  });

  it("lo que llega durante el primer intento no se pierde", async () => {
    const attempts: ((token: string | undefined) => void)[] = [];
    const result = vi.fn();
    render(<SessionEndedDialog />);
    void holdSession<string>({ access: "business", account: "lucia", signInHref, resume: () => new Promise((resolve) => { attempts.push(resolve); }) }).then(result);
    await waitFor(() => expect(attempts).toHaveLength(1));
    globalThis.dispatchEvent(new Event("online"));
    attempts[0](undefined);
    await waitFor(() => expect(attempts).toHaveLength(2));
    attempts[1]("token-nuevo");
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
  });

  it("con otra cuenta no pide la sesión, lo dice, y todavía puede seguir la primera", async () => {
    const resume = vi.fn(async () => "token-nuevo");
    const { result, dialog } = hold(resume);
    await dialog();
    await signIn("business", "mateo");

    expect(await screen.findByRole("alert")).toHaveTextContent("Ingresaste con otra cuenta. Para seguir, ingresá con la misma de antes.");
    // Volver a la pestaña tampoco pide nada con la sesión de la otra cuenta.
    document.dispatchEvent(new Event("visibilitychange"));
    await deliverPendingMessages();
    expect(resume).not.toHaveBeenCalled();
    expect(result).not.toHaveBeenCalled();
    // Persona y empresa comparten la sesión del navegador: ingresar como persona también sirve.
    await signIn("consumer", "lucia");
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
  });

  it("un ingreso a Plataforma no le habla a una sesión de organización", async () => {
    const { result, dialog } = hold(async () => "token-nuevo");
    await dialog();
    await signIn("platform", "operador");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(result).not.toHaveBeenCalled();
  });

  it("lo dice si la misma cuenta ya no puede entrar a donde estaba", async () => {
    const { result, dialog } = hold(async () => { throw new Error("access_denied"); });
    await dialog();
    await signIn("business", "lucia");
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos volver a donde estabas. Puede que la organización esté suspendida o que ya no tengas acceso.");
    expect(result).not.toHaveBeenCalled();
  });

  it("si fue un corte de la conexión, sigue sola al volver", async () => {
    const { result, dialog } = hold(async () => "token-nuevo");
    await dialog();
    globalThis.dispatchEvent(new Event("online"));
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
  });

  it("al volver a la pestaña prueba sola, y un ingreso que llega durante un intento no se pierde", async () => {
    const attempts: ((token: string | undefined) => void)[] = [];
    const { result, dialog } = hold(() => new Promise((resolve) => { attempts.push(resolve); }));
    await dialog();
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(attempts).toHaveLength(1));
    // Ese intento salió antes del ingreso: su respuesta dice que todavía no hay sesión.
    await signIn("business", "lucia");
    expect(attempts).toHaveLength(1);
    attempts[0](undefined);
    await waitFor(() => expect(attempts).toHaveLength(2));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    attempts[1]("token-nuevo");
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
  });

  it("solo sale con «Salir sin guardar»: ni Escape ni una tecla que venía de la escritura eligen por la persona", async () => {
    const { result, dialog } = hold(async () => undefined);
    const opened = await dialog();
    expect(opened).toHaveFocus();
    fireEvent.keyDown(opened, { key: "Escape" });
    fireEvent.keyDown(opened, { key: "Enter" });
    expect(await dialog()).toBeVisible();
    expect(result).not.toHaveBeenCalled();
    expect(await axe(opened)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(undefined));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("un diálogo que quiere abrirse mientras espera aguarda su turno, y los botones del aviso siguen respondiendo", async () => {
    function Late() {
      const [open, setOpen] = useState(false);
      return <><button type="button" onClick={() => setOpen(true)}>{"Abrir"}</button><Dialog open={open}><DialogContent>
        <DialogTitle>{"¿Salir sin guardar?"}</DialogTitle><DialogDescription>{"Se pierde lo que cambiaste acá."}</DialogDescription></DialogContent></Dialog></>;
    }
    render(<Late />);
    const { result, dialog } = hold(async () => "token-nuevo");
    await dialog();
    fireEvent.click(screen.getByRole("button", { name: "Abrir", hidden: true }));
    expect(await dialog()).toBeVisible();
    expect(screen.queryByText("Se pierde lo que cambiaste acá.")).not.toBeInTheDocument();
    await signIn("business", "lucia");
    await waitFor(() => expect(result).toHaveBeenCalledOnce());
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
  });

  it("nunca hay un diálogo encima de otro: el que estaba abierto vuelve con lo cargado", async () => {
    function Reason() {
      const [reason, setReason] = useState("");
      return <Dialog open><DialogContent><DialogTitle>{"Rechazar"}</DialogTitle><DialogDescription>{"Escribí el motivo."}</DialogDescription>
        <input aria-label="Motivo" value={reason} onChange={(event) => setReason(event.target.value)} /></DialogContent></Dialog>;
    }
    render(<Reason />);
    fireEvent.change(screen.getByRole("textbox", { name: "Motivo" }), { target: { value: "Falta la firma" } });
    const { result, dialog } = hold(async () => "token-nuevo");
    await dialog();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await signIn("business", "lucia");
    await waitFor(() => expect(result).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog", { name: "Rechazar" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Motivo" })).toHaveValue("Falta la firma");
  });
});
