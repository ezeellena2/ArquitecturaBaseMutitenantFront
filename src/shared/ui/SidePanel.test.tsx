import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { AppChromeProvider } from "./app/AppChrome";
import { SidePanel } from "./SidePanel";

function PanelHarness({ initialOpen = false, onCloseSpy, returnToRow = false }: {
  initialOpen?: boolean;
  onCloseSpy?: () => void;
  returnToRow?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [tab, setTab] = useState("response");

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>{"Abrir respuesta"}</button>
      <a href="#fila" data-row="">{"VIS-000126"}</a>
      <input aria-label="Buscar en la planilla" />
      <SidePanel
        open={open}
        onClose={() => {
          onCloseSpy?.();
          setOpen(false);
        }}
        label="Respuesta VIS-000126"
        title={<strong>{"VIS-000126"}</strong>}
        closeTooltip="Cerrar (Esc)"
        subheader="La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30"
        headerActions={<button type="button">{"Acción extra"}</button>}
        returnFocusTo={returnToRow ? () => document.querySelector<HTMLElement>("[data-row]") : undefined}
        tabs={{
          label: "Secciones de la respuesta",
          value: tab,
          onValueChange: setTab,
          items: [
            { value: "response", label: "Respuesta", content: <p>{"Contenido de la respuesta"}</p> },
            { value: "activity", label: "Actividad", content: <p>{"Contenido de la actividad"}</p> },
          ],
        }}
        footer="2 de 4"
      />
    </div>
  );
}

describe("SidePanel (pieza base, tablero FRM-Respuesta)", () => {
  it("al abrir toma el foco con su nombre, cambia de pestaña con clic y teclado, y al cerrar con Esc o ✕ devuelve el foco", async () => {
    const onCloseSpy = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<PanelHarness onCloseSpy={onCloseSpy} />);

    const opener = screen.getByRole("button", { name: "Abrir respuesta" });
    await user.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Respuesta VIS-000126" });
    expect(dialog).toHaveFocus();
    expect(dialog).not.toHaveAttribute("aria-modal");
    // Debajo de la barra, que puede ocupar más de un renglón (`Topbar` publica su alto).
    expect(dialog).toHaveClass("top-[var(--alto-barra,3.25rem)]");
    expect(within(dialog).getByText("La respondió Tomás Acosta por WhatsApp el 13/10/2026, 15:30")).toBeInTheDocument();
    expect(within(dialog).getByText("2 de 4")).toBeInTheDocument();
    expect(within(dialog).getByText("Contenido de la respuesta")).toBeInTheDocument();

    const activityTab = within(dialog).getByRole("tab", { name: "Actividad" });
    await user.click(activityTab);
    expect(activityTab).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByText("Contenido de la actividad")).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}{Enter}");
    expect(within(dialog).getByRole("tab", { name: "Respuesta" })).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Escape}");
    expect(onCloseSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    await user.click(opener);
    const close = within(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).getByRole("button", { name: "Cerrar" });
    await user.hover(close);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Cerrar (Esc)");
    await user.click(close);
    expect(onCloseSpy).toHaveBeenCalledTimes(2);
    expect(opener).toHaveFocus();
  });

  it("no es modal: lo de la izquierda sigue en uso, y cerrar no le saca el foco a quien lo tiene afuera", async () => {
    const onCloseSpy = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<PanelHarness initialOpen onCloseSpy={onCloseSpy} />);

    const search = screen.getByRole("textbox", { name: "Buscar en la planilla" });
    await user.click(search);
    await user.keyboard("compresor");
    expect(search).toHaveValue("compresor");
    expect(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(onCloseSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(search).toHaveFocus();
  });

  // Entre 768 y 1279 el Asistente va encima y lo tapa, también su ✕: Esc es del que está adelante.
  it("tapado por el panel de un módulo, le deja el Esc y no lo da por usado", async () => {
    const onCloseSpy = vi.fn();
    const seen: boolean[] = [];
    const listen = (event: KeyboardEvent) => { seen.push(event.defaultPrevented); };
    window.addEventListener("keydown", listen);
    const user = userEvent.setup();
    renderWithProviders(<AppChromeProvider value={{ phone: false, parent: null, subtitle: null, hideBottomNav: () => {}, coveredByModulePanel: true }}>
      <PanelHarness initialOpen onCloseSpy={onCloseSpy} />
    </AppChromeProvider>);

    await user.keyboard("{Escape}");
    window.removeEventListener("keydown", listen);

    expect(onCloseSpy).not.toHaveBeenCalled();
    expect(seen).toEqual([false]);
    expect(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).toBeInTheDocument();
  });

  it("devuelve el foco a la fila que se leía cuando quien lo abrió no es la fila", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PanelHarness returnToRow />);

    await user.click(screen.getByRole("button", { name: "Abrir respuesta" }));
    await user.click(within(screen.getByRole("dialog", { name: "Respuesta VIS-000126" })).getByRole("button", { name: "Cerrar" }));
    expect(screen.getByRole("link", { name: "VIS-000126" })).toHaveFocus();
  });

  it("el contenido de cada pestaña conserva el contorno de foco visible al entrar con teclado", async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<PanelHarness initialOpen />);
    const dialog = screen.getByRole("dialog", { name: "Respuesta VIS-000126" });
    act(() => within(dialog).getByRole("tab", { name: "Respuesta" }).focus());
    await user.keyboard("{Tab}");
    const panel = within(dialog).getByRole("tabpanel", { name: "Respuesta" });
    expect(panel).toHaveFocus();
    expect(panel).toHaveClass(
      "focus-visible:outline-2",
      "focus-visible:-outline-offset-2",
      "focus-visible:outline-[var(--foco)]",
    );
    expect(panel).not.toHaveClass("outline-none");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("no tiene violaciones de accesibilidad (axe)", async () => {
    const { container } = renderWithProviders(<PanelHarness initialOpen />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
