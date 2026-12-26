import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { createQueryClient } from "@/shared/api/queryClient";
import { configureI18n } from "@/shared/i18n";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/ui/dialog";
import { deliverPendingMessages, FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { asPhone } from "@/test/utils/phone";
import { announceLegalAccepted } from "./legalAcceptedChannel";
import { acceptLegalHref, dismissLegalHold, holdLegalAcceptance, type LegalCheckOutcome } from "./legalHold";
import { LegalAcceptanceDialog } from "./LegalAcceptanceDialog";
import { SessionEndedDialog } from "./SessionEndedDialog";
import { holdSession } from "./sessionHold";
import { announceSignIn } from "./signInChannel";

beforeAll(() => configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]));
beforeEach(() => vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel));
afterEach(() => {
  dismissLegalHold();
  const leave = screen.queryByRole("button", { name: "Salir sin guardar" });
  if (leave) fireEvent.click(leave);
  FakeBroadcastChannel.reset();
  vi.unstubAllGlobals();
});

const href = acceptLegalHref("business");

function mountDialog(children?: ReactNode) {
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  return render(<QueryClientProvider client={client}>{children}<SessionEndedDialog /><LegalAcceptanceDialog /></QueryClientProvider>);
}

/// Lucía escribía algo y se publicaron términos nuevos. `check` es lo que contesta `/api/me` después de la primera
/// consulta, que encuentra términos pendientes.
function hold(check: () => Promise<LegalCheckOutcome>) {
  const result = vi.fn();
  let first = true;
  const attempt = () => {
    if (!first) return check();
    first = false;
    return Promise.resolve<LegalCheckOutcome>("pending");
  };
  mountDialog(<textarea aria-label="Detalle" defaultValue="Veinte bolsas de cemento" />);
  screen.getByRole("textbox", { name: "Detalle" }).focus();
  void holdLegalAcceptance({ access: "business", account: "lucia", acceptHref: href, check: attempt }).then(result);
  return { result, dialog: () => screen.findByRole("dialog", { name: "Actualizamos los términos" }) };
}

const accept = async (access: string, account: string) => {
  announceLegalAccepted(access, account);
  await deliverPendingMessages();
};

describe("términos nuevos con algo sin guardar", () => {
  it("avisa sin sacar lo escrito y sigue sola cuando acepta la misma cuenta", async () => {
    const check = vi.fn(async (): Promise<LegalCheckOutcome> => "accepted");
    const { result, dialog } = hold(check);

    expect(await dialog()).toHaveAccessibleDescription("Aceptá los términos nuevos para seguir. Lo que escribiste no se perdió.");
    const link = screen.getByRole("link", { name: "Aceptar términos" });
    expect(link).toHaveAttribute("href", "/aceptar-terminos?resume=1&access=business");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "opener");
    expect(check).not.toHaveBeenCalled();

    await accept("business", "lucia");

    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(true));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "Detalle" });
    expect(field).toHaveValue("Veinte bolsas de cemento");
    await waitFor(() => expect(field).toHaveFocus());
    expect(FakeBroadcastChannel.open.size).toBe(0);
  });

  it("si otra pestaña ya los aceptó con esa cuenta, sigue sin avisar", async () => {
    const result = vi.fn();
    mountDialog();
    void holdLegalAcceptance({ access: "business", account: "lucia", acceptHref: href, check: async () => "accepted" }).then(result);
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(true));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(FakeBroadcastChannel.open.size).toBe(0);
  });

  it("lo que llega durante la primera consulta no se pierde", async () => {
    const attempts: ((outcome: LegalCheckOutcome) => void)[] = [];
    const result = vi.fn();
    mountDialog();
    void holdLegalAcceptance({
      access: "business", account: "lucia", acceptHref: href,
      check: () => new Promise((resolve) => { attempts.push(resolve); }),
    }).then(result);
    await waitFor(() => expect(attempts).toHaveLength(1));
    globalThis.dispatchEvent(new Event("online"));
    attempts[0]("pending");
    await waitFor(() => expect(attempts).toHaveLength(2));
    attempts[1]("accepted");
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(true));
  });

  it("con otra cuenta no sigue, lo dice, y todavía puede seguir la primera", async () => {
    const check = vi.fn(async (): Promise<LegalCheckOutcome> => "accepted");
    const { result, dialog } = hold(check);
    await dialog();
    await accept("business", "mateo");

    expect(await screen.findByRole("alert")).toHaveTextContent("Aceptaste con otra cuenta. Para seguir, aceptá con la misma de antes.");
    document.dispatchEvent(new Event("visibilitychange"));
    await deliverPendingMessages();
    expect(check).not.toHaveBeenCalled();
    expect(result).not.toHaveBeenCalled();
    // Persona y empresa comparten la cuenta: aceptar desde persona también sirve.
    await accept("consumer", "lucia");
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(true));
  });

  it("una aceptación en Plataforma no le habla a una sesión de organización", async () => {
    const { result, dialog } = hold(async () => "accepted");
    await dialog();
    await accept("platform", "operador");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(result).not.toHaveBeenCalled();
  });

  it("si todavía falta aceptar términos vigentes, lo dice y sigue esperando", async () => {
    const { result, dialog } = hold(async () => "pending");
    await dialog();
    await accept("business", "lucia");
    expect(await screen.findByRole("alert")).toHaveTextContent("Todavía falta aceptar los términos vigentes. Revisá la otra pestaña y volvé a aceptar.");
    expect(result).not.toHaveBeenCalled();
  });

  it("si falla la conexión al consultar, queda abierto y sigue solo al volver", async () => {
    let online = false;
    const { result, dialog } = hold(async () => online ? "accepted" : "error");
    await dialog();
    document.dispatchEvent(new Event("visibilitychange"));
    await deliverPendingMessages();
    expect(result).not.toHaveBeenCalled();
    online = true;
    globalThis.dispatchEvent(new Event("online"));
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(true));
  });

  it("solo sale con «Salir sin guardar» y cumple accesibilidad también en 390 px", async () => {
    const restore = asPhone();
    try {
      const onLeave = vi.fn();
      const result = vi.fn();
      mountDialog(<textarea aria-label="Detalle" defaultValue="Borrador" />);
      void holdLegalAcceptance({ access: "business", account: "lucia", acceptHref: href, check: async () => "pending", onLeave }).then(result);
      const opened = await screen.findByRole("dialog", { name: "Actualizamos los términos" });
      expect(opened).toHaveFocus();
      fireEvent.keyDown(opened, { key: "Escape" });
      fireEvent.keyDown(opened, { key: "Enter" });
      expect(opened).toBeVisible();
      expect(result).not.toHaveBeenCalled();
      expect(await axe(opened)).toHaveNoViolations();

      fireEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));
      await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(false));
      expect(onLeave).toHaveBeenCalledOnce();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("nunca muestra un diálogo encima de otro y «Tu sesión se cerró» siempre va primero", async () => {
    function Reason() {
      const [reason, setReason] = useState("");
      return <Dialog open><DialogContent><DialogTitle>{"Rechazar"}</DialogTitle><DialogDescription>{"Escribí el motivo."}</DialogDescription>
        <input aria-label="Motivo" value={reason} onChange={(event) => setReason(event.target.value)} /></DialogContent></Dialog>;
    }
    mountDialog(<Reason />);
    fireEvent.change(screen.getByRole("textbox", { name: "Motivo" }), { target: { value: "Falta la firma" } });
    const legalResult = vi.fn();
    void holdLegalAcceptance({ access: "business", account: "lucia", acceptHref: href, check: async () => "pending" }).then(legalResult);
    expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    // Si encima vence la sesión, «Tu sesión se cerró» tapa a términos y al volver reaparece términos.
    let firstResume = true;
    const sessionResult = vi.fn();
    void holdSession({
      access: "business", account: "lucia", signInHref: "/login/empresa",
      resume: async () => { if (firstResume) { firstResume = false; return undefined; } return "token-nuevo"; },
    }).then(sessionResult);
    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    announceSignIn("business", "lucia");
    await deliverPendingMessages();
    await waitFor(() => expect(sessionResult).toHaveBeenCalledExactlyOnceWith("token-nuevo"));
    expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(legalResult).toHaveBeenCalledExactlyOnceWith(false));
    expect(screen.getByRole("dialog", { name: "Rechazar" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Motivo" })).toHaveValue("Falta la firma");
  });
});
