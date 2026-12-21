import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { CheckboxField } from "./CheckboxField";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "./dialog";

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

describe("Dialog mobile layout", () => {
  // E19: al editar Monto, el cuadrado de «Obligatoria» quedaba encima de «Cancelar».
  // jsdom no calcula la superposición. El cuerpo debe contener las capas de sus campos antes del pie fijo.
  it("keeps positioned controls inside the body stacking context below the sticky footer", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{"Editar pregunta"}</DialogTitle></DialogHeader>
          <DialogBody>
            <CheckboxField label="Obligatoria" checked={false} onCheckedChange={() => {}} />
          </DialogBody>
          <DialogFooter><button type="button">{"Cancelar"}</button></DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const body = screen.getByRole("checkbox", { name: "Obligatoria" }).closest('[data-slot="dialog-body"]');
    const footer = screen.getByRole("button", { name: "Cancelar" }).closest('[data-slot="dialog-footer"]');
    expect(body).toHaveClass("isolate");
    expect(footer).toHaveClass("sticky", "bottom-0");
    expect(body?.nextElementSibling).toBe(footer);
    // Con Tab, el campo enfocado debe quedar por encima del pie incluso si los botones ocupan dos filas.
    expect(screen.getByRole("dialog")).toHaveClass(
      "has-[[data-slot=dialog-footer]]:scroll-pb-[calc(8.5rem+env(safe-area-inset-bottom))]",
      "md:has-[[data-slot=dialog-footer]]:scroll-pb-16",
    );
  });

  it("opens from the bottom on phones and stays centered from tablet size", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader><DialogTitle>{"Editar"}</DialogTitle></DialogHeader>
          <DialogFooter><button type="button">{"Guardar"}</button></DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const content = screen.getByRole("dialog", { name: "Editar" });
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toHaveClass("bg-[var(--velo)]");
    expect(content).toHaveClass("bottom-0", "md:top-1/2", "md:max-w-140");
    expect(content).toHaveClass("max-h-[calc(100dvh-1rem)]");
    // Tablero M-Usuarios-Invitar (.ap-hoja): en el teléfono es una hoja con esquinas de 20 y manija; el título de 18
    // va sin fondo arena, el ✕ mide 44 y los botones de 48 van uno al lado del otro, a lo ancho.
    // 173: la hoja se separa con el velo, sin sombra.
    expect(content).toHaveClass("rounded-t-[1.25rem]");
    expect(content.className).not.toMatch(/shadow-\[/);
    expect(content.querySelector("[data-slot='dialog-handle']")).toHaveClass("md:hidden", "h-1.25", "w-9");
    expect(screen.getByRole("button", { name: "Cerrar" })).toHaveClass("size-11", "md:size-8");
    expect(document.querySelector('[data-slot="dialog-header"]')).toHaveClass("md:bg-[var(--cab)]", "md:min-h-12", "max-md:bg-transparent");
    expect(screen.getByRole("heading", { name: "Editar" })).toHaveClass("max-md:text-[1.125rem]", "max-md:font-bold", "max-md:leading-[1.3]");
    expect(screen.getByRole("button", { name: "Guardar" }).parentElement).toHaveClass("max-md:[&_button]:h-12", "max-md:[&_button]:flex-1", "max-md:border-0");
  });

  // M-FRM-Formularios-17 a 320: «Cancelar» y «Reactivar con la versión 3» no entran en una fila y la hoja se desplazaba de
  // costado (341 de ancho). Si no entran enteros, cada uno va a lo ancho, en su orden; en la compu, en una fila.
  it("wraps the phone footer buttons when they do not fit side by side", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader><DialogTitle>{"Reactivar «Relevamiento de obra»"}</DialogTitle></DialogHeader>
          <DialogFooter>
            <button type="button">{"Cancelar"}</button>
            <button type="button">{"Reactivar con la versión 3"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const footer = screen.getByRole("button", { name: "Cancelar" }).parentElement;
    expect(footer).toHaveClass("flex-row", "max-md:flex-wrap", "md:justify-end");
    expect(footer?.className).not.toMatch(/(^|\s)flex-wrap(\s|$)/);
  });

  // Hojas del teléfono (.ap-hoja .hc): debajo de la manija (8 + 5 + 4), el encabezado mide 52 con 4 arriba y abajo, y el ✕
  // de 44, con su cruz de 22, queda centrado con el título, a 6 del borde.
  it("centers the phone sheet ✕ with the title, as the M-* sheets", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader><DialogTitle>{"Sumar empresa"}</DialogTitle></DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    expect(document.querySelector('[data-slot="dialog-header"]')).toHaveClass("min-h-13", "py-1", "md:min-h-12", "md:py-2");
    const close = screen.getByRole("button", { name: "Cerrar" });
    expect(close).toHaveClass("top-5.25", "right-1.5", "size-11", "md:top-2", "md:right-2");
    expect(close.querySelector("svg")).toHaveClass("size-5.5", "md:size-4");
  });

  // Un diálogo que en el teléfono es la hoja de una confirmación (Cuenta-Baja y M-Cuenta-Baja): la ✕ va solo en la compu.
  it("can keep the ✕ only on the desktop", () => {
    render(
      <Dialog open>
        <DialogContent showCloseButton="desktop">
          <DialogHeader><DialogTitle>{"¿Dar de baja tu cuenta?"}</DialogTitle></DialogHeader>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole("button", { name: "Cerrar" })).toHaveClass("max-md:hidden", "md:flex");
    // Sin ✕ en el teléfono, el encabezado no le guarda lugar: mide lo del título, con 20 a la derecha (.hc de M-Cuenta-Baja).
    const header = document.querySelector('[data-slot="dialog-header"]');
    expect(header).not.toHaveClass("min-h-13");
    expect(header).toHaveClass("pr-5", "md:min-h-12");
  });

  // M-Configuracion-Quitar y M-Avisos: la hoja de una confirmación, sin ✕, con el encabezado del alto del título.
  it("keeps the short header in a confirmation sheet without ✕", () => {
    render(<ConfirmDialog open onOpenChange={() => {}} title="¿Quitar delta.ejemplo.com?" confirmLabel="Quitar" destructive onConfirm={() => {}} />);

    expect(screen.queryByRole("button", { name: "Cerrar" })).not.toBeInTheDocument();
    const header = document.querySelector('[data-slot="dialog-header"]');
    expect(header).not.toHaveClass("min-h-13");
    expect(header).toHaveClass("py-1", "pr-5");
  });

  // Lienzo v106 (M-Empresas y M-Empresa, «Criterio · Decisiones»): toda hoja del teléfono sube desde abajo con el alto de
  // lo que lleva; ninguna ocupa la pantalla completa. La de un formulario, también.
  it("gives form sheets their own height on phones and confirmations a narrower desktop width", () => {
    const { unmount } = render(
      <Dialog open>
        <DialogContent>
          <DialogHeader><DialogTitle>{"Editar"}</DialogTitle></DialogHeader>
          <DialogBody><p>{"Nombre"}</p></DialogBody>
          <DialogFooter><button type="button">{"Guardar"}</button></DialogFooter>
        </DialogContent>
      </Dialog>,
    );
    const sheet = screen.getByRole("dialog", { name: "Editar" });
    expect(sheet).toHaveClass("bottom-0", "max-h-[calc(100dvh-1rem)]");
    expect(sheet.className).not.toMatch(/min-h-\[calc|grid-rows-\[auto_auto_1fr_auto\]/);
    unmount();

    render(<ConfirmDialog open onOpenChange={() => {}} title="Eliminar" confirmLabel="Eliminar" onConfirm={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Eliminar" })).toHaveClass("md:max-w-105");
  });
});
