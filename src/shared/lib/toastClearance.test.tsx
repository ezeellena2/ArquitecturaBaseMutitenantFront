import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppChromeProvider } from "@/shared/ui/app/AppChrome";
import { FixedActions } from "@/shared/ui/app/FixedActions";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/shared/ui/dialog";
import { Page } from "@/shared/ui/Page";
import { toastErrorWithCode, toastSuccess, Toaster } from "@/shared/ui/sonner";
import { keepToastsAbove } from "./toastClearance";

const variable = (name: string) => document.documentElement.style.getPropertyValue(name);
const clearance = () => variable("--sobre-el-pie");
let rects: Record<string, { top: number; bottom: number }> = {};

function place(next: typeof rects) {
  rects = next;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const slot = this.matches("[data-sonner-toaster]") ? "toaster" : this.matches("[data-sonner-toast]") ? "toast" : this.dataset.slot ?? "";
    const rect = rects[slot] ?? { top: 0, bottom: 0 };
    return new DOMRect(0, rect.top, 300, rect.bottom - rect.top);
  });
}

function sheet(children?: ReactNode) {
  return <Dialog open><DialogContent aria-describedby={undefined}><DialogTitle>{"Dar de baja"}</DialogTitle>{children}</DialogContent></Dialog>;
}

afterEach(() => vi.restoreAllMocks());

// La ventana de jsdom mide 768 de alto.
describe("toastClearance", () => {
  it("los avisos quedan por encima del pie de la página y vuelven abajo cuando se va", () => {
    place({ "page-actions": { top: 700, bottom: 768 } });
    const { rerender } = render(<Page title="Roles" footerActions actions={<button type="button">{"Guardar"}</button>}>{"Datos"}</Page>);
    expect(clearance()).toBe("68px");
    // En una ventana angosta los botones bajan de renglón y el pie crece.
    place({ "page-actions": { top: 650, bottom: 768 } });
    window.dispatchEvent(new Event("resize"));
    expect(clearance()).toBe("118px");
    rerender(<Page title="Roles">{"Datos"}</Page>);
    expect(clearance()).toBe("");
  });

  it("en el teléfono cuenta la barra de acciones", () => {
    place({ "fixed-actions": { top: 693, bottom: 768 } });
    render(<AppChromeProvider value={{ phone: true, parent: null, subtitle: null, hideBottomNav: () => {} }}><FixedActions><button type="button">{"Guardar"}</button></FixedActions></AppChromeProvider>);
    expect(clearance()).toBe("75px");
  });

  it("con dos a la vez gana el más alto, y una caja a media pantalla deja el aviso abajo", () => {
    place({ nav: { top: 700, bottom: 768 }, box: { top: 600, bottom: 690 } });
    render(<><div ref={keepToastsAbove} data-slot="nav" /><div ref={keepToastsAbove} data-slot="box" /></>);
    expect(clearance()).toBe("168px");
    // Al desplazar, la caja de escribir del Inicio sube: debajo ya entra un aviso.
    place({ nav: { top: 700, bottom: 768 }, box: { top: 300, bottom: 390 } });
    window.dispatchEvent(new Event("scroll"));
    expect(clearance()).toBe("68px");
  });

  it("vuelve a medir con cada aviso, aunque el pie se haya corrido sin cambiar de tamaño", async () => {
    place({ box: { top: 300, bottom: 390 } });
    render(<><div ref={keepToastsAbove} data-slot="box" /><Toaster /></>);
    expect(clearance()).toBe("");
    place({ box: { top: 660, bottom: 750 } });
    act(() => toastSuccess("Se guardó el borrador."));
    expect(await screen.findByText("Se guardó el borrador.")).toBeInTheDocument();
    expect(clearance()).toBe("108px");
  });

  // Lo que quedó atrás no se usa: la caja de escribir del Asistente dejaba el aviso en el medio de «Conversaciones».
  it("con un diálogo abierto no cuenta lo que quedó atrás, y al cerrarlo vuelve a contar", () => {
    const behind = <><div ref={keepToastsAbove} data-slot="nav" /><div ref={keepToastsAbove} data-slot="box" /></>;
    place({ nav: { top: 700, bottom: 768 }, box: { top: 600, bottom: 690 }, "dialog-content": { top: 16, bottom: 768 } });
    const { rerender } = render(<>{behind}{sheet()}</>);
    expect(clearance()).toBe("");
    rerender(behind);
    expect(clearance()).toBe("168px");
  });

  it("una hoja que deja lugar arriba se lee entera; una que ocupa la pantalla deja el aviso arriba de su pie", () => {
    const footer = <DialogFooter><button type="button">{"Dar de baja"}</button></DialogFooter>;
    place({ "dialog-content": { top: 560, bottom: 768 }, "dialog-footer": { top: 696, bottom: 768 } });
    const { unmount } = render(sheet(footer));
    expect(clearance()).toBe("208px");
    unmount();
    place({ "dialog-content": { top: 16, bottom: 768 }, "dialog-footer": { top: 696, bottom: 768 } });
    render(sheet(footer));
    expect(clearance()).toBe("72px");
  });

  // El aviso de una organización en mantenimiento, en un teléfono de 320 × 640: arriba de la hoja entraba uno de una línea, y no ese.
  it.each([["corto", 48, "648px"], ["de varias líneas", 140, "72px"]])("arriba de la hoja va solo si entra entero: uno %s", async (_name, height, expected) => {
    place({ toast: { top: 0, bottom: height }, "dialog-content": { top: 120, bottom: 768 }, "dialog-footer": { top: 696, bottom: 768 } });
    render(<><Toaster />{sheet(<DialogFooter><button type="button">{"Guardar"}</button></DialogFooter>)}</>);
    act(() => toastSuccess("Empresa A está en mantenimiento."));
    expect(await screen.findByText("Empresa A está en mantenimiento.")).toBeInTheDocument();
    expect(clearance()).toBe(expected);
  });

  it("no mide mientras la hoja sube: espera a que termine", () => {
    const running = vi.fn(() => [{ playState: "running" }]);
    Object.defineProperty(HTMLElement.prototype, "getAnimations", { configurable: true, value: running });
    try {
      place({ nav: { top: 700, bottom: 768 }, "dialog-content": { top: 768, bottom: 976 } });
      const nav = <div ref={keepToastsAbove} data-slot="nav" />;
      const { rerender } = render(nav);
      rerender(<>{nav}{sheet()}</>);
      expect(clearance()).toBe("68px");
      running.mockReturnValue([{ playState: "finished" }]);
      place({ nav: { top: 700, bottom: 768 }, "dialog-content": { top: 560, bottom: 768 } });
      window.dispatchEvent(new Event("animationend"));
      expect(clearance()).toBe("208px");
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
    }
  });

  // M-WA-Difusiones: el «+» flotante sube por encima de los avisos que se ven y vuelve a su lugar cuando se van.
  it("dice hasta dónde llegan los avisos, para que el «+» no quede tapado", async () => {
    place({ toaster: { top: 687, bottom: 687 }, toast: { top: 641, bottom: 687 } });
    render(<Toaster />);
    expect(variable("--sobre-los-avisos")).toBe("");
    act(() => toastSuccess("Se guardó el borrador."));
    await screen.findByText("Se guardó el borrador.");
    expect(variable("--sobre-los-avisos")).toBe("127px");
    act(() => toastSuccess("Se mandó la difusión."));
    await screen.findByText("Se mandó la difusión.");
    expect(variable("--sobre-los-avisos")).toBe("141px");
    act(() => { toast.dismiss(); });
    await waitFor(() => expect(variable("--sobre-los-avisos")).toBe(""));
  });
});

describe("un aviso por encima de un diálogo", () => {
  it("se puede cerrar y responde su acción, sin cerrar el diálogo ni pasarle el toque", async () => {
    const user = userEvent.setup();
    const copy = vi.fn();
    const close = vi.fn();
    const outside = vi.fn();
    render(<><Toaster /><Dialog open onOpenChange={close}>
      <DialogContent aria-describedby={undefined} onInteractOutside={outside}><DialogTitle>{"Editar empresa"}</DialogTitle><input aria-label="Nombre" /></DialogContent>
    </Dialog></>);
    act(() => toastErrorWithCode("Algo salió mal.", { label: "Copiar código", onClick: copy }));
    await user.click(await screen.findByRole("button", { name: "Copiar código" }));
    expect(copy).toHaveBeenCalledOnce();
    act(() => toastErrorWithCode("Algo salió mal otra vez.", { label: "Copiar código", onClick: copy }));
    const second = (await screen.findByText("Algo salió mal otra vez.")).closest("li")!;
    await user.click(second.querySelector("[data-close-button]")!);
    expect(outside).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Editar empresa" })).toBeInTheDocument();
  });
});
